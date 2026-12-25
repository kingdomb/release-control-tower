import { describe, expect, it } from 'vitest';
import { generateSeed, mondayOf } from '../data/seed/generate';
import { evaluate } from '../engine/evaluate';
import { buildCabAgenda, CAB_ROLES } from './cabAgenda';

const anchor = new Date('2026-10-07T12:00:00Z');
const ds = generateSeed({ anchor });
const conflicts = evaluate(ds, { timeZone: 'UTC', withSuggestions: false });
const week = (n: number) => mondayOf(anchor).getTime() + n * 7 * 86_400_000;

describe('CAB agenda', () => {
  it('names the four Minimum Viable CAB roles', () => {
    expect(CAB_ROLES).toEqual(['Change Manager', 'Operations', 'Development', 'Business / Product']);
  });

  it("lists exactly the week's non-cancelled changes, grouped by class and in time order", () => {
    const a = buildCabAgenda(ds, conflicts, week(1), 'UTC');
    const all = [...a.changes.normal, ...a.changes.emergency, ...a.changes.standard].map((c) => c.release.id).sort();
    const expected = ds.releases
      .filter((r) => Date.parse(r.startAt) < week(2) && Date.parse(r.endAt) > week(1) && r.status !== 'cancelled')
      .map((r) => r.id)
      .sort();
    expect(all).toEqual(expected);
    for (const cls of ['normal', 'emergency', 'standard'] as const) {
      const starts = a.changes[cls].map((c) => Date.parse(c.release.startAt));
      expect(starts).toEqual([...starts].sort((x, y) => x - y));
      expect(a.changes[cls].every((c) => c.release.changeClass === cls)).toBe(true);
    }
  });

  it("includes the week's conflicts (week 1 holds the same-product overlap and the QA double-booking)", () => {
    const a = buildCabAgenda(ds, conflicts, week(1), 'UTC');
    expect(a.conflicts.map((c) => c.rule).sort()).toEqual(['environment-double-booking', 'time-overlap']);
  });

  it('raises incomplete RFCs and emergency reviews as open risks', () => {
    const a = buildCabAgenda(ds, conflicts, week(7), 'UTC');
    expect(a.risks).toContainEqual(expect.objectContaining({ releaseId: 'rel-p8-data-stg', kind: 'incomplete-rfc', text: 'No rollback plan.' }));
    const em = ds.releases.find((r) => r.changeClass === 'emergency')!;
    const n = Math.floor((Date.parse(em.startAt) - week(0)) / (7 * 86_400_000));
    const emergencies = buildCabAgenda(ds, conflicts, week(n), 'UTC');
    expect(emergencies.changes.emergency.length).toBeGreaterThan(0);
    for (const c of emergencies.changes.emergency) {
      expect(emergencies.risks).toContainEqual(expect.objectContaining({ releaseId: c.release.id, kind: 'emergency-review' }));
    }
  });

  it('carries critical and high conflicts into open risks', () => {
    const a = buildCabAgenda(ds, conflicts, week(3), 'UTC');
    expect(a.risks.some((r) => r.kind === 'unresolved-conflict' && r.releaseId === 'rel-p5-ios-stg')).toBe(true);
  });

  it('is empty for a week with nothing scheduled', () => {
    const a = buildCabAgenda(ds, conflicts, week(20), 'UTC');
    expect(a.changes).toEqual({ normal: [], emergency: [], standard: [] });
    expect(a.conflicts).toEqual([]);
    expect(a.risks).toEqual([]);
  });

  it('marks changes on a milestone path and raises a late milestone as an open risk', () => {
    // Week 2 holds the Checkout relaunch production releases; week 6 the late Partner launch.
    const w2 = buildCabAgenda(ds, conflicts, week(2), 'UTC');
    const cart = w2.changes.normal.find((c) => c.release.id === 'rel-m1-cart-prod')!;
    expect(cart.milestones).toEqual([{ name: 'Checkout relaunch go-live', floatMs: 2 * 3_600_000, spare: '2h', critical: true }]);
    expect(w2.milestones.map((p) => p.milestone.id)).toEqual(['ms-checkout-relaunch', 'ms-mobile-launch']);
    expect(w2.risks.filter((r) => r.kind === 'milestone')).toEqual([]);

    const w6 = buildCabAgenda(ds, conflicts, week(6), 'UTC');
    expect(w6.risks.filter((r) => r.kind === 'milestone')).toEqual([
      { releaseId: '', title: 'Milestone: Partner single sign-on launch', kind: 'milestone', text: 'Late by 22h as scheduled.' },
    ]);
  });
});
