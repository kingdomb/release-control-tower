import { DAY, HOUR, iso } from '../domain/time';
import { mulberry32 } from '../data/seed/prng';
import type { Deployment } from '../domain/types';

/**
 * Mock deployment history for the DORA page. Nothing here is measured: it is invented,
 * deterministic sample data that tells one story.
 *
 * - Baseline: the 12 weeks before the team began planning releases in the control tower.
 *   Few, large deployments; a long wait from commit to production; more than a quarter fail;
 *   recovery takes most of a day.
 * - Tracking: the 12 weeks since. Each week moves a step toward smaller, more frequent
 *   deployments that fail less and recover faster.
 *
 * Weeks are Monday 00:00 UTC, like the seed. The last tracked week is the one before `now`.
 */
export const BASELINE_WEEKS = 12;
export const TRACKED_WEEKS = 12;
export const DORA_SEED = 20261224;

export interface DoraData {
  baselineStart: number;
  trackedStart: number;
  /** End of the last tracked week (exclusive). */
  end: number;
  deployments: Deployment[];
}

const WEEK = 7 * DAY;

/** Monday 00:00 UTC of the week containing `t`. */
export const weekStart = (t: number) => {
  const d = new Date(t);
  const day = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
  return day - ((new Date(day).getUTCDay() + 6) % 7) * DAY;
};
const lerp = (from: number, to: number, t: number) => from + (to - from) * t;

/** Where each measure starts (baseline) and where it ends up (last tracked week). */
const FROM = { perWeek: 7, failureRate: 0.28, leadHours: 9 * 24, restoreHours: 20 };
const TO = { perWeek: 21, failureRate: 0.08, leadHours: 40, restoreHours: 2.5 };

/** `productIds`, when given, spreads the deployments across those products so the metrics can be split. */
export function mockDora(now: Date = new Date(), seed = DORA_SEED, productIds: string[] = []): DoraData {
  // A separate stream, so giving deployments a product does not change any other invented figure.
  const pick = mulberry32(seed + 1);
  const end = weekStart(now.getTime());
  const trackedStart = end - TRACKED_WEEKS * WEEK;
  const baselineStart = trackedStart - BASELINE_WEEKS * WEEK;
  const rng = mulberry32(seed);
  const deployments: Deployment[] = [];

  for (let w = 0; w < BASELINE_WEEKS + TRACKED_WEEKS; w++) {
    // 0 through the baseline, then rising to 1 across the tracked weeks.
    const t = w < BASELINE_WEEKS ? 0 : (w - BASELINE_WEEKS + 1) / TRACKED_WEEKS;
    const count = Math.max(1, Math.round(lerp(FROM.perWeek, TO.perWeek, t) + (rng.next() - 0.5) * 4));
    const failures = Math.max(0, Math.min(count, Math.round(count * lerp(FROM.failureRate, TO.failureRate, t) + (rng.next() - 0.5) * 1.2)));
    const leadMedian = lerp(FROM.leadHours, TO.leadHours, t);
    const restoreMean = lerp(FROM.restoreHours, TO.restoreHours, t);

    for (let i = 0; i < count; i++) {
      // Weekdays, 13:00-21:00 UTC, on the half hour.
      const at = baselineStart + w * WEEK + rng.int(0, 4) * DAY + (13 + rng.int(0, 15) / 2) * HOUR;
      const failed = i < failures;
      deployments.push({
        id: `dep-w${String(w + 1).padStart(2, '0')}-${i + 1}`,
        at: iso(at),
        // Spread around the median: some changes are quick, a few wait a long time.
        leadTimeHours: Math.round(leadMedian * Math.exp((rng.next() + rng.next() - 1) * 0.8) * 10) / 10,
        failed,
        ...(productIds.length ? { productId: pick.pick(productIds) } : {}),
        ...(failed ? { restoreHours: Math.round(restoreMean * (0.3 + rng.next() * 1.4) * 10) / 10 } : {}),
      });
    }
  }
  deployments.sort((a, b) => a.at.localeCompare(b.at) || a.id.localeCompare(b.id));
  return { baselineStart, trackedStart, end, deployments };
}
