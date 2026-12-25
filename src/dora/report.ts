import { DAY, HOUR, toInterval } from '../domain/time';
import type { Dataset, Deployment, Id } from '../domain/types';
import { inRange, outcomes, summarize, weekly, type DoraSummary, type Outcomes, type WeekSummary } from './metrics';
import { weekStart } from './mock';

const WEEK = 7 * DAY;
/** The bar graph shows at most this many weeks. */
export const MAX_CHART_WEEKS = 24;

/**
 * Completed Production releases, as deployments. A release reaches production when it ends;
 * lead time runs from when work began, and recovery from the end of the release.
 */
export function deploymentsFromReleases(ds: Dataset, timeZone: string): Deployment[] {
  const prod = new Set(ds.environments.filter((e) => e.kind === 'prod').map((e) => e.id));
  return ds.releases
    .filter((r) => r.status === 'completed' && prod.has(r.environmentId))
    .map((r) => {
      const at = toInterval(r, timeZone).end;
      const began = r.workStartedAt ? Date.parse(r.workStartedAt) : NaN;
      const restored = r.restoredAt ? Date.parse(r.restoredAt) : NaN;
      return {
        id: r.id,
        at: new Date(at).toISOString(),
        leadTimeHours: Number.isNaN(began) || began > at ? null : (at - began) / HOUR,
        failed: !!r.failed,
        productId: r.productId,
        ...(r.failed && !Number.isNaN(restored) && restored >= at ? { restoreHours: (restored - at) / HOUR } : {}),
      };
    });
}

/** Narrow the metrics to one team or one product. Both null = everything together. */
export interface DoraScope {
  teamId: Id | null;
  productId: Id | null;
}
export const COLLECTIVE: DoraScope = { teamId: null, productId: null };

/** Every deployment counted, oldest first: recorded history plus completed Production releases up to `now`. */
export function allDeployments(ds: Dataset, timeZone: string, now: number): Deployment[] {
  return [...ds.deployments, ...deploymentsFromReleases(ds, timeZone)]
    .filter((d) => Date.parse(d.at) <= now)
    .sort((a, b) => a.at.localeCompare(b.at) || a.id.localeCompare(b.id));
}

/** The moment tracking began: the date that was set, or else the week of the first deployment of all. */
function trackingStartOf(ds: Dataset, all: Deployment[]): number | null {
  const set = ds.dora.trackingStart ? Date.parse(ds.dora.trackingStart) : NaN;
  if (!Number.isNaN(set)) return set;
  return all.length ? weekStart(Date.parse(all[0]!.at)) : null;
}

const inScope = (ds: Dataset, scope: DoraScope) => {
  if (scope.productId) return (d: Deployment) => d.productId === scope.productId;
  if (scope.teamId) {
    const ids = new Set(ds.products.filter((p) => p.teamId === scope.teamId).map((p) => p.id));
    return (d: Deployment) => !!d.productId && ids.has(d.productId);
  }
  return () => true;
};

export interface DoraReport {
  /** Every deployment counted: recorded history plus completed Production releases, oldest first. */
  deployments: Deployment[];
  /** Start of the tracked period; null when there is nothing to track yet. */
  trackingStart: number | null;
  tracked: { summary: DoraSummary; weeks: number; outcomes: Outcomes; from: number; to: number } | null;
  /**
   * What the tracked figures are compared with: figures the user entered, or the history
   * before tracking began. Null when there is neither.
   */
  baseline:
    | { source: 'entered'; summary: DoraSummary }
    | { source: 'history'; summary: DoraSummary; weeks: number; outcomes: Outcomes; from: number; to: number }
    | null;
  /** Weekly figures for the bar graph, oldest first, with the period each week belongs to. */
  weeks: (WeekSummary & { period: 'baseline' | 'tracked' })[];
}

/**
 * The DORA picture for a dataset at `now`. Weeks begin Monday 00:00 UTC. The current week is
 * included only once it has a deployment, so an unfinished week does not read as a collapse.
 */
export function doraReport(ds: Dataset, timeZone: string, now: number, scope: DoraScope = COLLECTIVE): DoraReport {
  const all = allDeployments(ds, timeZone, now);
  // The periods are the same for every team and product, so their figures can be compared.
  const trackingStart = trackingStartOf(ds, all);
  const scoped = !!(scope.teamId || scope.productId);
  const deployments = all.filter(inScope(ds, scope));
  // Figures typed in as a baseline describe everything together, so they are not used for one team or product.
  const entered = scoped ? null : ds.dora.baseline;
  const enteredSummary: DoraSummary | null = entered
    ? { deployments: 0, failed: 0, frequency: entered.frequency, leadTime: entered.leadTimeHours, failureRate: entered.failureRate, mttr: entered.mttrHours }
    : null;

  if (trackingStart === null) {
    return { deployments, trackingStart, tracked: null, baseline: enteredSummary ? { source: 'entered', summary: enteredSummary } : null, weeks: [] };
  }

  const thisWeek = weekStart(now);
  const end = inRange(deployments, thisWeek, Infinity).length ? thisWeek + WEEK : thisWeek;
  const since = inRange(deployments, trackingStart, Infinity);
  const before = inRange(deployments, -Infinity, trackingStart);
  const wholeWeeks = (from: number, to: number) => Math.max(1, Math.ceil((to - from) / WEEK));

  const trackedWeeks = wholeWeeks(trackingStart, end);
  const tracked = since.length ? { summary: summarize(since, trackedWeeks), weeks: trackedWeeks, outcomes: outcomes(since), from: trackingStart, to: Math.max(end, trackingStart + WEEK) } : null;

  let baseline: DoraReport['baseline'] = null;
  if (enteredSummary) baseline = { source: 'entered', summary: enteredSummary };
  else if (before.length) {
    const from = weekStart(Date.parse(before[0]!.at));
    const weeks = wholeWeeks(from, trackingStart);
    baseline = { source: 'history', summary: summarize(before, weeks), weeks, outcomes: outcomes(before), from, to: trackingStart };
  }

  // Bar graph: the most recent weeks that hold any data, baseline weeks only when they are the baseline.
  const firstShown = baseline?.source === 'history' ? baseline.from : weekStart(trackingStart);
  const lastWeek = Math.max(end - WEEK, firstShown);
  const chartStart = Math.max(firstShown, lastWeek - (MAX_CHART_WEEKS - 1) * WEEK);
  const shown = baseline?.source === 'history' ? deployments : since;
  const weeks = weekly(shown, chartStart, Math.round((lastWeek - chartStart) / WEEK) + 1).map((w) => ({
    ...w,
    period: w.start + WEEK <= trackingStart ? ('baseline' as const) : ('tracked' as const),
  }));

  return { deployments, trackingStart, tracked, baseline, weeks };
}

export interface BreakdownRow {
  /** Team or product id; null for deployments that name no product. */
  id: Id | null;
  name: string;
  tracked: DoraSummary | null;
  /** From history before tracking began; null when there is none for this row. */
  baseline: DoraSummary | null;
}

/** The four metrics side by side for every team, or every product, over the same periods. */
export function doraBreakdown(ds: Dataset, timeZone: string, now: number, by: 'team' | 'product'): BreakdownRow[] {
  const groups: { id: Id | null; name: string; scope: DoraScope }[] =
    by === 'team'
      ? ds.teams.map((t) => ({ id: t.id, name: t.name, scope: { teamId: t.id, productId: null } }))
      : ds.products.map((p) => ({ id: p.id, name: p.name, scope: { teamId: null, productId: p.id } }));
  const rows: BreakdownRow[] = groups
    .map((g) => {
      const r = doraReport(ds, timeZone, now, g.scope);
      return { id: g.id, name: g.name, tracked: r.tracked?.summary ?? null, baseline: r.baseline?.source === 'history' ? r.baseline.summary : null, any: r.deployments.length > 0 };
    })
    .filter((r) => r.any)
    .map((r): BreakdownRow => ({ id: r.id, name: r.name, tracked: r.tracked, baseline: r.baseline }))
    .sort((a, b) => (b.tracked?.deployments ?? 0) - (a.tracked?.deployments ?? 0) || a.name.localeCompare(b.name));

  // Deployments with no product (older imported history) are shown, not silently dropped.
  const known = new Set(ds.products.map((p) => p.id));
  const loose = allDeployments(ds, timeZone, now).filter((d) => !d.productId || !known.has(d.productId));
  if (loose.length) {
    const start = trackingStartOf(ds, allDeployments(ds, timeZone, now));
    const since = start === null ? loose : inRange(loose, start, Infinity);
    const whole = doraReport(ds, timeZone, now);
    rows.push({ id: null, name: 'No product recorded', tracked: since.length ? summarize(since, whole.tracked?.weeks ?? 1) : null, baseline: null });
  }
  return rows;
}
