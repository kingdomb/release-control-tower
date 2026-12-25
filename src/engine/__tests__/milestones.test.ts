import { describe, expect, it } from 'vitest';
import { formatWorking, HOUR, workingMsBetween } from '../../domain/time';
import type { Dataset, Dependency } from '../../domain/types';
import { evaluate } from '../evaluate';
import { findCycles } from '../graph';
import { milestonePlans, plansByRelease, span, usableFloat } from '../milestones';
import { at, baseDataset, deepFreeze, rel, UTC } from './fixtures';

const waits = (releaseId: string, dependsOnReleaseId: string): Dependency => ({ releaseId, dependsOnReleaseId });

/**
 * api (Tue 14-16) -> app (Tue 16-18) -> go (Wed 14-16, the deliverable), due Wed 22:00.
 * side (Mon 10-11) is also needed by go and has days to spare.
 */
const chain = (over: Partial<Dataset> = {}): Dataset =>
  baseDataset({
    releases: [
      rel({ id: 'api', productId: 'p1', startAt: at('2026-03-10T14:00'), endAt: at('2026-03-10T16:00') }),
      rel({ id: 'app', productId: 'p2', startAt: at('2026-03-10T16:00'), endAt: at('2026-03-10T18:00') }),
      rel({ id: 'go', productId: 'p3', startAt: at('2026-03-11T14:00'), endAt: at('2026-03-11T16:00'), milestoneId: 'm' }),
      rel({ id: 'side', productId: 'p3', environmentId: 'stg', startAt: at('2026-03-09T10:00'), endAt: at('2026-03-09T11:00') }),
      rel({ id: 'other', productId: 'p1', environmentId: 'prod', startAt: at('2026-03-12T10:00'), endAt: at('2026-03-12T11:00') }),
    ],
    dependencies: [waits('app', 'api'), waits('go', 'app'), waits('go', 'side')],
    milestones: [{ id: 'm', name: 'Launch', dueAt: at('2026-03-11T22:00') }],
    ...over,
  });

const plan = (ds: Dataset) => milestonePlans(ds, UTC)[0]!;
const floats = (ds: Dataset) => Object.fromEntries(plan(ds).steps.map((s) => [s.releaseId, s.floatMs / HOUR]));
const move = (ds: Dataset, id: string, startAt: string, endAt: string): Dataset => ({
  ...ds,
  releases: ds.releases.map((r) => (r.id === id ? { ...r, startAt: at(startAt), endAt: at(endAt) } : r)),
});

describe('milestone plans', () => {
  it('collects the deliverables and everything they wait for, in schedule order', () => {
    const p = plan(chain());
    expect(p.steps.map((s) => s.releaseId)).toEqual(['side', 'api', 'app', 'go']);
    expect(p.steps.filter((s) => s.deliverable).map((s) => s.releaseId)).toEqual(['go']);
    expect(plansByRelease([p]).has('other')).toBe(false);
  });

  it('spare time is how late each release can finish before the due date is missed', () => {
    // go can slip 6h. app must finish by go's latest start (Wed 20:00): 26h after Tue 18:00.
    // api must finish by app's latest start (Wed 18:00): 26h. side: Wed 20:00 minus Mon 11:00 = 57h.
    expect(floats(chain())).toEqual({ side: 57, api: 26, app: 26, go: 6 });
  });

  it('the critical path is the releases with the least spare time; that amount is the slack', () => {
    const p = plan(chain());
    expect(p.slackMs).toBe(6 * HOUR);
    expect(p.status).toBe('tight');
    expect(p.steps.filter((s) => s.critical).map((s) => s.releaseId)).toEqual(['go']);
  });

  it('a back-to-back chain is critical from end to end', () => {
    const ds = move(chain({ milestones: [{ id: 'm', name: 'Launch', dueAt: at('2026-03-12T21:00') }] }), 'go', '2026-03-10T18:00', '2026-03-10T20:00');
    const p = plan(ds);
    expect(p.status).toBe('on-track');
    expect(p.slackMs).toBe(49 * HOUR);
    expect(p.steps.filter((s) => s.critical).map((s) => s.releaseId)).toEqual(['api', 'app', 'go']);
  });

  it('is late when the deliverable is scheduled past the due date', () => {
    const p = plan(chain({ milestones: [{ id: 'm', name: 'Launch', dueAt: at('2026-03-11T15:00') }] }));
    expect(p.status).toBe('late');
    expect(p.slackMs).toBe(-1 * HOUR);
  });

  it('a release scheduled before the one it waits for is pushed back, and the delay carries through', () => {
    // api moved to Wed 13:00-15:00: app cannot finish before 17:00, nor go before 19:00.
    const p = plan(move(chain(), 'api', '2026-03-11T13:00', '2026-03-11T15:00'));
    expect(p.projectedFinish).toBe(Date.parse(at('2026-03-11T19:00')));
    expect(p.slackMs).toBe(3 * HOUR);
    expect(p.steps.filter((s) => s.critical).map((s) => s.releaseId)).toEqual(['app', 'api', 'go']);
  });

  it('ignores cancelled releases and reports a milestone with nothing assigned as empty', () => {
    const ds = chain();
    ds.releases[2] = { ...ds.releases[2]!, status: 'cancelled' };
    expect(plan(ds)).toMatchObject({ status: 'empty', steps: [], slackMs: null });
  });

  it('with two deliverables, each must meet the date and the later one sets the finish', () => {
    const ds = chain();
    ds.releases[1] = { ...ds.releases[1]!, milestoneId: 'm' };
    const p = plan(ds);
    expect(p.steps.filter((s) => s.deliverable).map((s) => s.releaseId)).toEqual(['app', 'go']);
    expect(p.projectedFinish).toBe(Date.parse(at('2026-03-11T16:00')));
    // app is still limited by go's latest start, which is earlier than the due date.
    expect(floats(ds).app).toBe(26);
  });

  it('cannot plan a milestone whose releases wait on each other in a circle', () => {
    const ds = chain();
    ds.dependencies.push(waits('api', 'go'));
    expect(plan(ds)).toMatchObject({ status: 'cycle', steps: [], cycle: ['api', 'go', 'app'] });
  });

  it('does not mutate its input', () => {
    const ds = deepFreeze(chain());
    expect(() => milestonePlans(ds, UTC)).not.toThrow();
  });
});

describe('usable spare time', () => {
  const freeze = (startAt: string, scope = { environmentIds: ['dev'] }) =>
    chain({ windows: [{ id: 'w', kind: 'freeze', name: 'Dev freeze', scope, startAt: at(startAt), endAt: at('2026-03-13T00:00') }] });

  it('is all of the spare time when the latest slot breaks no rule', () => {
    expect(usableFloat(chain(), 'app', 26 * HOUR, UTC)).toEqual({ usableMs: 26 * HOUR, limitedBy: null });
  });

  it('stops at the last slot before a window, and says which window', () => {
    // From Wed 12:00 nothing may run in Dev. app is 2h long, so its latest start is Wed 10:00: 18h after Tue 16:00.
    const u = usableFloat(freeze('2026-03-11T12:00'), 'app', 26 * HOUR, UTC);
    expect(u.usableMs).toBe(18 * HOUR);
    expect(u.limitedBy).toContain('Dev freeze');
  });

  it('ignores a clash with a release that waits for this one, since that would move too', () => {
    // Sliding app by 22h lands it on go's slot in Dev. go waits for app, so that is not a blocker.
    const ds = chain();
    const clash = evaluate(move(ds, 'app', '2026-03-11T14:00', '2026-03-11T16:00'), { ...UTC, withSuggestions: false });
    expect(clash.some((c) => c.rule === 'environment-double-booking')).toBe(true);
    expect(usableFloat(ds, 'app', 22 * HOUR, UTC)).toEqual({ usableMs: 22 * HOUR, limitedBy: null });
  });

  it('is zero when there is no spare time, and when every slot is blocked', () => {
    expect(usableFloat(chain(), 'go', 0, UTC)).toEqual({ usableMs: 0, limitedBy: null });
    expect(usableFloat(chain(), 'go', -HOUR, UTC).usableMs).toBe(0);
    expect(usableFloat(freeze('2026-03-10T16:30'), 'app', 26 * HOUR, UTC).usableMs).toBe(0);
  });
});

describe('circular dependencies', () => {
  it('finds nothing in a normal chain', () => {
    expect(findCycles(['a', 'b', 'c'], [waits('b', 'a'), waits('c', 'b')])).toEqual([]);
  });

  it('finds a two-way wait, a longer circle, and a release that waits for itself', () => {
    expect(findCycles(['a', 'b'], [waits('a', 'b'), waits('b', 'a')])).toEqual([['a', 'b']]);
    expect(findCycles(['a', 'b', 'c', 'd'], [waits('a', 'b'), waits('b', 'c'), waits('c', 'a'), waits('d', 'a')])).toEqual([['a', 'b', 'c']]);
    expect(findCycles(['a'], [waits('a', 'a')])).toEqual([['a']]);
  });

  it('ignores links to releases outside the set', () => {
    expect(findCycles(['a'], [waits('a', 'b'), waits('b', 'a')])).toEqual([]);
  });

  it('is reported once by the dependency rule, with an action instead of dates that cannot work', () => {
    const ds = chain();
    ds.dependencies.push(waits('api', 'go'));
    const found = evaluate(ds, UTC).filter((c) => c.rule === 'dependency-order');
    expect(found).toHaveLength(1);
    expect(found[0]).toMatchObject({ id: 'dependency-order:cycle|api|app|go', releaseIds: ['api', 'go', 'app'], severity: 'high' });
    expect(found[0]!.message).toBe(
      'Circular dependency: "Release api" waits for "Release go" waits for "Release app", which waits for "Release api". No dates can satisfy a circle; remove one of the links.',
    );
    expect(found[0]!.suggestions).toEqual([{ kind: 'action', releaseId: 'api', label: 'Open one of these releases and remove a "Waits for" link' }]);
  });

  it('a cancelled release breaks the circle', () => {
    const ds = chain();
    ds.dependencies.push(waits('api', 'go'));
    ds.releases[1] = { ...ds.releases[1]!, status: 'cancelled' };
    expect(evaluate(ds, { ...UTC, withSuggestions: false }).filter((c) => c.id.includes('cycle'))).toEqual([]);
  });
});

describe('spare time in working hours', () => {
  const office = { enabled: true, days: [1, 2, 3, 4, 5], startHour: 9, endHour: 17 };
  const ms = (from: string, to: string, tz = 'UTC') => workingMsBetween(Date.parse(at(from)), Date.parse(at(to)), office, tz) / HOUR;

  it('counts only the hours inside working days', () => {
    expect(ms('2026-03-10T10:00', '2026-03-10T12:00')).toBe(2); // inside one day
    expect(ms('2026-03-10T16:00', '2026-03-11T10:00')).toBe(2); // 16-17, then 9-10
    expect(ms('2026-03-10T18:00', '2026-03-11T08:00')).toBe(0); // all outside
    expect(ms('2026-03-13T17:00', '2026-03-16T10:00')).toBe(1); // Friday evening to Monday 10:00
    expect(ms('2026-03-09T00:00', '2026-03-16T00:00')).toBe(40); // a whole week
    expect(ms('2026-03-10T12:00', '2026-03-10T12:00')).toBe(0);
  });

  it('reads the hours in the given time zone, including a short day at a clock change', () => {
    // 09:00-17:00 in New York on Tue 10 Mar 2026 (EDT, UTC-4) is 13:00-21:00 UTC.
    expect(ms('2026-03-10T12:00', '2026-03-10T15:00', 'America/New_York')).toBe(2);
    // Sunday 8 March 2026 loses an hour in New York; Monday's working day is still eight hours.
    expect(ms('2026-03-07T00:00', '2026-03-10T04:00', 'America/New_York')).toBe(8);
  });

  it('writes working time in working days', () => {
    expect(formatWorking(19 * HOUR, 8 * HOUR)).toBe('2 working days 3h');
    expect(formatWorking(8 * HOUR, 8 * HOUR)).toBe('1 working day');
    expect(formatWorking(5.5 * HOUR, 8 * HOUR)).toBe('5h 30m');
    expect(formatWorking(0, 8 * HOUR)).toBe('0h');
  });

  it('shows plans on the working clock when switched on, without changing which releases are critical', () => {
    const plain = plan(chain());
    const ds = chain({ settings: { workingTime: office } });
    const p = plan(ds);
    expect(p.clock).toBe('working');
    expect(plain.clock).toBe('elapsed');
    // go finishes Wed 16:00, due Wed 22:00: six hours on the clock, one of them (16-17) at work.
    expect([plain.spare, p.spare]).toEqual(['6h', '1h']);
    // app finishes Tue 18:00 and may finish as late as Wed 20:00: 26h on the clock, Wed 9-17 at work.
    const app = (x: typeof p) => x.steps.find((s) => s.releaseId === 'app')!;
    expect([app(plain).spare, app(p).spare]).toEqual(['1d 2h', '1 working day']);
    expect(p.steps.map((s) => [s.releaseId, s.critical])).toEqual(plain.steps.map((s) => [s.releaseId, s.critical]));
    expect(p.steps.map((s) => s.floatMs)).toEqual(plain.steps.map((s) => s.floatMs));
  });

  it('calls a plan tight when less than one working day is left', () => {
    // Due Fri 13 Mar 12:00; go finishes Wed 16:00: 44h on the clock (not tight), 1 + 8 + 3 = 12 working hours (not tight).
    const roomy = chain({ milestones: [{ id: 'm', name: 'Launch', dueAt: at('2026-03-13T12:00') }], settings: { workingTime: office } });
    expect(plan(roomy)).toMatchObject({ status: 'on-track', spare: '1 working day 4h' });
    // Due Thu 12 Mar 12:00: 20h on the clock would be "tight" either way; 4 working hours is.
    const close = chain({ milestones: [{ id: 'm', name: 'Launch', dueAt: at('2026-03-12T12:00') }], settings: { workingTime: office } });
    expect(plan(close)).toMatchObject({ status: 'tight', spare: '4h' });
    // Due Mon 16 Mar 10:00: 114h on the clock is plenty, but over a weekend it is 1 + 8 + 8 + 1 = 18 working hours.
    const weekend = chain({ milestones: [{ id: 'm', name: 'Launch', dueAt: at('2026-03-16T10:00') }], settings: { workingTime: office } });
    expect(plan(weekend).spare).toBe('2 working days 2h');
  });

  it('reports lateness on the same clock', () => {
    const late = chain({ milestones: [{ id: 'm', name: 'Launch', dueAt: at('2026-03-10T16:00') }], settings: { workingTime: office } });
    // go finishes Wed 16:00, a day after it was due: 1 (Tue 16-17) + 7 (Wed 9-16) working hours.
    expect(plan(late)).toMatchObject({ status: 'late', spare: '1 working day' });
    expect(plan(late).spareMs).toBe(-8 * HOUR);
    expect(span(late, Date.parse(at('2026-03-10T16:00')), 2 * HOUR, UTC)).toEqual({ ms: HOUR, text: '1h', clock: 'working' });
  });
});
