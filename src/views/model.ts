import { formatShort } from '../domain/time';
import type { ChangeClass, Conflict, Dataset, Id, Release, RuleId, Window } from '../domain/types';
import type { MilestonePlan, MilestoneStatus } from '../engine/milestones';

/** Integrated view = no team; regular view = one team (optionally one product). */
export interface Scope {
  teamId: Id | null;
  productId: Id | null;
}

export const integrated: Scope = { teamId: null, productId: null };

export function visibleReleases(ds: Dataset, scope: Scope): Release[] {
  if (!scope.teamId) return ds.releases;
  const productIds = new Set(
    ds.products.filter((p) => p.teamId === scope.teamId && (!scope.productId || p.id === scope.productId)).map((p) => p.id),
  );
  return ds.releases.filter((r) => productIds.has(r.productId));
}

/** Windows that can apply to anything in scope. */
export function visibleWindows(ds: Dataset, scope: Scope): Window[] {
  if (!scope.teamId) return ds.windows;
  return ds.windows.filter((w) => !w.scope.teamIds?.length || w.scope.teamIds.includes(scope.teamId!));
}

/** Conflicts that involve at least one visible release (the same evaluation feeds every view). */
export function visibleConflicts(conflicts: Conflict[], releases: Release[]): Conflict[] {
  const ids = new Set(releases.map((r) => r.id));
  return conflicts.filter((c) => c.releaseIds.some((id) => ids.has(id)));
}

export function conflictsByRelease(conflicts: Conflict[]): Map<Id, Conflict[]> {
  const map = new Map<Id, Conflict[]>();
  for (const c of conflicts) for (const id of c.releaseIds) map.set(id, [...(map.get(id) ?? []), c]);
  return map;
}

export const CHANGE_CLASS: Record<ChangeClass, { label: string; meaning: string }> = {
  standard: { label: 'Standard', meaning: 'Low-risk, repetitive, pre-approved change.' },
  normal: { label: 'Normal', meaning: 'Scheduled change that is risk-assessed and approved before it runs.' },
  emergency: {
    label: 'Emergency',
    meaning: 'Urgent fix for a critical outage or security threat, documented right after.',
  },
};

export const RULE_LABEL: Record<RuleId, string> = {
  'time-overlap': 'Time overlap',
  'environment-double-booking': 'Environment double-booking',
  guardrail: 'Guardrail violation',
  'dependency-order': 'Dependency order',
  completeness: 'Incomplete change request',
  'uat-signoff': 'UAT not signed off',
  'release-gates': 'Release gate not passed',
  'post-release-review': 'Post-release review due',
};

export const WINDOW_LABEL: Record<Window['kind'], string> = {
  blackout: 'Blackout',
  freeze: 'Freeze',
  maintenance: 'Maintenance window',
};

export const teamName = (ds: Dataset, release: Release) => {
  const teamId = ds.products.find((p) => p.id === release.productId)?.teamId;
  return ds.teams.find((t) => t.id === teamId)?.name ?? 'Unknown team';
};

export const MILESTONE_STATUS: Record<MilestoneStatus, { label: string; tone: 'go' | 'amber' | 'alert' | 'muted' }> = {
  'on-track': { label: 'On track', tone: 'go' },
  tight: { label: 'Tight', tone: 'amber' },
  late: { label: 'Late', tone: 'alert' },
  cycle: { label: 'Cannot be planned', tone: 'alert' },
  empty: { label: 'Nothing assigned', tone: 'muted' },
};

/** "2h to spare" or "late by 3h". `amount` is the size in words; `late` says which side of zero. */
export const spareText = (amount: string, late: boolean) => (late ? `late by ${amount}` : `${amount} to spare`);

/** One plain sentence on where a milestone stands. */
export function planSummary(plan: MilestonePlan, timeZone: string, title: (id: Id) => string): string {
  switch (plan.status) {
    case 'empty':
      return 'No release is assigned to this milestone yet.';
    case 'cycle':
      return `Cannot be planned: ${(plan.cycle ?? []).map(title).join(', ')} wait on each other in a circle.`;
    case 'late':
      return `Late by ${plan.spare}: as scheduled, the last release finishes ${formatShort(plan.projectedFinish!, timeZone)}.`;
    case 'tight':
      return `Tight: the last release finishes ${formatShort(plan.projectedFinish!, timeZone)}, only ${plan.spare} before it is due.`;
    case 'on-track':
      return `On track: the last release finishes ${formatShort(plan.projectedFinish!, timeZone)}, ${plan.spare} before it is due.`;
  }
}

/** How a release is marked when a milestone's path is shown on the calendar. */
export interface ChainMark {
  milestone: string;
  /** Position on the critical path (1 = first), or null for a release that is needed but has room. */
  step: number | null;
  floatMs: number;
  /** Spare time in words, as shown (working hours when that is switched on). */
  spare: string;
}

export function chainMarks(plan: MilestonePlan | undefined): Map<Id, ChainMark> {
  const out = new Map<Id, ChainMark>();
  let n = 0;
  for (const s of plan?.steps ?? []) {
    out.set(s.releaseId, { milestone: plan!.milestone.name, step: s.critical ? ++n : null, floatMs: s.floatMs, spare: s.spare });
  }
  return out;
}

export const markDescription = (m: ChainMark) =>
  m.step ? `Critical path to ${m.milestone}, step ${m.step}, ${spareText(m.spare, m.floatMs < 0)}.` : `Needed for ${m.milestone}, ${spareText(m.spare, m.floatMs < 0)}.`;

/** Accessible name and native tooltip for a strip. */
export function stripDescription(release: Release, conflicts: Conflict[], when: string, mark?: ChainMark): string {
  // Said on the strip itself: these two change how the release should be read.
  const notes = `${release.ephemeral ? ', own temporary environment' : ''}${release.featureFlag ? ', behind a feature flag' : ''}`;
  const head = `${release.title}, ${CHANGE_CLASS[release.changeClass].label} change${notes}, ${when}`;
  const path = mark ? ` ${markDescription(mark)}` : '';
  if (!conflicts.length) return `${head}. No conflicts.${path}`;
  return `${head}. ${conflicts.length} conflict${conflicts.length > 1 ? 's' : ''}: ${conflicts
    .map((c) => `${RULE_LABEL[c.rule]}: ${c.message}`)
    .join(' ')}${path}`;
}
