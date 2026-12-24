import { DAY, MINUTE, type Interval } from '../domain/time';
import type { Dataset, Id, Milestone } from '../domain/types';
import { buildContext, type EvalOptions } from './context';
import { envDoubleBooking } from './envDoubleBooking';
import { findCycles } from './graph';
import { guardrail } from './guardrail';
import { shifted } from './suggest';
import { timeOverlap } from './timeOverlap';

/**
 * - empty: no release is assigned to the milestone.
 * - cycle: its releases wait on each other in a circle, so nothing can be calculated.
 * - late: the work cannot finish by the due date as scheduled.
 * - tight: it finishes in time with less than TIGHT_MS to spare.
 * - on-track: it finishes in time with more than that.
 */
export type MilestoneStatus = 'empty' | 'cycle' | 'late' | 'tight' | 'on-track';

/** Less spare time than this and a milestone is reported as tight. */
export const TIGHT_MS = DAY;

export interface PlanStep {
  releaseId: Id;
  /** When the release is scheduled. */
  iv: Interval;
  /** Earliest it can really finish: its scheduled end, or later if something it waits for overruns it. */
  projectedEnd: number;
  /** Latest it can finish without the milestone being missed. */
  latestEnd: number;
  /** Spare time: latestEnd - projectedEnd. Negative when the milestone is already missed through this release. */
  floatMs: number;
  /** On the critical path: no release in the plan has less spare time. */
  critical: boolean;
  /** Assigned to the milestone itself, as opposed to being something a deliverable waits for. */
  deliverable: boolean;
  /** Releases in the plan that this one waits for. */
  waitsFor: Id[];
}

export interface MilestonePlan {
  milestone: Milestone;
  dueAt: number;
  status: MilestoneStatus;
  /** Every release the milestone needs, in schedule order. Empty for `empty` and `cycle`. */
  steps: PlanStep[];
  /** When the last deliverable can finish. */
  projectedFinish: number | null;
  /** dueAt - projectedFinish: the spare time of the critical path. Negative = late by that much. */
  slackMs: number | null;
  /** The releases that wait on each other, when status is `cycle`. */
  cycle: Id[] | null;
}

/**
 * Critical-path analysis for every milestone.
 *
 * A milestone needs its deliverables and everything they wait for, directly or through other
 * releases. Two passes over that set:
 * - forward: a release finishes at its scheduled end, or later if a release it waits for
 *   finishes after its scheduled start (it is pushed back, keeping its duration);
 * - backward from the due date: the latest each release may finish so that everything after
 *   it, run back to back, still meets the date.
 * The difference is the release's spare time. The releases with the least are the critical path.
 */
export function milestonePlans(ds: Dataset, opts: EvalOptions): MilestonePlan[] {
  const ctx = buildContext(ds, opts);
  const activeIds = new Set(ctx.active.map((r) => r.id));
  const waitsFor = new Map<Id, Id[]>();
  for (const d of ds.dependencies) {
    if (!activeIds.has(d.releaseId) || !activeIds.has(d.dependsOnReleaseId)) continue;
    waitsFor.set(d.releaseId, [...(waitsFor.get(d.releaseId) ?? []), d.dependsOnReleaseId]);
  }

  return ds.milestones.map((milestone): MilestonePlan => {
    const dueAt = Date.parse(milestone.dueAt);
    const blank = { milestone, dueAt, steps: [], projectedFinish: null, slackMs: null, cycle: null };
    const deliverables = ctx.active.filter((r) => r.milestoneId === milestone.id).map((r) => r.id);
    if (!deliverables.length || Number.isNaN(dueAt)) return { ...blank, status: 'empty' };

    // Everything the deliverables wait for, however far back.
    const needed = new Set<Id>(deliverables);
    for (const queue = [...deliverables]; queue.length; ) {
      for (const up of waitsFor.get(queue.shift()!) ?? []) {
        if (!needed.has(up)) {
          needed.add(up);
          queue.push(up);
        }
      }
    }
    const edges = ds.dependencies.filter((d) => needed.has(d.releaseId) && needed.has(d.dependsOnReleaseId));
    const cycles = findCycles(needed, edges);
    if (cycles.length) return { ...blank, status: 'cycle', cycle: cycles[0]! };

    // Order so that a release comes after everything it waits for.
    const order: Id[] = [];
    const placed = new Set<Id>();
    const visit = (id: Id) => {
      if (placed.has(id)) return;
      placed.add(id);
      for (const up of waitsFor.get(id) ?? []) visit(up);
      order.push(id);
    };
    for (const id of [...needed].sort()) visit(id);

    const iv = new Map(order.map((id) => [id, ctx.interval(ctx.release(id)!)]));
    const projectedEnd = new Map<Id, number>();
    for (const id of order) {
      const { start, end } = iv.get(id)!;
      const ready = Math.max(start, ...(waitsFor.get(id) ?? []).map((up) => projectedEnd.get(up)!));
      projectedEnd.set(id, ready + (end - start));
    }

    const latestEnd = new Map<Id, number>();
    const isDeliverable = new Set(deliverables);
    for (const id of [...order].reverse()) {
      const { start, end } = iv.get(id)!;
      if (isDeliverable.has(id)) latestEnd.set(id, Math.min(latestEnd.get(id) ?? Infinity, dueAt));
      const latestStart = latestEnd.get(id)! - (end - start);
      for (const up of waitsFor.get(id) ?? []) latestEnd.set(up, Math.min(latestEnd.get(up) ?? Infinity, latestStart));
    }

    const projectedFinish = Math.max(...deliverables.map((id) => projectedEnd.get(id)!));
    const slackMs = dueAt - projectedFinish;
    const steps = order
      .map((id): PlanStep => {
        const floatMs = latestEnd.get(id)! - projectedEnd.get(id)!;
        return {
          releaseId: id,
          iv: iv.get(id)!,
          projectedEnd: projectedEnd.get(id)!,
          latestEnd: latestEnd.get(id)!,
          floatMs,
          critical: floatMs <= slackMs,
          deliverable: isDeliverable.has(id),
          waitsFor: waitsFor.get(id) ?? [],
        };
      })
      .sort((a, b) => a.iv.start - b.iv.start || a.releaseId.localeCompare(b.releaseId));

    return {
      milestone,
      dueAt,
      status: slackMs < 0 ? 'late' : slackMs < TIGHT_MS ? 'tight' : 'on-track',
      steps,
      projectedFinish,
      slackMs,
      cycle: null,
    };
  });
}

export interface ReleasePlan {
  plan: MilestonePlan;
  step: PlanStep;
}

/** For each release, the milestones it is needed for and its step in each plan. */
export function plansByRelease(plans: MilestonePlan[]): Map<Id, ReleasePlan[]> {
  const out = new Map<Id, ReleasePlan[]>();
  for (const plan of plans) for (const step of plan.steps) out.set(step.releaseId, [...(out.get(step.releaseId) ?? []), { plan, step }]);
  return out;
}

export interface UsableFloat {
  /** How far the release can really slip: the latest allowed slot inside its spare time. */
  usableMs: number;
  /** Why the rest of the spare time cannot be used; null when all of it can. */
  limitedBy: string | null;
}

const HORIZON_MS = 28 * DAY;

/**
 * Spare time is plain arithmetic on dates: it does not know that the hours it counts may fall
 * inside a blackout, a freeze, outside a maintenance window, or on a booked environment.
 * This looks for the latest slot within `floatMs` where the release itself breaks none of those
 * rules, stepping back in 30-minute steps (whole days for all-day releases).
 *
 * Clashes with releases that wait for this one are ignored: they would be pushed back too.
 * The slots those later releases would be pushed into are not checked.
 */
export function usableFloat(ds: Dataset, releaseId: Id, floatMs: number, opts: EvalOptions, stepMinutes = 30): UsableFloat {
  const r = ds.releases.find((x) => x.id === releaseId);
  if (!r || floatMs <= 0) return { usableMs: 0, limitedBy: null };

  const downstream = new Set<Id>();
  for (const queue = [releaseId]; queue.length; ) {
    const cur = queue.shift()!;
    for (const d of ds.dependencies) {
      if (d.dependsOnReleaseId === cur && !downstream.has(d.releaseId)) {
        downstream.add(d.releaseId);
        queue.push(d.releaseId);
      }
    }
  }

  const blockers = (delta: number): string[] => {
    const candidate = shifted(r, delta);
    const next: Dataset = { ...ds, releases: ds.releases.map((x) => (x.id === releaseId ? candidate : x)) };
    const ctx = buildContext(next, opts, releaseId);
    // Guardrails first, so a window is named as the reason ahead of a clash it also causes.
    return [guardrail, envDoubleBooking, timeOverlap]
      .flatMap((rule) => rule(ctx))
      .filter((c) => {
        const other = c.releaseIds.find((id) => id !== releaseId);
        return !(c.rule !== 'guardrail' && c.releaseIds.length === 2 && other && downstream.has(other));
      })
      .map((c) => c.message);
  };

  // Deltas are minutes for timed releases and days for all-day ones (see `shifted`).
  const unit = r.allDay ? DAY : MINUTE;
  const step = r.allDay ? 1 : stepMinutes;
  const capped = Math.min(floatMs, HORIZON_MS);
  const latest = Math.floor(capped / unit);
  if (latest < 1) return { usableMs: 0, limitedBy: null };

  const atLatest = blockers(latest);
  if (!atLatest.length) return { usableMs: floatMs <= HORIZON_MS ? floatMs : latest * unit, limitedBy: null };
  for (let delta = Math.floor((latest - 1) / step) * step; delta >= step; delta -= step) {
    if (!blockers(delta).length) return { usableMs: delta * unit, limitedBy: atLatest[0]! };
  }
  return { usableMs: 0, limitedBy: atLatest[0]! };
}
