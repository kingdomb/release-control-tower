import { useEffect, useMemo, useRef, useState } from 'react';
import { removeRelease } from '../data/edit';
import { fromLocalInput, toLocalInput } from '../domain/localInput';
import { formatShort, isValidTimed, toInterval } from '../domain/time';
import type { ChangeClass, ChangeRequest, Dataset, Id, Release, ReleaseStatus } from '../domain/types';
import { missingPlans } from '../engine/completeness';
import { milestonePlans, plansByRelease, span, usableFloat } from '../engine/milestones';
import type { Store } from '../state/useStore';
import { planSummary, RULE_LABEL } from '../views/model';
import { ChangeClassBadge } from './ChangeClassBadge';
import { PlanSteps, StatusChip } from './MilestoneBits';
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
  return { release: { ...release }, cr: { ...cr }, waitsFor: ds.dependencies.filter((d) => d.releaseId === id).map((d) => d.dependsOnReleaseId) };
}

function applyForm(ds: Dataset, f: Form): Dataset {
  const hasCr = ds.changeRequests.some((c) => c.releaseId === f.release.id);
  const release = { ...f.release };
  if (!release.milestoneId) delete release.milestoneId;
  if (!release.configItemIds?.length) delete release.configItemIds;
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
