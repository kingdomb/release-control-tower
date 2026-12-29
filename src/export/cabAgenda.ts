import { DAY, overlaps, toInterval, type Interval } from '../domain/time';
import type { ChangeClass, Conflict, Dataset, Release } from '../domain/types';
import { deploymentText, gateStatus, gateText, isEphemeral, needsGates, needsReview, reviewHeld } from '../data/readiness';
import { needsUat, uatStatus, uatSummary } from '../data/uat';
import { missingPlans } from '../engine/completeness';
import { milestonePlans, plansByRelease, type MilestonePlan } from '../engine/milestones';

/** Minimum Viable CAB: the four roles that must be in the room. */
export const CAB_ROLES = ['Change Manager', 'Operations', 'Development', 'Business / Product'] as const;

export interface AgendaChange {
  release: Release;
  team: string;
  product: string;
  environment: string;
  impactRisk: string;
  missing: string[];
  conflictCount: number;
  /** Milestones this change is needed for, with its spare time for each. */
  milestones: { name: string; floatMs: number; spare: string; critical: boolean }[];
  /** Where its user acceptance testing stands; null when UAT does not apply and nothing is recorded. */
  uat: { text: string; ok: boolean } | null;
  /** Release gates, when they apply to this change. */
  gates: { text: string; ok: boolean } | null;
  /** How it will be deployed, when recorded, including a feature flag if it has one. */
  strategy: string | null;
}

export interface OpenRisk {
  releaseId: string;
  title: string;
  kind: 'incomplete-rfc' | 'emergency-review' | 'stated-risk' | 'unresolved-conflict' | 'milestone' | 'uat' | 'gates' | 'review';
  text: string;
}

export interface CabAgenda {
  week: Interval;
  /** Changes needing a decision (Normal), reviewed after the fact (Emergency), and pre-approved (Standard). */
  changes: Record<ChangeClass, AgendaChange[]>;
  conflicts: Conflict[];
  risks: OpenRisk[];
  /** Milestones due this week or with a release in it. */
  milestones: MilestonePlan[];
  /** Reviews of releases that ran this week: held (with what was learned) or still owed. */
  reviews: { release: Release; held: boolean; lessons: string; actions: string }[];
}

/** Everything the CAB needs for the week starting at `weekStart` (local midnight). */
export function buildCabAgenda(ds: Dataset, conflicts: Conflict[], weekStart: number, timeZone: string): CabAgenda {
  const week = { start: weekStart, end: weekStart + 7 * DAY };
  const inWeek = ds.releases
    .filter((r) => r.status !== 'cancelled' && overlaps(toInterval(r, timeZone), week))
    .sort((a, b) => toInterval(a, timeZone).start - toInterval(b, timeZone).start);
  const ids = new Set(inWeek.map((r) => r.id));
  const weekConflicts = conflicts.filter((c) => c.releaseIds.some((id) => ids.has(id)));

  const plans = milestonePlans(ds, { timeZone });
  const byRelease = plansByRelease(plans);
  const milestones = plans.filter((p) => (p.dueAt >= week.start && p.dueAt < week.end) || p.steps.some((s) => ids.has(s.releaseId)));

  const uatOf = (r: Release): AgendaChange['uat'] => {
    const s = uatStatus(ds, r);
    if (s.state === 'not-needed' && !r.uatNotNeeded) return null;
    return { text: uatSummary(s, r), ok: s.state === 'signed-off' || s.state === 'not-needed' };
  };

  const toChange = (r: Release): AgendaChange => {
    const product = ds.products.find((p) => p.id === r.productId);
    const cr = ds.changeRequests.find((c) => c.releaseId === r.id);
    return {
      release: r,
      product: product?.name ?? r.productId,
      team: ds.teams.find((t) => t.id === product?.teamId)?.name ?? '-',
      environment: `${ds.environments.find((e) => e.id === r.environmentId)?.name ?? r.environmentId}${isEphemeral(ds, r) ? ' (its own temporary copy)' : ''}`,
      impactRisk: cr?.impactRisk ?? '',
      missing: r.changeClass === 'standard' ? [] : missingPlans(cr),
      conflictCount: weekConflicts.filter((c) => c.releaseIds.includes(r.id)).length,
      uat: uatOf(r),
      gates: needsGates(ds, r) ? { text: gateText(gateStatus(ds, r)), ok: gateStatus(ds, r).state === 'passed' } : null,
      strategy: deploymentText(r),
      milestones: (byRelease.get(r.id) ?? []).map(({ plan, step }) => ({ name: plan.milestone.name, floatMs: step.floatMs, spare: step.spare, critical: step.critical })),
    };
  };
  const changes: CabAgenda['changes'] = { normal: [], emergency: [], standard: [] };
  for (const r of inWeek) changes[r.changeClass].push(toChange(r));

  const risks: OpenRisk[] = [];
  for (const c of [...changes.normal, ...changes.emergency]) {
    const { release: r } = c;
    if (c.missing.length) risks.push({ releaseId: r.id, title: r.title, kind: 'incomplete-rfc', text: `No ${c.missing.join(' and no ')}.` });
    if (r.changeClass === 'emergency') {
      risks.push({ releaseId: r.id, title: r.title, kind: 'emergency-review', text: 'Emergency change: confirm ECAB approval and post-implementation review.' });
    }
    if (c.gates && !c.gates.ok) risks.push({ releaseId: r.id, title: r.title, kind: 'gates', text: `Release gates: ${c.gates.text}.` });
    if (needsReview(ds, r) && !reviewHeld(r)) risks.push({ releaseId: r.id, title: r.title, kind: 'review', text: 'It has run and no post-release review is recorded.' });
    if (needsUat(ds, r) && c.uat && !c.uat.ok) risks.push({ releaseId: r.id, title: r.title, kind: 'uat', text: `UAT: ${c.uat.text}.` });
    if (/^(medium|high)/i.test(c.impactRisk)) risks.push({ releaseId: r.id, title: r.title, kind: 'stated-risk', text: c.impactRisk });
  }
  for (const c of weekConflicts.filter((x) => x.severity === 'critical' || x.severity === 'high')) {
    const id = c.releaseIds.find((x) => ids.has(x))!;
    risks.push({ releaseId: id, title: ds.releases.find((r) => r.id === id)?.title ?? id, kind: 'unresolved-conflict', text: c.message });
  }

  for (const p of milestones) {
    if (p.status === 'late') {
      risks.push({ releaseId: '', title: `Milestone: ${p.milestone.name}`, kind: 'milestone', text: `Late by ${p.spare} as scheduled.` });
    } else if (p.status === 'cycle') {
      risks.push({ releaseId: '', title: `Milestone: ${p.milestone.name}`, kind: 'milestone', text: 'Its releases wait on each other in a circle, so it cannot be planned.' });
    }
  }

  const reviews = inWeek.filter((r) => needsReview(ds, r)).map((r) => ({ release: r, held: reviewHeld(r), lessons: r.reviewLessons ?? '', actions: r.reviewActions ?? '' }));

  return { week, changes, conflicts: weekConflicts, risks, milestones, reviews };
}
