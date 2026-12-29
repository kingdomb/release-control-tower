/**
 * Domain model for the Release Control Tower.
 *
 * Time values are strings:
 * - timed items: ISO 8601 instants with an offset, stored in UTC ("2026-03-10T14:00:00.000Z")
 * - all-day items (`allDay: true`): calendar dates "YYYY-MM-DD", end date exclusive,
 *   interpreted in the evaluation time zone.
 * Every range is half-open: [startAt, endAt). Ranges that only touch do not overlap.
 */

export type Id = string;

export interface Timed {
  startAt: string;
  endAt: string;
  allDay?: boolean;
}

export interface Team {
  id: Id;
  name: string;
}

export interface Product {
  id: Id;
  name: string;
  teamId: Id;
}

export type EnvironmentKind = 'dev' | 'staging-uat' | 'prod';

export interface Environment {
  id: Id;
  name: string;
  kind: EnvironmentKind;
  /**
   * Every change gets its own temporary copy of this environment, made for it and thrown away
   * afterwards. Nothing is shared, so releases here cannot double-book it. Never for Production.
   */
  ephemeral?: boolean;
}

export type ReleaseStatus = 'planned' | 'approved' | 'in-progress' | 'completed' | 'cancelled';

export type ChangeClass = 'standard' | 'normal' | 'emergency';

export interface Release extends Timed {
  id: Id;
  productId: Id;
  title: string;
  environmentId: Id;
  status: ReleaseStatus;
  changeClass: ChangeClass;
  /** Configuration items this release touches (asset mapping). */
  configItemIds?: Id[];
  /** The milestone this release must be finished for, if any. */
  milestoneId?: Id;
  /**
   * How it went, recorded once the release is completed. A completed Production release counts
   * as a deployment in the DORA metrics.
   */
  /** When work on the change began (first commit). Lead time runs from here to the release's end. */
  workStartedAt?: string;
  /** It caused a failure in production. */
  failed?: boolean;
  /** When service was restored after that failure. */
  restoredAt?: string;
  /** Who accepted the user acceptance testing, and the date (YYYY-MM-DD). */
  uatSignedOffBy?: string;
  uatSignedOffOn?: string;
  /** This release does not need user acceptance testing, so its absence is not flagged. */
  uatNotNeeded?: boolean;
  /** How the change is put into the environment. */
  strategy?: DeployStrategy;
  /** The change is behind a feature flag: it goes live switched off and is turned on separately. */
  featureFlag?: boolean;
  /** The flag's name, if it helps to say which. */
  featureFlagName?: string;
  /** This release uses its own temporary environment, even though its environment is normally shared. */
  ephemeral?: boolean;
  /** Result for each release gate, by gate id. A gate with no entry has not been passed yet. */
  gates?: Record<Id, GateResult>;
  /** The post-release review: when it was held (YYYY-MM-DD), what was learned, and what will change. */
  reviewedOn?: string;
  reviewLessons?: string;
  reviewActions?: string;
}

export type DeployStrategy = 'all-at-once' | 'rolling' | 'blue-green' | 'canary';

export type GateStatus = 'pending' | 'passed' | 'failed' | 'waived';
export interface GateResult {
  status: GateStatus;
  /** Where the evidence is: a report, a ticket, a scan run. */
  reference?: string;
}

/** Something every Normal change to Production must pass before it goes, such as a security scan. */
export interface Gate {
  id: Id;
  name: string;
  description: string;
}

/** A go/no-go decision taken on a batch of releases, kept as a record. */
export interface ReadinessReview {
  id: Id;
  /** Which batch it was about, in words, e.g. "For milestone: Checkout relaunch go-live". */
  label: string;
  decision: 'go' | 'no-go' | 'delay';
  decidedBy: string;
  /** ISO 8601 instant. */
  decidedAt: string;
  notes: string;
  /** The questions put to the room and how each was answered. */
  criteria: { name: string; met: boolean }[];
  /** How the releases stood when the decision was taken. */
  summary: { releases: number; ready: number; attention: number; notReady: number };
}

export type UatResult = 'pass' | 'fail' | 'blocked' | 'not-run';

/** One user journey checked in user acceptance testing for a release. */
export interface UatJourney {
  id: Id;
  releaseId: Id;
  name: string;
  tester: string;
  result: UatResult;
  /** YYYY-MM-DD. */
  testedOn?: string;
  /** Where the evidence is, for example a ServiceNow record number. */
  reference?: string;
  notes?: string;
}

/**
 * One production deployment, for the DORA metrics. Completed Production releases become these
 * automatically; `Dataset.deployments` holds history from elsewhere (an import, or the demo).
 */
export interface Deployment {
  id: Id;
  /** When it reached production. ISO 8601 instant. */
  at: string;
  /** Hours from the first commit of the change to production; null when not recorded. */
  leadTimeHours: number | null;
  /** It caused a failure in production (an incident, a rollback, or a hotfix). */
  failed: boolean;
  /** Hours until service was restored. Missing while a failure is unresolved or unrecorded. */
  restoreHours?: number;
  /** The product that was deployed, when known. Lets the metrics be split by product and team. */
  productId?: Id;
}

/** Figures typed in by the user for the time before tracking began. */
export interface DoraBaseline {
  /** Deployments per week. */
  frequency: number;
  /** Median hours from commit to production. */
  leadTimeHours: number;
  /** 0-1. */
  failureRate: number;
  /** Mean hours to restore service. */
  mttrHours: number;
}

export interface DoraSettings {
  /** Deployments before this instant are the baseline; from it on they are tracked. Null = track everything. */
  trackingStart: string | null;
  /** Entered baseline. When set it is used instead of the history before `trackingStart`. */
  baseline: DoraBaseline | null;
}

/**
 * A dated goal such as a go-live. Releases that name it (`Release.milestoneId`) must be
 * finished by `dueAt`, and so must everything they depend on.
 */
export interface Milestone {
  id: Id;
  name: string;
  /** ISO 8601 instant. */
  dueAt: string;
}

/** `releaseId` cannot start until `dependsOnReleaseId` has finished. */
export interface Dependency {
  releaseId: Id;
  dependsOnReleaseId: Id;
}

/** Asset mapping: e.g. "Checkout App" dependsOn "Orders Database". */
export interface ConfigItem {
  id: Id;
  name: string;
  dependsOnId: Id | null;
}

export type WindowKind = 'blackout' | 'maintenance' | 'freeze';

/** Empty or missing lists mean "applies to all". */
export interface WindowScope {
  environmentIds?: Id[];
  teamIds?: Id[];
}

export interface Window extends Timed {
  id: Id;
  kind: WindowKind;
  name: string;
  scope: WindowScope;
  /** Windows made together as a repeat (for example every Saturday) share this id. */
  seriesId?: Id;
}

/** Non-release reservation of an environment, e.g. a QA test cycle on staging. */
export interface EnvironmentBooking extends Timed {
  id: Id;
  environmentId: Id;
  title: string;
  owner: string;
}

/** The five fields of a simple RFC. */
export interface ChangeRequest {
  releaseId: Id;
  description: string;
  impactRisk: string;
  implementationPlan: string;
  rollbackPlan: string;
  testPlan: string;
}

export type RuleId =
  | 'time-overlap'
  | 'environment-double-booking'
  | 'guardrail'
  | 'dependency-order'
  | 'completeness'
  | 'uat-signoff'
  | 'release-gates'
  | 'post-release-review';

export type Severity = 'critical' | 'high' | 'medium' | 'low';

export type Suggestion =
  | { kind: 'reschedule'; releaseId: Id; startAt: string; endAt: string; label: string }
  | { kind: 'action'; releaseId: Id; label: string };

export interface Conflict {
  /** Stable id: the same problem keeps the same id across evaluations. */
  id: string;
  rule: RuleId;
  releaseIds: Id[];
  /** Non-release items involved (window, booking ids). */
  relatedIds: Id[];
  severity: Severity;
  message: string;
  suggestions: Suggestion[];
}

/**
 * When work happens, for counting spare time in working hours instead of round the clock.
 * Hours are whole hours of the day in the viewer's time zone; `days` uses 0 = Sunday.
 */
export interface WorkingTime {
  enabled: boolean;
  days: number[];
  startHour: number;
  endHour: number;
}

export interface Settings {
  workingTime: WorkingTime;
}

export const defaultSettings = (): Settings => ({ workingTime: { enabled: false, days: [1, 2, 3, 4, 5], startHour: 9, endHour: 17 } });

export interface Dataset {
  teams: Team[];
  products: Product[];
  environments: Environment[];
  releases: Release[];
  dependencies: Dependency[];
  configItems: ConfigItem[];
  windows: Window[];
  bookings: EnvironmentBooking[];
  changeRequests: ChangeRequest[];
  milestones: Milestone[];
  /** Deployment history that does not come from releases on the calendar. */
  deployments: Deployment[];
  dora: DoraSettings;
  settings: Settings;
  uatJourneys: UatJourney[];
  gates: Gate[];
  readinessReviews: ReadinessReview[];
}

export const emptyDataset = (): Dataset => ({
  teams: [],
  products: [],
  environments: [],
  releases: [],
  dependencies: [],
  configItems: [],
  windows: [],
  bookings: [],
  changeRequests: [],
  milestones: [],
  deployments: [],
  dora: { trackingStart: null, baseline: null },
  settings: defaultSettings(),
  uatJourneys: [],
  gates: [],
  readinessReviews: [],
});
