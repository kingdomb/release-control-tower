import { describe, expect, it } from 'vitest';
import { change, inRange, median, outcomes, summarize, weekly, type Deployment } from './metrics';
import { BASELINE_WEEKS, mockDora, TRACKED_WEEKS } from './mock';

const dep = (at: string, leadTimeHours: number, restoreHours?: number): Deployment => ({
  id: at,
  at: `${at}:00.000Z`,
  leadTimeHours,
  failed: restoreHours !== undefined,
  ...(restoreHours !== undefined ? { restoreHours } : {}),
});

describe('DORA metrics', () => {
  const deps = [dep('2026-03-02T14:00', 10), dep('2026-03-03T14:00', 30, 2), dep('2026-03-10T14:00', 20), dep('2026-03-11T14:00', 100, 6)];

  it('works out the four metrics', () => {
    expect(summarize(deps, 2)).toEqual({
      deployments: 4,
      failed: 2,
      frequency: 2, // 4 deployments over 2 weeks
      leadTime: 25, // median of 10, 20, 30, 100
      failureRate: 0.5,
      mttr: 4, // mean of 2 and 6
    });
  });

  it('has nothing to measure for an empty period, and no MTTR without a failure', () => {
    expect(summarize([], 4)).toEqual({ deployments: 0, failed: 0, frequency: 0, leadTime: null, failureRate: null, mttr: null });
    expect(summarize([deps[0]!], 1)).toMatchObject({ failureRate: 0, mttr: null });
  });

  it('takes the middle value, or the mean of the two middle values', () => {
    expect(median([5, 1, 9])).toBe(5);
    expect(median([1, 3])).toBe(2);
    expect(median([])).toBeNull();
  });

  it('splits deployments into weeks, start inclusive and end exclusive', () => {
    const start = Date.parse('2026-03-02T00:00:00Z');
    const weeks = weekly(deps, start, 3);
    expect(weeks.map((w) => w.deployments)).toEqual([2, 2, 0]);
    expect(inRange(deps, start, Date.parse('2026-03-03T14:00:00Z'))).toHaveLength(1);
  });

  it('sorts outcomes into succeeded, restored within four hours, and slower', () => {
    expect(outcomes(deps)).toEqual({ succeeded: 2, failedQuick: 1, failedSlow: 1 });
  });

  it('knows which direction is better for each metric', () => {
    expect(change('frequency', 5, 10)).toEqual({ ratio: 1, verdict: 'better' });
    expect(change('leadTime', 100, 25)).toEqual({ ratio: -0.75, verdict: 'better' });
    expect(change('failureRate', 0.1, 0.2).verdict).toBe('worse');
    expect(change('mttr', 4, 4).verdict).toBe('same');
    expect(change('mttr', null, 4).verdict).toBe('unknown');
  });
});

describe('mock DORA data', () => {
  const now = new Date('2026-10-07T12:00:00Z');
  const data = mockDora(now);
  const before = summarize(inRange(data.deployments, data.baselineStart, data.trackedStart), BASELINE_WEEKS);
  const since = summarize(inRange(data.deployments, data.trackedStart, data.end), TRACKED_WEEKS);

  it('is deterministic and covers 12 baseline weeks then 12 tracked weeks ending this week', () => {
    expect(mockDora(now)).toEqual(data);
    expect(new Date(data.end).toISOString()).toBe('2026-10-05T00:00:00.000Z');
    expect((data.end - data.baselineStart) / (7 * 86_400_000)).toBe(24);
    expect(before.deployments + since.deployments).toBe(data.deployments.length);
    expect(new Set(data.deployments.map((d) => d.id)).size).toBe(data.deployments.length);
  });

  it('every week has deployments, and only failed ones have a restore time', () => {
    for (const w of weekly(data.deployments, data.baselineStart, 24)) expect(w.deployments).toBeGreaterThan(0);
    for (const d of data.deployments) expect(d.restoreHours !== undefined).toBe(d.failed);
  });

  it('shows all four metrics better in the tracked period than in the baseline', () => {
    for (const key of ['frequency', 'leadTime', 'failureRate', 'mttr'] as const) {
      expect(change(key, before[key], since[key]).verdict, key).toBe('better');
    }
    // The story the page tells: roughly weekly-plus to several a day's worth per week, failures roughly halved.
    expect(before.frequency).toBeGreaterThan(5);
    expect(before.frequency).toBeLessThan(9);
    expect(since.frequency).toBeGreaterThan(12);
    expect(before.failureRate!).toBeGreaterThan(0.22);
    expect(since.failureRate!).toBeLessThan(0.18);
  });
});
