import { describe, expect, it } from 'vitest';
import type { Window } from '../domain/types';
import { editSeries, MAX_REPEAT_WEEKS, weeklySeries, weeksLater } from './windows';

const first: Omit<Window, 'id' | 'seriesId'> = {
  kind: 'maintenance',
  name: 'Saturday maintenance',
  scope: { environmentIds: ['env-prod'] },
  startAt: '2026-03-07T14:00:00.000Z',
  endAt: '2026-03-07T22:00:00.000Z',
};

describe('repeating windows', () => {
  it('makes one window per week, linked as a series, with ids that do not clash', () => {
    const made = weeklySeries(first, 4, ['win-saturday-maintenance']);
    expect(made.map((w) => w.id)).toEqual(['win-saturday-maintenance-2', 'win-saturday-maintenance-2-w2', 'win-saturday-maintenance-2-w3', 'win-saturday-maintenance-2-w4']);
    expect(new Set(made.map((w) => w.seriesId)).size).toBe(1);
    expect(made[0]!.seriesId).toBeTruthy();
    expect(made.map((w) => new Date(w.startAt).getDay())).toEqual([6, 6, 6, 6].map(() => new Date(first.startAt).getDay()));
    expect(made.every((w) => Date.parse(w.endAt) - Date.parse(w.startAt) === 8 * 3_600_000)).toBe(true);
    expect(made.every((w) => w.kind === 'maintenance' && w.scope.environmentIds![0] === 'env-prod')).toBe(true);
  });

  it('keeps the same time of day across a clock change', () => {
    // Whatever zone the tests run in, the local hour of each window matches the first.
    const made = weeklySeries(first, 6, []);
    const hour = new Date(first.startAt).getHours();
    expect(made.map((w) => new Date(w.startAt).getHours())).toEqual(Array(6).fill(hour));
    expect(weeksLater(first.startAt, 0)).toBe(first.startAt);
  });

  it('a single window is not a series, and the count is capped', () => {
    expect(weeklySeries(first, 1, [])).toEqual([{ ...first, id: 'win-saturday-maintenance' }]);
    expect(weeklySeries(first, 0, [])).toHaveLength(1);
    expect(weeklySeries(first, 9999, [])).toHaveLength(MAX_REPEAT_WEEKS);
  });

  it('changing one applies the same shift, length, name and scope to the whole series only', () => {
    const series = weeklySeries(first, 3, []);
    const other: Window = { ...first, id: 'other', name: 'Other' };
    const before = series[1]!;
    // Start an hour later and run two hours shorter, with a new name.
    const H = 3_600_000;
    const plus = (iso: string, ms: number) => new Date(Date.parse(iso) + ms).toISOString();
    const after: Window = { ...before, name: 'Late maintenance', startAt: plus(before.startAt, H), endAt: plus(before.startAt, 7 * H), scope: {} };
    const out = editSeries([...series, other], before, after);
    expect(out.slice(0, 3).map((w) => [w.name, w.startAt, w.endAt])).toEqual(series.map((w) => ['Late maintenance', plus(w.startAt, H), plus(w.startAt, 7 * H)]));
    expect(out.slice(0, 3).every((w) => w.seriesId === before.seriesId && JSON.stringify(w.scope) === '{}')).toBe(true);
    expect(out[3]).toEqual(other);
  });
});
