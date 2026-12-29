import { describe, expect, it } from 'vitest';
import { emptyDataset, type Dataset, type Release } from '../domain/types';
import { evaluate } from '../engine/evaluate';
import { milestonePlans } from '../engine/milestones';
import { attention } from './attention';
import { generateSeed } from './seed/generate';

const NOW = Date.parse('2026-10-07T12:00:00Z');
const release = (over: Partial<Release> = {}): Release => ({
  id: 'r1',
  productId: 'p',
  title: 'Orders API 2.4',
  environmentId: 'prod',
  status: 'approved',
  changeClass: 'normal',
  startAt: '2026-10-09T14:00:00.000Z',
  endAt: '2026-10-09T16:00:00.000Z',
  uatNotNeeded: true,
  strategy: 'rolling',
  ...over,
});
const data = (releases: Release[], over: Partial<Dataset> = {}): Dataset => ({
  ...emptyDataset(),
  teams: [{ id: 't', name: 'Team' }],
  products: [{ id: 'p', name: 'Product', teamId: 't' }, { id: 'q', name: 'Other', teamId: 't' }],
  environments: [
    { id: 'stg', name: 'Staging/UAT', kind: 'staging-uat' },
    { id: 'prod', name: 'Production', kind: 'prod' },
  ],
  releases,
  changeRequests: releases.map((r) => ({ releaseId: r.id, description: 'd', impactRisk: 'Low', implementationPlan: 'i', rollbackPlan: 'r', testPlan: 't' })),
  ...over,
});
const run = (ds: Dataset, now = NOW) => attention(ds, evaluate(ds, { timeZone: 'UTC', withSuggestions: false }), milestonePlans(ds, { timeZone: 'UTC' }), now, 'UTC');
const lines = (ds: Dataset, now = NOW) => run(ds, now).map((i) => `${i.badge} | ${i.title} | ${i.text}`);

describe('needs attention', () => {
  it('says nothing about a release that is ready, or one more than a week away', () => {
    expect(run(data([release()]))).toEqual([]);
    const far = release({ startAt: '2026-10-20T14:00:00.000Z', endAt: '2026-10-20T16:00:00.000Z', strategy: undefined, uatNotNeeded: false });
    expect(run(data([far]))).toEqual([]);
    // The same release, once it is inside the week.
    expect(run(data([far]), Date.parse('2026-10-14T12:00:00Z'))).toHaveLength(1);
  });

  it('lists a Production release in the next 7 days with every readiness line that is not green', () => {
    const r = release({ strategy: undefined, uatNotNeeded: false });
    expect(lines(data([r]))).toEqual(['Not ready | Orders API 2.4 | Begins Fri 09 Oct, 14:00. Not ready: UAT: No journeys recorded; Deployment: Strategy not recorded.']);
    expect(lines(data([release({ strategy: undefined })]))).toEqual(['Check | Orders API 2.4 | Begins Fri 09 Oct, 14:00. Check: Deployment: Strategy not recorded.']);
    expect(run(data([r]))[0]).toMatchObject({ kind: 'release', level: 'soon', tone: 'bad', releaseId: 'r1' });
  });

  it('lists a release outside Production only when it has a conflict', () => {
    const a = release({ id: 'a', title: 'A', environmentId: 'stg' });
    const b = release({ id: 'b', title: 'B', environmentId: 'stg', productId: 'q' });
    expect(run(data([a]))).toEqual([]);
    expect(lines(data([a, b]))).toEqual(['Check | A | Begins Fri 09 Oct, 14:00. 1 conflict to settle first.', 'Check | B | Begins Fri 09 Oct, 14:00. 1 conflict to settle first.']);
  });

  it('says a release is overdue when its time has passed and it is not marked Completed or Cancelled', () => {
    const past = { startAt: '2026-10-06T14:00:00.000Z', endAt: '2026-10-06T16:00:00.000Z' };
    expect(lines(data([release(past)]))).toEqual(['Overdue | Orders API 2.4 | Was due to finish Tue 06 Oct, 16:00 and is still marked approved. Mark it Completed or Cancelled.']);
    expect(run(data([release({ ...past, status: 'cancelled' })]))).toEqual([]);
    expect(run(data([release({ ...past, status: 'completed', reviewedOn: '2026-10-07' })]))).toEqual([]);
  });

  it('says a post-release review is due, then overdue after 48 hours, until it is recorded', () => {
    const done = release({ startAt: '2026-10-06T14:00:00.000Z', endAt: '2026-10-06T16:00:00.000Z', status: 'completed' });
    expect(lines(data([done]))).toEqual(['Due | Orders API 2.4 | Post-release review not recorded. It is due by Thu 08 Oct, 16:00.']);
    expect(lines(data([done]), Date.parse('2026-10-09T12:00:00Z'))).toEqual(['Overdue | Orders API 2.4 | Post-release review not recorded. It was due by Thu 08 Oct, 16:00.']);
    expect(run(data([{ ...done, changeClass: 'standard' }]))).toEqual([]);
  });

  it('lists a running release that is not ready', () => {
    const r = release({ startAt: '2026-10-07T11:00:00.000Z', endAt: '2026-10-07T13:00:00.000Z', strategy: undefined });
    expect(lines(data([r]))[0]).toMatch(/^Check \| Orders API 2.4 \| Running now\. /);
  });

  it('puts overdue first, then the rest in date order', () => {
    const ds = data([
      release({ id: 'later', title: 'Later', strategy: undefined, startAt: '2026-10-12T14:00:00.000Z', endAt: '2026-10-12T16:00:00.000Z', productId: 'q' }),
      release({ id: 'sooner', title: 'Sooner', strategy: undefined, startAt: '2026-10-08T14:00:00.000Z', endAt: '2026-10-08T16:00:00.000Z' }),
      release({ id: 'past', title: 'Past', startAt: '2026-10-05T14:00:00.000Z', endAt: '2026-10-05T16:00:00.000Z' }),
    ]);
    expect(run(ds).map((i) => [i.level, i.title])).toEqual([['overdue', 'Past'], ['soon', 'Sooner'], ['soon', 'Later']]);
  });

  it('on the demo: one overdue release, two with conflicts next week, and the late milestone however far off it is', () => {
    const ds = generateSeed({ anchor: new Date(NOW) });
    expect(run(ds).map((i) => `${i.badge} | ${i.id}`)).toEqual([
      'Overdue | outcome:rel-01-identity-service',
      'Check | release:rel-p1-checkout-dev',
      'Check | release:rel-p1-checkout-stg',
      'Late | milestone:ms-partner-sso',
    ]);
    expect(run(ds)[3]).toMatchObject({ text: 'Milestone due Wed 18 Nov, 17:00 is late by 22h.', milestoneId: 'ms-partner-sso' });
    // Two weeks on, the tight Checkout milestone is inside the week and joins the list.
    const later = run(ds, Date.parse('2026-10-20T12:00:00Z'));
    expect(later.find((i) => i.badge === 'Tight')).toMatchObject({ title: 'Checkout relaunch go-live' });
  });
});
