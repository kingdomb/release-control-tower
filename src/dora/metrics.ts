import { DAY } from '../domain/time';

/**
 * The four DORA metrics, from a list of production deployments.
 *
 * - Deployment frequency: how often changes reach production (deployments per week).
 * - Lead time for changes: how long a change takes from commit to production (median).
 * - Change failure rate: the share of deployments that caused a failure in production.
 * - Mean time to recovery (MTTR): how long service took to restore after such a failure (mean).
 *
 * Pure functions: the same deployments always give the same numbers.
 */
export interface Deployment {
  id: string;
  /** When it reached production. ISO 8601 instant. */
  at: string;
  /** Hours from the first commit of the change to production. */
  leadTimeHours: number;
  /** It caused a failure in production (an incident, a rollback, or a hotfix). */
  failed: boolean;
  /** Hours until service was restored. Only for failed deployments. */
  restoreHours?: number;
}

export type MetricKey = 'frequency' | 'leadTime' | 'failureRate' | 'mttr';

export interface DoraSummary {
  deployments: number;
  failed: number;
  /** Deployments per week. */
  frequency: number;
  /** Median hours; null with no deployments. */
  leadTime: number | null;
  /** 0-1; null with no deployments. */
  failureRate: number | null;
  /** Mean hours to restore; null with no failures. */
  mttr: number | null;
}

/** A failure restored within this many hours counts as a quick recovery. */
export const QUICK_RESTORE_HOURS = 4;

export interface Outcomes {
  succeeded: number;
  failedQuick: number;
  failedSlow: number;
}

const WEEK = 7 * DAY;

export function median(values: number[]): number | null {
  if (!values.length) return null;
  const s = [...values].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid]! : (s[mid - 1]! + s[mid]!) / 2;
}

/** The four metrics for `deployments`, which span `weeks` weeks. */
export function summarize(deployments: Deployment[], weeks: number): DoraSummary {
  const failures = deployments.filter((d) => d.failed);
  const restores = failures.map((d) => d.restoreHours ?? 0);
  return {
    deployments: deployments.length,
    failed: failures.length,
    frequency: weeks > 0 ? deployments.length / weeks : 0,
    leadTime: median(deployments.map((d) => d.leadTimeHours)),
    failureRate: deployments.length ? failures.length / deployments.length : null,
    mttr: restores.length ? restores.reduce((a, b) => a + b, 0) / restores.length : null,
  };
}

export const inRange = (deployments: Deployment[], start: number, end: number) =>
  deployments.filter((d) => {
    const t = Date.parse(d.at);
    return t >= start && t < end;
  });

export interface WeekSummary extends DoraSummary {
  start: number;
}

/** One summary per week, for `weeks` weeks from `start`. */
export function weekly(deployments: Deployment[], start: number, weeks: number): WeekSummary[] {
  return Array.from({ length: weeks }, (_, i) => {
    const from = start + i * WEEK;
    return { start: from, ...summarize(inRange(deployments, from, from + WEEK), 1) };
  });
}

export function outcomes(deployments: Deployment[]): Outcomes {
  const out: Outcomes = { succeeded: 0, failedQuick: 0, failedSlow: 0 };
  for (const d of deployments) {
    if (!d.failed) out.succeeded += 1;
    else if ((d.restoreHours ?? Infinity) <= QUICK_RESTORE_HOURS) out.failedQuick += 1;
    else out.failedSlow += 1;
  }
  return out;
}

/** For deployment frequency more is better; for the other three, less is. */
export const HIGHER_IS_BETTER: Record<MetricKey, boolean> = { frequency: true, leadTime: false, failureRate: false, mttr: false };

export interface Change {
  /** (now - before) / before; null when it cannot be worked out. */
  ratio: number | null;
  verdict: 'better' | 'worse' | 'same' | 'unknown';
}

export function change(key: MetricKey, before: number | null, now: number | null): Change {
  if (before === null || now === null || before === 0) return { ratio: null, verdict: 'unknown' };
  const ratio = (now - before) / before;
  if (Math.abs(ratio) < 0.005) return { ratio, verdict: 'same' };
  return { ratio, verdict: ratio > 0 === HIGHER_IS_BETTER[key] ? 'better' : 'worse' };
}
