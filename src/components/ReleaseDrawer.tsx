import { useEffect, useMemo, useRef, useState } from 'react';
import { removeRelease } from '../data/edit';
import { FLAG_MEANING, GATE_LABEL, GATE_STATUSES, gateStatus, gateText, needsGates, needsReview, reviewDueAt, STRATEGIES, STRATEGY } from '../data/readiness';
import { needsUat, newJourney, UAT_LABEL, UAT_RESULTS, uatStatus, uatSummary } from '../data/uat';
import { fromLocalInput, toLocalInput } from '../domain/localInput';
import { formatShort, isValidTimed, toInterval } from '../domain/time';
import type { ChangeClass, ChangeRequest, Dataset, DeployStrategy, GateStatus, Id, Release, ReleaseStatus, UatJourney, UatResult } from '../domain/types';
import { missingPlans } from '../engine/completeness';
import { milestonePlans, plansByRelease, span, usableFloat } from '../engine/milestones';
import type { Store } from '../state/useStore';
import { planSummary, RULE_LABEL } from '../views/model';
import { ChangeClassBadge } from './ChangeClassBadge';
import { PlanSteps, StatusChip } from './MilestoneBits';
import { UatChip } from './UatView';
import { useOverlay } from './useOverlay';

const RFC_FIELDS: { key: keyof Omit<ChangeRequest, 'releaseId'>; label: string; hint: string }[] = [
  { key: 'description', label: 'Description', hint: 'What changes and why.' },
  { key: 'impactRisk', label: 'Impact and risk', hint: 'Who is affected, and what could go wrong.' },
  { key: 'implementationPlan', label: 'Implementation plan', hint: 'Steps to deploy.' },
  { key: 'rollbackPlan', label: 'Rollback plan', hint: 'How to back out if it fails.' },
  { key: 'testPlan', label: 'Test plan', hint: 'How you will know it worked.' },
];

const STATUSES: ReleaseStatus[] = ['planned', 'approved', 'in-progress', 'completed', 'cancelled'];

interface Props {
  store: Store;
  releaseId: Id;
  onClose: () => void;
  /** Show a milestone's path on the calendar (closes the drawer). */
  onShowMilestone: (milestoneId: Id) => void;
}

interface Form {
  release: Release;
  cr: ChangeRequest;
  /** Releases this one waits for. */
  waitsFor: Id[];
  /** Its user acceptance testing journeys. */
  uat: UatJourney[];
}

function initialForm(ds: Dataset, id: Id): Form | null {
  const release = ds.releases.find((r) => r.id === id);
  if (!release) return null;
  const cr = ds.changeRequests.find((c) => c.releaseId === id) ?? {
    releaseId: id,
    description: '',
    impactRisk: '',
    implementationPlan: '',
    rollbackPlan: '',
    testPlan: '',
  };
  return { release: { ...release }, cr: { ...cr }, waitsFor: ds.dependencies.filter((d) => d.releaseId === id).map((d) => d.dependsOnReleaseId), uat: (ds.uatJourneys ?? []).filter((j) => j.releaseId === id).map((j) => ({ ...j })) };
}

function applyForm(ds: Dataset, f: Form): Dataset {
  const hasCr = ds.changeRequests.some((c) => c.releaseId === f.release.id);
  const release = { ...f.release };
  if (!release.milestoneId) delete release.milestoneId;
  if (!release.configItemIds?.length) delete release.configItemIds;
  if (!release.uatSignedOffBy?.trim()) {
    delete release.uatSignedOffBy;
    delete release.uatSignedOffOn;
  }
  if (!release.uatSignedOffOn) delete release.uatSignedOffOn;
  if (!release.strategy) delete release.strategy;
  if (!release.featureFlag) {
    delete release.featureFlag;
    delete release.featureFlagName;
  } else if (!release.featureFlagName?.trim()) delete release.featureFlagName;
  else release.featureFlagName = release.featureFlagName.trim();
  // A temporary environment of its own only means something outside Production, where the environment is shared.
  const target = ds.environments.find((e) => e.id === release.environmentId);
  if (!release.ephemeral || !target || target.kind === 'prod' || target.ephemeral) delete release.ephemeral;
  // Gate results: only for gates that still exist, and only where something was recorded.
  const known = new Set((ds.gates ?? []).map((g) => g.id));
  const gates = Object.fromEntries(
    Object.entries(release.gates ?? {})
      .filter(([id, g]) => known.has(id) && (g.status !== 'pending' || g.reference?.trim()))
      .map(([id, g]) => [id, g.reference?.trim() ? { status: g.status, reference: g.reference.trim() } : { status: g.status }]),
  );
  if (Object.keys(gates).length) release.gates = gates;
  else delete release.gates;
  // A review belongs to a release that has run.
  if (release.status !== 'completed' || !release.reviewedOn) {
    delete release.reviewedOn;
    delete release.reviewLessons;
    delete release.reviewActions;
  } else {
    if (!release.reviewLessons?.trim()) delete release.reviewLessons;
    if (!release.reviewActions?.trim()) delete release.reviewActions;
  }
  if (!release.uatNotNeeded) delete release.uatNotNeeded;
  // A journey with no name is a row that was added and left empty.
  const uat = f.uat.filter((j) => j.name.trim()).map((j) => {
    const clean: UatJourney = { id: j.id, releaseId: j.releaseId, name: j.name.trim(), tester: j.tester.trim(), result: j.result };
    if (j.testedOn) clean.testedOn = j.testedOn;
    if (j.reference?.trim()) clean.reference = j.reference.trim();
    if (j.notes?.trim()) clean.notes = j.notes.trim();
    return clean;
  });
  // How it went only means something once the release has run.
  if (release.status !== 'completed' || !release.workStartedAt) delete release.workStartedAt;
  if (release.status !== 'completed' || !release.failed) delete release.failed;
  if (!release.failed || !release.restoredAt) delete release.restoredAt;
  return {
    ...ds,
    releases: ds.releases.map((r) => (r.id === release.id ? release : r)),
    dependencies: [
      ...ds.dependencies.filter((d) => d.releaseId !== release.id),
      ...f.waitsFor.map((dependsOnReleaseId) => ({ releaseId: release.id, dependsOnReleaseId })),
    ],
    uatJourneys: [...(ds.uatJourneys ?? []).filter((j) => j.releaseId !== release.id), ...uat],
    changeRequests: hasCr ? ds.changeRequests.map((c) => (c.releaseId === f.cr.releaseId ? f.cr : c)) : [...ds.changeRequests, f.cr],
  };
}

export function ReleaseDrawer({ store, releaseId, onClose, onShowMilestone }: Props) {
  const panel = useRef<HTMLDivElement>(null);
  useOverlay(true, onClose, panel);
  const base = store.draft?.dataset ?? store.dataset;
  const [form, setForm] = useState<Form | null>(() => initialForm(base, releaseId));
  const [previewed, setPreviewed] = useState<string | null>(null);

  // Re-read when another release is opened or the committed data changes underneath (undo).
  useEffect(() => {
    setForm(initialForm(store.draft?.dataset ?? store.dataset, releaseId));
    setPreviewed(null);
  }, [releaseId, store.dataset]); // eslint-disable-line react-hooks/exhaustive-deps

  const formKey = JSON.stringify(form);
  const valid = !!form && form.release.title.trim() !== '' && isValidTimed(form.release);
  const missing = form && form.release.changeClass !== 'standard' ? missingPlans(form.cr) : [];
  const ds = store.dataset;
  const tz = store.timeZone;
  const requiredBy = useMemo(() => ds.dependencies.filter((d) => d.dependsOnReleaseId === releaseId).map((d) => d.releaseId), [ds, releaseId]);
  // Milestones this release is needed for, with how far it can really slip for each.
  const milestoneInfo = useMemo(
    () =>
      (plansByRelease(milestonePlans(base, { timeZone: tz })).get(releaseId) ?? []).map(({ plan, step }) => {
        const usable = usableFloat(base, releaseId, step.floatMs, { timeZone: tz });
        // Shown on the same clock as the spare time itself (working hours when that is on).
        return { plan, step, usable, usableText: span(base, step.projectedEnd, usable.usableMs, { timeZone: tz }).text };
      }),
    [base, releaseId, tz],
  );
  const conflicts = (store.draftConflicts ?? store.conflicts).filter((c) => c.releaseIds.includes(releaseId));

  if (!form) return null;
  const r = form.release;
  const set = (patch: Partial<Release>) => setForm({ ...form, release: { ...r, ...patch } });
  const setCr = (patch: Partial<ChangeRequest>) => setForm({ ...form, cr: { ...form.cr, ...patch } });

  const preview = () => {
    store.setDraft({ releaseId, label: `Edit "${r.title}"`, dataset: applyForm(store.dataset, form) });
    setPreviewed(formKey);
  };
  const save = () => {
    store.applyDraft();
    onClose();
  };
  const title = (id: Id) => ds.releases.find((x) => x.id === id)?.title ?? id;
  const isProd = ds.environments.find((x) => x.id === r.environmentId)?.kind === 'prod';
  const remove = () => {
    store.setDraft(null);
    store.commit(removeRelease(store.dataset, releaseId), `Delete "${r.title}"`);
    onClose();
  };
  const envNow = ds.environments.find((x) => x.id === r.environmentId);
  const setGate = (id: Id, value: { status: GateStatus; reference: string }) => set({ gates: { ...(r.gates ?? {}), [id]: value } });
  const gateNow = gateStatus(ds, r);
  const gatesExpected = needsGates(ds, r);
  const reviewExpected = needsReview(ds, r);
  const reviewOverdue = reviewExpected && !r.reviewedOn && Date.now() > reviewDueAt(r, tz);
  const setUat = (id: Id, patch: Partial<UatJourney>) => setForm({ ...form, uat: form.uat.map((j) => (j.id === id ? { ...j, ...patch } : j)) });
  // How UAT stands with what is typed in the form right now.
  const uatNow = uatStatus({ ...ds, uatJourneys: form.uat.filter((j) => j.name.trim()) }, r);
  const uatExpected = needsUat(ds, r);
  const copyable = ds.releases.filter((x) => x.id !== releaseId && (ds.uatJourneys ?? []).some((j) => j.releaseId === x.id));
  const linkable = ds.releases
    .filter((x) => x.id !== releaseId && x.status !== 'cancelled' && !form.waitsFor.includes(x.id))
    .sort((a, b) => toInterval(a, tz).start - toInterval(b, tz).start);

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-ink/30" aria-hidden={false}>
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby="drawer-title"
        className="flex h-dvh w-full max-w-[34rem] flex-col bg-white shadow-2xl"
      >
        <div className="flex items-start gap-2 border-b border-rule p-4">
          <div className="min-w-0 flex-1">
            <h2 id="drawer-title" className="font-cond text-xl font-semibold leading-tight">
              {r.title || 'Untitled release'}
            </h2>
            <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-ink-soft">
              <ChangeClassBadge value={r.changeClass} />
              <span>{ds.products.find((p) => p.id === r.productId)?.name}</span>
            </div>
          </div>
          <button type="button" className="btn shrink-0" onClick={onClose} aria-label="Close release details">
            <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true">
              <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
          </button>
        </div>

        <form
          className="min-h-0 flex-1 space-y-5 overflow-y-auto p-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (previewed === formKey) save();
            else preview();
          }}
        >
          {conflicts.length > 0 && (
            <div className="rounded border border-alert/50 bg-alert-tint p-3" role="note">
              <h3 className="text-sm font-semibold text-alert">
                {conflicts.length} conflict{conflicts.length > 1 ? 's' : ''}
              </h3>
              <ul className="mt-1 list-disc space-y-1 pl-5 text-sm">
                {conflicts.map((c) => (
                  <li key={c.id}>
                    <strong>{RULE_LABEL[c.rule]}:</strong> {c.message}
                  </li>
                ))}
              </ul>
            </div>
          )}

          <fieldset className="grid gap-3 sm:grid-cols-2">
            <legend className="mb-2 font-cond text-lg font-semibold">Schedule</legend>
            <div className="sm:col-span-2">
              <label className="label" htmlFor="f-title">
                Title
              </label>
              <input id="f-title" className="field" value={r.title} onChange={(e) => set({ title: e.target.value })} required />
            </div>
            <div>
              <label className="label" htmlFor="f-product">
                Product
              </label>
              <select id="f-product" className="field" value={r.productId} onChange={(e) => set({ productId: e.target.value })}>
                {ds.products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label" htmlFor="f-env">
                Environment
              </label>
              <select id="f-env" className="field" value={r.environmentId} onChange={(e) => set({ environmentId: e.target.value })}>
                {ds.environments.map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.name}
                  </option>
                ))}
              </select>
            </div>
            {r.allDay ? (
              <>
                <div>
                  <label className="label" htmlFor="f-start">
                    First day
                  </label>
                  <input id="f-start" type="date" className="field" value={r.startAt.slice(0, 10)} onChange={(e) => set({ startAt: e.target.value })} />
                </div>
                <div>
                  <label className="label" htmlFor="f-end">
                    Day after last day
                  </label>
                  <input id="f-end" type="date" className="field" value={r.endAt.slice(0, 10)} onChange={(e) => set({ endAt: e.target.value })} />
                </div>
              </>
            ) : (
              <>
                <div>
                  <label className="label" htmlFor="f-start">
                    Start
                  </label>
                  <input
                    id="f-start"
                    type="datetime-local"
                    className="field"
                    value={toLocalInput(r.startAt)}
                    onChange={(e) => e.target.value && set({ startAt: fromLocalInput(e.target.value) })}
                  />
                </div>
                <div>
                  <label className="label" htmlFor="f-end">
                    End
                  </label>
                  <input
                    id="f-end"
                    type="datetime-local"
                    className="field"
                    value={toLocalInput(r.endAt)}
                    onChange={(e) => e.target.value && set({ endAt: fromLocalInput(e.target.value) })}
                  />
                </div>
              </>
            )}
            {!isValidTimed(r) && <p className="text-sm text-alert sm:col-span-2">The end must be after the start.</p>}
            <div>
              <label className="label" htmlFor="f-class">
                Change class
              </label>
              <select id="f-class" className="field" value={r.changeClass} onChange={(e) => set({ changeClass: e.target.value as ChangeClass })}>
                <option value="standard">Standard</option>
                <option value="normal">Normal</option>
                <option value="emergency">Emergency</option>
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="label" htmlFor="f-milestone">
                Milestone this must be finished for
              </label>
              <select id="f-milestone" className="field" value={r.milestoneId ?? ''} onChange={(e) => set({ milestoneId: e.target.value || undefined })}>
                <option value="">None</option>
                {ds.milestones.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name} (due {formatShort(Date.parse(m.dueAt), tz)})
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="label" htmlFor="f-strategy">
                How it is deployed
              </label>
              <select
                id="f-strategy"
                className="field"
                value={r.strategy ?? ''}
                aria-describedby="f-strategy-hint"
                onChange={(e) => set({ strategy: (e.target.value || undefined) as DeployStrategy | undefined })}
              >
                <option value="">Not recorded</option>
                {STRATEGIES.map((x) => (
                  <option key={x} value={x}>
                    {STRATEGY[x].label}
                  </option>
                ))}
              </select>
              <p id="f-strategy-hint" className="mt-0.5 text-xs text-ink-soft">
                {r.strategy ? STRATEGY[r.strategy].meaning : 'The deployment strategy decides how risky the change is and how fast it can be undone.'}
              </p>
            </div>
            <div className="sm:col-span-2">
              <label className="flex min-h-[44px] items-center gap-2 text-sm">
                <input type="checkbox" className="h-5 w-5 shrink-0" checked={!!r.featureFlag} aria-describedby="f-flag-hint" onChange={(e) => set({ featureFlag: e.target.checked || undefined })} />
                It is behind a feature flag
              </label>
              <p id="f-flag-hint" className="text-xs text-ink-soft">
                Optional. {FLAG_MEANING}
              </p>
              {r.featureFlag && (
                <div className="mt-2">
                  <label className="label" htmlFor="f-flag-name">
                    Flag name (optional)
                  </label>
                  <input id="f-flag-name" className="field" value={r.featureFlagName ?? ''} onChange={(e) => set({ featureFlagName: e.target.value })} placeholder="e.g. new-checkout" />
                </div>
              )}
            </div>
            {envNow && envNow.kind !== 'prod' && (
              <div className="sm:col-span-2">
                {envNow.ephemeral ? (
                  <p className="rounded border border-rule bg-console p-2 text-sm" role="note">
                    {envNow.name} is set up as ephemeral: this release gets a temporary copy of its own, so it cannot double-book the environment.
                  </p>
                ) : (
                  <>
                    <label className="flex min-h-[44px] items-center gap-2 text-sm">
                      <input type="checkbox" className="h-5 w-5 shrink-0" checked={!!r.ephemeral} aria-describedby="f-ephemeral-hint" onChange={(e) => set({ ephemeral: e.target.checked || undefined })} />
                      It uses its own temporary (ephemeral) environment
                    </label>
                    <p id="f-ephemeral-hint" className="text-xs text-ink-soft">
                      Tick this when the change is tested in a copy of {envNow.name} made just for it. It then does not take up the shared {envNow.name}, so
                      it is not checked for double-booking.
                    </p>
                  </>
                )}
              </div>
            )}
            <div>
              <label className="label" htmlFor="f-status">
                Status
              </label>
              <select id="f-status" className="field" value={r.status} onChange={(e) => set({ status: e.target.value as ReleaseStatus })}>
                {STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s[0]!.toUpperCase() + s.slice(1).replace('-', ' ')}
                  </option>
                ))}
              </select>
            </div>
          </fieldset>

          <fieldset className="grid gap-3 sm:grid-cols-2">
            <legend className="mb-2 font-cond text-lg font-semibold">How it went</legend>
            {r.status !== 'completed' ? (
              <p className="text-sm text-ink-soft sm:col-span-2">
                Once it has run, set Status to Completed to record how it went. Completed Production releases are what the DORA metrics count.
              </p>
            ) : (
              <>
                {!isProd && <p className="text-sm text-ink-soft sm:col-span-2">Only Production releases count toward the DORA metrics.</p>}
                <div className="sm:col-span-2">
                  <label className="label" htmlFor="f-work">
                    Work began (first commit)
                  </label>
                  <input
                    id="f-work"
                    type="datetime-local"
                    className="field"
                    value={r.workStartedAt ? toLocalInput(r.workStartedAt) : ''}
                    aria-describedby="f-work-hint"
                    onChange={(e) => set({ workStartedAt: e.target.value ? fromLocalInput(e.target.value) : undefined })}
                  />
                  <p id="f-work-hint" className="mt-0.5 text-xs text-ink-soft">
                    Lead time is measured from here to when the release finished.
                  </p>
                </div>
                <label className="flex min-h-[44px] items-center gap-2 text-sm sm:col-span-2">
                  <input type="checkbox" className="h-5 w-5" checked={!!r.failed} onChange={(e) => set({ failed: e.target.checked || undefined })} />
                  It caused a failure in production (an incident, a rollback or a hotfix)
                </label>
                {r.failed && (
                  <div className="sm:col-span-2">
                    <label className="label" htmlFor="f-restored">
                      Service restored
                    </label>
                    <input
                      id="f-restored"
                      type="datetime-local"
                      className="field"
                      value={r.restoredAt ? toLocalInput(r.restoredAt) : ''}
                      aria-describedby="f-restored-hint"
                      onChange={(e) => set({ restoredAt: e.target.value ? fromLocalInput(e.target.value) : undefined })}
                    />
                    <p id="f-restored-hint" className="mt-0.5 text-xs text-ink-soft">
                      Time to recovery is measured from when the release finished to here. Leave it blank while the failure is still open.
                    </p>
                  </div>
                )}
              </>
            )}
          </fieldset>

          {r.status === 'completed' && (
            <fieldset className="space-y-3 text-sm">
              <legend className="mb-2 font-cond text-lg font-semibold">Post-release review</legend>
              <p className="text-xs text-ink-soft">
                A short, blameless look back while it is fresh: what happened, what was learned, what will change.{' '}
                {reviewExpected
                  ? `It is due within 48 hours of the release finishing, by ${formatShort(reviewDueAt(r, tz), tz)}.`
                  : 'It is expected for Normal and Emergency changes to Production; you can still record one here.'}
              </p>
              {reviewExpected && !r.reviewedOn && (
                <p className={`rounded border p-2 ${reviewOverdue ? 'border-alert/50 bg-alert-tint' : 'border-amber/50 bg-amber-tint'}`} role="note">
                  <strong>{reviewOverdue ? 'Overdue.' : 'Not held yet.'}</strong> Fill in the date once the review has been held.
                </p>
              )}
              <div>
                <label className="label" htmlFor="f-review-on">
                  Review held on
                </label>
                <input id="f-review-on" type="date" className="field" value={r.reviewedOn ?? ''} onChange={(e) => set({ reviewedOn: e.target.value || undefined })} />
              </div>
              <div>
                <label className="label" htmlFor="f-review-lessons">
                  What we learned
                </label>
                <textarea id="f-review-lessons" rows={2} className="field py-2" value={r.reviewLessons ?? ''} onChange={(e) => set({ reviewLessons: e.target.value })} />
              </div>
              <div>
                <label className="label" htmlFor="f-review-actions">
                  What we will change
                </label>
                <textarea
                  id="f-review-actions"
                  rows={2}
                  className="field py-2"
                  value={r.reviewActions ?? ''}
                  aria-describedby="f-review-actions-hint"
                  onChange={(e) => set({ reviewActions: e.target.value })}
                />
                <p id="f-review-actions-hint" className="mt-0.5 text-xs text-ink-soft">
                  Include any improvement to the rollback plan for next time.
                </p>
              </div>
            </fieldset>
          )}

          {(ds.gates ?? []).length > 0 && (
            <fieldset className="space-y-3 text-sm">
              <legend className="mb-2 font-cond text-lg font-semibold">Release gates</legend>
              <p className="text-xs text-ink-soft">
                {gatesExpected
                  ? 'Every gate is expected to be passed or waived before a Normal change goes to Production. An open gate is a warning; it never stops the release.'
                  : 'Gates are expected only for Normal changes to Production that have not yet run. You can still record them here.'}{' '}
                <strong>{gateText(gateNow)}.</strong>
              </p>
              <ul className="space-y-2" aria-label="Release gates">
                {gateNow.items.map(({ gate, status, reference }) => (
                  <li key={gate.id} className="grid gap-2 rounded border border-rule p-2 sm:grid-cols-2">
                    <div className="sm:col-span-2">
                      <strong>{gate.name}</strong>
                      {gate.description && <span className="block text-xs text-ink-soft">{gate.description}</span>}
                    </div>
                    <div>
                      <label className="label" htmlFor={`g-status-${gate.id}`}>
                        {gate.name}: result
                      </label>
                      <select id={`g-status-${gate.id}`} className="field" value={status} onChange={(e) => setGate(gate.id, { status: e.target.value as GateStatus, reference })}>
                        {GATE_STATUSES.map((x) => (
                          <option key={x} value={x}>
                            {GATE_LABEL[x]}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="label" htmlFor={`g-ref-${gate.id}`}>
                        {gate.name}: evidence
                      </label>
                      <input id={`g-ref-${gate.id}`} className="field" value={reference} onChange={(e) => setGate(gate.id, { status, reference: e.target.value })} placeholder="Report, ticket or scan run" />
                    </div>
                  </li>
                ))}
              </ul>
            </fieldset>
          )}

          <fieldset className="space-y-3 text-sm">
            <legend className="mb-2 font-cond text-lg font-semibold">User acceptance testing (UAT)</legend>
            <p className="flex flex-wrap items-center gap-2">
              <UatChip state={uatNow.state} />
              <span>{uatSummary(uatNow, r)}</span>
            </p>
            <p className="text-xs text-ink-soft">
              {uatExpected
                ? 'UAT is expected for a Normal change to Production. Until it is signed off, this release carries a warning. The warning never stops the release.'
                : 'UAT is expected only for Normal changes to Production that have not yet run. You can still record journeys here.'}
            </p>
            <label className="flex min-h-[44px] items-center gap-2">
              <input type="checkbox" className="h-5 w-5" checked={!!r.uatNotNeeded} onChange={(e) => set({ uatNotNeeded: e.target.checked || undefined })} />
              This release does not need UAT
            </label>

            {form.uat.length > 0 && (
              <ul className="space-y-2" aria-label="UAT journeys">
                {form.uat.map((j, i) => (
                  <li key={j.id} className="grid gap-2 rounded border border-rule p-2 sm:grid-cols-2">
                    <div className="sm:col-span-2">
                      <label className="label" htmlFor={`u-name-${j.id}`}>
                        Journey {i + 1}
                      </label>
                      <input id={`u-name-${j.id}`} className="field" value={j.name} onChange={(e) => setUat(j.id, { name: e.target.value })} placeholder="What the user does, e.g. Place an order" />
                    </div>
                    <div>
                      <label className="label" htmlFor={`u-tester-${j.id}`}>
                        Tester
                      </label>
                      <input id={`u-tester-${j.id}`} className="field" value={j.tester} onChange={(e) => setUat(j.id, { tester: e.target.value })} />
                    </div>
                    <div>
                      <label className="label" htmlFor={`u-result-${j.id}`}>
                        Result
                      </label>
                      <select id={`u-result-${j.id}`} className="field" value={j.result} onChange={(e) => setUat(j.id, { result: e.target.value as UatResult })}>
                        {UAT_RESULTS.map((x) => (
                          <option key={x} value={x}>
                            {UAT_LABEL[x]}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="label" htmlFor={`u-date-${j.id}`}>
                        Tested on
                      </label>
                      <input id={`u-date-${j.id}`} type="date" className="field" value={j.testedOn ?? ''} onChange={(e) => setUat(j.id, { testedOn: e.target.value || undefined })} />
                    </div>
                    <div>
                      <label className="label" htmlFor={`u-ref-${j.id}`}>
                        Reference
                      </label>
                      <input id={`u-ref-${j.id}`} className="field" value={j.reference ?? ''} onChange={(e) => setUat(j.id, { reference: e.target.value })} placeholder="e.g. ServiceNow number" />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="label" htmlFor={`u-notes-${j.id}`}>
                        Notes
                      </label>
                      <input id={`u-notes-${j.id}`} className="field" value={j.notes ?? ''} onChange={(e) => setUat(j.id, { notes: e.target.value })} />
                    </div>
                    <div className="sm:col-span-2">
                      <button type="button" className="btn" aria-label={`Remove journey ${i + 1}${j.name ? `, ${j.name}` : ''}`} onClick={() => setForm({ ...form, uat: form.uat.filter((x) => x.id !== j.id) })}>
                        Remove journey
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
            <div className="flex flex-wrap items-end gap-2">
              <button
                type="button"
                className="btn"
                onClick={() => setForm({ ...form, uat: [...form.uat, newJourney(ds, releaseId, `journey ${form.uat.length + 1}`, form.uat.map((j) => j.id))].map((j, i, a) => (i === a.length - 1 ? { ...j, name: '' } : j)) })}
              >
                Add a journey
              </button>
              {copyable.length > 0 && (
                <div className="min-w-[14rem] flex-1">
                  <label className="label" htmlFor="u-copy">
                    Copy the journey list from
                  </label>
                  <select
                    id="u-copy"
                    className="field"
                    value=""
                    onChange={(e) => {
                      const taken = form.uat.map((j) => j.id);
                      const have = new Set(form.uat.map((j) => j.name.toLowerCase()));
                      const copied: UatJourney[] = [];
                      for (const j of (ds.uatJourneys ?? []).filter((x) => x.releaseId === e.target.value && !have.has(x.name.toLowerCase()))) {
                        const fresh = newJourney(ds, releaseId, j.name, [...taken, ...copied.map((c) => c.id)]);
                        copied.push({ ...fresh, tester: j.tester });
                      }
                      setForm({ ...form, uat: [...form.uat, ...copied] });
                    }}
                  >
                    <option value="">Choose a release…</option>
                    {copyable.map((x) => (
                      <option key={x.id} value={x.id}>
                        {x.title}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="label" htmlFor="u-signed-by">
                  Signed off by
                </label>
                <input id="u-signed-by" className="field" value={r.uatSignedOffBy ?? ''} onChange={(e) => set({ uatSignedOffBy: e.target.value })} placeholder="Name or role" />
              </div>
              <div>
                <label className="label" htmlFor="u-signed-on">
                  Signed off on
                </label>
                <input id="u-signed-on" type="date" className="field" value={r.uatSignedOffOn ?? ''} onChange={(e) => set({ uatSignedOffOn: e.target.value || undefined })} />
              </div>
            </div>
          </fieldset>

          <fieldset className="space-y-3">
            <legend className="mb-2 font-cond text-lg font-semibold">Change request</legend>
            {missing.length > 0 && (
              <p className="rounded border border-amber/50 bg-amber-tint p-2 text-sm" role="note">
                A {r.changeClass} change needs a {missing.join(' and a ')} before it can be approved.
              </p>
            )}
            {RFC_FIELDS.map((f) => {
              const isMissing = (f.key === 'rollbackPlan' && missing.includes('rollback plan')) || (f.key === 'testPlan' && missing.includes('test plan'));
              return (
                <div key={f.key}>
                  <label className="label" htmlFor={`f-${f.key}`}>
                    {f.label}
                    {isMissing && <span className="ml-1 font-semibold text-alert">(required)</span>}
                  </label>
                  <textarea
                    id={`f-${f.key}`}
                    rows={2}
                    className={`field py-2 ${isMissing ? 'border-alert' : ''}`}
                    value={form.cr[f.key]}
                    aria-describedby={`f-${f.key}-hint`}
                    aria-invalid={isMissing || undefined}
                    onChange={(e) => setCr({ [f.key]: e.target.value })}
                  />
                  <p id={`f-${f.key}-hint`} className="mt-0.5 text-xs text-ink-soft">
                    {f.hint}
                  </p>
                </div>
              );
            })}
          </fieldset>

          <fieldset className="space-y-2 text-sm">
            <legend className="mb-2 font-cond text-lg font-semibold">Dependencies</legend>
            <p className="text-xs text-ink-soft">This release cannot begin until every release it waits for has finished.</p>
            {form.waitsFor.length === 0 ? (
              <p className="text-ink-soft">Waits for: nothing.</p>
            ) : (
              <ul className="space-y-1" aria-label="Waits for">
                {form.waitsFor.map((id) => (
                  <li key={id} className="flex items-center gap-2">
                    <span className="min-w-0 flex-1">Waits for: {title(id)}</span>
                    <button
                      type="button"
                      className="btn"
                      aria-label={`Remove link to ${title(id)}`}
                      onClick={() => setForm({ ...form, waitsFor: form.waitsFor.filter((x) => x !== id) })}
                    >
                      Remove
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <div>
              <label className="label" htmlFor="f-waits">
                Add a release this one waits for
              </label>
              <select id="f-waits" className="field" value="" onChange={(e) => e.target.value && setForm({ ...form, waitsFor: [...form.waitsFor, e.target.value] })}>
                <option value="">Choose a release…</option>
                {linkable.map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.title} ({formatShort(toInterval(x, tz).start, tz)})
                  </option>
                ))}
              </select>
            </div>
            {requiredBy.length > 0 && <p>Waiting for this one: {requiredBy.map(title).join(', ')}</p>}
          </fieldset>

          <fieldset className="space-y-2 text-sm">
            <legend className="mb-2 font-cond text-lg font-semibold">Systems it touches</legend>
            {ds.configItems.length === 0 ? (
              <p className="text-ink-soft">No systems are set up. Add them under Set up, Systems, to have clashes on a shared system flagged.</p>
            ) : (
              <>
                <p className="text-xs text-ink-soft">Two releases that touch the same system at the same time are flagged.</p>
                <ul className="grid gap-x-4 sm:grid-cols-2" aria-label="Systems it touches">
                  {[...ds.configItems]
                    .sort((a, b) => a.name.localeCompare(b.name))
                    .map((c) => {
                      const on = (r.configItemIds ?? []).includes(c.id);
                      return (
                        <li key={c.id}>
                          <label className="flex min-h-[44px] items-center gap-2">
                            <input
                              type="checkbox"
                              className="h-5 w-5 shrink-0"
                              checked={on}
                              onChange={() => {
                                const next = on ? (r.configItemIds ?? []).filter((x) => x !== c.id) : [...(r.configItemIds ?? []), c.id];
                                set({ configItemIds: next.length ? next : undefined });
                              }}
                            />
                            <span className="min-w-0">{c.name}</span>
                          </label>
                        </li>
                      );
                    })}
                </ul>
              </>
            )}
          </fieldset>

          {milestoneInfo.length > 0 && (
            <section className="space-y-4 text-sm" aria-labelledby="drawer-milestones">
              <h3 id="drawer-milestones" className="font-cond text-lg font-semibold">
                Milestones and spare time
              </h3>
              {milestoneInfo.map(({ plan, step, usable, usableText }) => (
                <div key={plan.milestone.id} className="space-y-2 rounded border border-rule p-3">
                  <h4 className="flex flex-wrap items-center gap-2 font-semibold">
                    <span aria-hidden="true">◆</span>
                    {plan.milestone.name}
                    <StatusChip status={plan.status} />
                  </h4>
                  <p className="text-ink-soft">
                    Due {formatShort(plan.dueAt, tz)}. {planSummary(plan, tz, title)}
                  </p>
                  {step.floatMs < 0 ? (
                    <p>
                      <strong className="text-alert">No spare time.</strong> This release would have to finish {step.spare} earlier
                      for the milestone to be met.
                    </p>
                  ) : (
                    <>
                      <p>
                        <strong>
                          Spare time: {step.spare}
                          {plan.clock === 'working' ? ' (working hours)' : ''}.
                        </strong>{' '} This release can finish that much later before the milestone is
                        missed.{step.critical ? ' Nothing the milestone needs has less, so it is on the critical path.' : ''}
                      </p>
                      {step.floatMs > 0 &&
                        (usable.limitedBy ? (
                          <p className="rounded border border-amber/50 bg-amber-tint p-2" role="note">
                            <strong>Usable: {usableText}.</strong> Moving it later than that breaks a rule: {usable.limitedBy}
                          </p>
                        ) : (
                          <p className="text-ink-soft">All of it is usable: its latest slot breaks no window, booking or overlap rule.</p>
                        ))}
                    </>
                  )}
                  <PlanSteps plan={plan} timeZone={tz} title={title} currentId={releaseId} />
                  <button type="button" className="btn" onClick={() => onShowMilestone(plan.milestone.id)}>
                    Show path on calendar
                  </button>
                </div>
              ))}
            </section>
          )}

          <div className="sticky bottom-0 -mx-4 border-t border-rule bg-white px-4 py-3">
            {previewed === formKey && store.draftDiff && (
              <p className="mb-2 text-sm" aria-live="polite">
                This change adds <strong className="text-alert">{store.draftDiff.added.length}</strong> and resolves{' '}
                <strong className="text-go">{store.draftDiff.resolved.length}</strong> conflict
                {store.draftDiff.resolved.length === 1 ? '' : 's'}. Review it, then save.
              </p>
            )}
            <div className="flex flex-wrap gap-2">
              <button type="button" className="btn" onClick={preview} disabled={!valid}>
                Preview impact
              </button>
              <button type="submit" className="btn btn-primary" disabled={!valid || previewed !== formKey}>
                Save changes
              </button>
              <button type="button" className="btn" onClick={onClose}>
                Close
              </button>
              <button type="button" className="btn btn-danger ml-auto" onClick={remove}>
                Delete release
              </button>
            </div>
            {previewed !== formKey && <p className="mt-1 text-xs text-ink-soft">Preview the impact to enable saving.</p>}
          </div>
        </form>
      </div>
    </div>
  );
}
