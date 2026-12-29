import { HOUR, toInterval } from '../domain/time';
import type { Conflict, Dataset, DeployStrategy, Gate, GateStatus, Id, Release, RuleId } from '../domain/types';
import { missingPlans } from '../engine/completeness';
import type { MilestonePlan } from '../engine/milestones';
import { needsUat, uatStatus, uatSummary } from './uat';

/**
 * Everything that feeds a go/no-go decision: how a release will be deployed, the gates it must
 * pass (accessibility, privacy, security and the like), the review held after it has run, and
 * the readiness of a batch of releases taken together.
 */

// ---------- deployment strategy ----------
export const STRATEGIES: DeployStrategy[] = ['all-at-once', 'rolling', 'blue-green', 'canary'];
export const STRATEGY: Record<DeployStrategy, { label: string; meaning: string }> = {
  'all-at-once': { label: 'All at once', meaning: 'Everything is replaced in one go. Simple, but a failure hits everyone and rollback means deploying again.' },
  rolling: { label: 'Rolling', meaning: 'Servers are updated a few at a time, so the service stays up while it changes.' },
  'blue-green': { label: 'Blue/green', meaning: 'A second, identical environment gets the new version. Traffic is switched over, and switched back at once if it fails.' },
  canary: { label: 'Canary', meaning: 'A small share of users gets the new version first. It is widened only if error rates stay healthy.' },
};

/** What a feature flag is, for the form and the guide. */
export const FLAG_MEANING =
  'The code goes live switched off. The feature is turned on later, separately, and can be turned off again without a deployment. This tool only notes that a flag is used; it does not switch it.';

/** How a release will be deployed, in a few words, including a feature flag if it has one. */
export function deploymentText(r: Release): string | null {
  const flag = r.featureFlag ? `behind a feature flag${r.featureFlagName?.trim() ? ` (${r.featureFlagName.trim()})` : ''}` : '';
  if (r.strategy) return `${STRATEGY[r.strategy].label}${flag ? `, ${flag}` : ''}`;
  return flag ? flag[0]!.toUpperCase() + flag.slice(1) : null;
}

// ---------- ephemeral environments ----------
/**
 * True when this release has an environment to itself: its environment is set up as ephemeral,
 * or the release is marked as using a temporary one. Production is never ephemeral.
 */
export function isEphemeral(ds: Dataset, r: Release): boolean {
  const env = ds.environments.find((e) => e.id === r.environmentId);
  return !!env && env.kind !== 'prod' && (!!env.ephemeral || !!r.ephemeral);
}

// ---------- gates ----------
export const GATE_STATUSES: GateStatus[] = ['pending', 'passed', 'failed', 'waived'];
export const GATE_LABEL: Record<GateStatus, string> = { pending: 'Not yet', passed: 'Passed', failed: 'Failed', waived: 'Waived' };

/** Three gates most organisations need. Offered as a starting point; nothing is added unless asked for. */
export const COMMON_GATES: Omit<Gate, 'id'>[] = [
  { name: 'Accessibility', description: 'Screen-reader, contrast and keyboard checks passed (for example WCAG 2.2 AA).' },
  { name: 'Data privacy', description: 'Reviewed for exposure of personal data and for the privacy laws that apply.' },
  { name: 'Security scan', description: 'Automated code and dependency scans are clean, or findings are accepted.' },
];

/** Gates are expected of the same releases as UAT: Normal changes to Production that have not yet run. */
export const needsGates = (ds: Dataset, r: Release) => (ds.gates ?? []).length > 0 && needsUat(ds, { ...r, uatNotNeeded: false });

export type GateState = 'none' | 'passed' | 'pending' | 'failed';
export interface GateSummary {
  state: GateState;
  items: { gate: Gate; status: GateStatus; reference: string }[];
  /** Gates not passed or waived. */
  open: Gate[];
  failed: Gate[];
}

export function gateStatus(ds: Dataset, r: Release): GateSummary {
  const items = (ds.gates ?? []).map((gate) => ({ gate, status: r.gates?.[gate.id]?.status ?? ('pending' as GateStatus), reference: r.gates?.[gate.id]?.reference ?? '' }));
  const failed = items.filter((i) => i.status === 'failed').map((i) => i.gate);
  const open = items.filter((i) => i.status === 'pending' || i.status === 'failed').map((i) => i.gate);
  return { state: !items.length ? 'none' : failed.length ? 'failed' : open.length ? 'pending' : 'passed', items, open, failed };
}

export function gateText(s: GateSummary): string {
  if (s.state === 'none') return 'No gates are set up';
  if (s.state === 'passed') return `All ${s.items.length} gates passed or waived`;
  if (s.state === 'failed') return `Failed: ${s.failed.map((g) => g.name).join(', ')}`;
  return `Not yet passed: ${s.open.map((g) => g.name).join(', ')}`;
}

// ---------- post-release review ----------
/** A review is expected after every Normal or Emergency change to Production has run. */
export function needsReview(ds: Dataset, r: Release): boolean {
  if (r.status !== 'completed' || r.changeClass === 'standard') return false;
  return ds.environments.find((e) => e.id === r.environmentId)?.kind === 'prod';
}
/** Reviews are held within this long of the release finishing, while it is fresh. */
export const REVIEW_WITHIN_MS = 48 * HOUR;
export const reviewDueAt = (r: Release, timeZone: string) => toInterval(r, timeZone).end + REVIEW_WITHIN_MS;
export const reviewHeld = (r: Release) => !!r.reviewedOn;

// ---------- readiness of one release ----------
export type Light = 'ok' | 'warn' | 'bad';
export interface ReadinessItem {
  key: 'conflicts' | 'request' | 'uat' | 'gates' | 'strategy' | 'path';
  label: string;
  light: Light;
  text: string;
}
export interface Readiness {
  release: Release;
  light: Light;
  items: ReadinessItem[];
}

/** Checks that have a line of their own below, so they are not counted twice under "conflicts". */
const OWN_LINE: RuleId[] = ['completeness', 'uat-signoff', 'release-gates', 'post-release-review'];
const worst = (lights: Light[]): Light => (lights.includes('bad') ? 'bad' : lights.includes('warn') ? 'warn' : 'ok');

/**
 * Is this release ready to go? Six things, each green, amber or red, and the worst of them
 * overall. Red means something a go/no-go meeting should not wave through; amber means ask.
 */
export function releaseReadiness(ds: Dataset, r: Release, conflicts: Conflict[], plans: MilestonePlan[]): Readiness {
  const mine = conflicts.filter((c) => c.releaseIds.includes(r.id) && !OWN_LINE.includes(c.rule));
  const serious = mine.filter((c) => c.severity === 'critical' || c.severity === 'high');
  const missing = r.changeClass === 'standard' ? [] : missingPlans(ds.changeRequests.find((c) => c.releaseId === r.id));
  const uat = uatStatus(ds, r);
  const gates = gateStatus(ds, r);
  const gated = needsGates(ds, r);
  const onPath = plans.flatMap((p) => p.steps.filter((s) => s.releaseId === r.id).map((step) => ({ plan: p, step })));
  const late = onPath.filter((x) => x.plan.status === 'late');
  const tight = onPath.filter((x) => x.plan.status === 'tight' && x.step.critical);

  const items: ReadinessItem[] = [
    {
      key: 'conflicts',
      label: 'Schedule',
      light: serious.length ? 'bad' : mine.length ? 'warn' : 'ok',
      text: mine.length ? `${mine.length} conflict${mine.length === 1 ? '' : 's'}${serious.length ? `, ${serious.length} serious` : ''}` : 'No conflicts',
    },
    {
      key: 'request',
      label: 'Change request',
      light: missing.length ? 'bad' : 'ok',
      text: missing.length ? `No ${missing.join(' and no ')}` : r.changeClass === 'standard' ? 'Standard change, pre-approved' : 'Complete',
    },
    {
      key: 'uat',
      label: 'UAT',
      light: uat.state === 'signed-off' || uat.state === 'not-needed' ? 'ok' : uat.state === 'failed' || uat.state === 'no-journeys' ? 'bad' : 'warn',
      text: uatSummary(uat, r),
    },
    {
      key: 'gates',
      label: 'Gates',
      light: !gated || gates.state === 'passed' || gates.state === 'none' ? 'ok' : gates.state === 'failed' ? 'bad' : 'warn',
      text: !gated && gates.state !== 'none' ? 'Not required for this release' : gateText(gates),
    },
    {
      key: 'strategy',
      label: 'Deployment',
      light: r.strategy ? 'ok' : 'warn',
      text: r.strategy ? deploymentText(r)! : r.featureFlag ? `${deploymentText(r)}; strategy not recorded` : 'Strategy not recorded',
    },
    {
      key: 'path',
      label: 'Milestone',
      light: late.length ? 'bad' : tight.length ? 'warn' : 'ok',
      text: late.length
        ? `${late[0]!.plan.milestone.name} is late by ${late[0]!.plan.spare}`
        : tight.length
          ? `On the critical path of ${tight[0]!.plan.milestone.name}, ${tight[0]!.step.spare} to spare`
          : onPath.length
            ? `Needed for ${onPath[0]!.plan.milestone.name}, ${onPath[0]!.step.spare} to spare`
            : 'Not tied to a milestone',
    },
  ];
  return { release: r, light: worst(items.map((i) => i.light)), items };
}

/** Releases a readiness review looks at: everything still to go to Production. */
export const readinessReleases = (ds: Dataset): Release[] => {
  const prod = new Set(ds.environments.filter((e) => e.kind === 'prod').map((e) => e.id));
  return ds.releases.filter((r) => prod.has(r.environmentId) && r.status !== 'completed' && r.status !== 'cancelled');
};

/** Things a meeting decides by asking people, not by looking at the calendar. */
export const DEFAULT_CRITERIA = [
  'Support and customer-facing teams are briefed',
  'Monitoring and on-call cover are in place',
  'The rollback has been rehearsed or is proven',
  'Communications to users are ready',
];

export const DECISION: Record<'go' | 'no-go' | 'delay', string> = { go: 'Go', 'no-go': 'No-go', delay: 'Delay' };

export const newId = (prefix: string, taken: Id[]) => {
  let n = taken.length + 1;
  while (taken.includes(`${prefix}-${n}`)) n += 1;
  return `${prefix}-${n}`;
};
