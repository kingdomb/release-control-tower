import { useMemo, useState } from 'react';
import { fromLocalInput, toLocalInput } from '../domain/localInput';
import { formatShort, toInterval } from '../domain/time';
import type { Dataset, Id, Milestone } from '../domain/types';
import { milestonePlans, type MilestonePlan } from '../engine/milestones';
import { planSummary } from '../views/model';
import { PlanSteps, StatusChip } from './MilestoneBits';
import { Modal } from './Modal';

interface Props {
  ds: Dataset;
  timeZone: string;
  /** The milestone whose path is shown on the calendar, if any. */
  activeId: Id | null;
  onCommit: (dataset: Dataset, label: string) => void;
  onShow: (milestoneId: Id | null) => void;
  onOpenRelease: (id: Id) => void;
  onClose: () => void;
}

const slug = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'milestone';

/** Create, edit and review milestones: dated goals that a set of releases must be finished for. */
export function MilestonesDialog({ ds, timeZone, activeId, onCommit, onShow, onOpenRelease, onClose }: Props) {
  const plans = useMemo(() => milestonePlans(ds, { timeZone }), [ds, timeZone]);
  const title = (id: Id) => ds.releases.find((r) => r.id === id)?.title ?? id;
  const [name, setName] = useState('');
  const [due, setDue] = useState('');

  const add = () => {
    const taken = new Set(ds.milestones.map((m) => m.id));
    let id = `ms-${slug(name)}`;
    for (let i = 2; taken.has(id); i++) id = `ms-${slug(name)}-${i}`;
    onCommit({ ...ds, milestones: [...ds.milestones, { id, name: name.trim(), dueAt: fromLocalInput(due) }] }, `Add milestone "${name.trim()}"`);
    setName('');
    setDue('');
  };

  return (
    <Modal
      title="Milestones"
      onClose={onClose}
      wide
      footer={
        <button type="button" className="btn" onClick={onClose}>
          Done
        </button>
      }
    >
      <p className="text-sm text-ink-soft">
        A milestone is a dated goal, such as a go-live. Assign the releases that must be finished for it. The app adds everything those releases wait
        for, works out how much spare time each one has, and marks the <strong className="text-ink">critical path</strong>: the releases with the
        least spare time, where a delay moves the finish.
      </p>

      {plans.length === 0 && <p className="mt-4 rounded border border-dashed border-rule p-4 text-sm text-ink-soft">No milestones yet. Add one below.</p>}

      <ul className="mt-4 space-y-4">
        {plans.map((plan) => (
          <li key={plan.milestone.id}>
            <MilestoneCard
              ds={ds}
              plan={plan}
              timeZone={timeZone}
              active={activeId === plan.milestone.id}
              title={title}
              onCommit={onCommit}
              onShow={onShow}
              onOpenRelease={onOpenRelease}
            />
          </li>
        ))}
      </ul>

      <form
        className="mt-5 rounded border border-rule bg-console p-3"
        onSubmit={(e) => {
          e.preventDefault();
          if (name.trim() && due) add();
        }}
      >
        <h3 className="font-cond text-lg font-semibold">Add a milestone</h3>
        <div className="mt-2 grid gap-3 sm:grid-cols-[1fr_14rem_auto] sm:items-end">
          <div>
            <label className="label" htmlFor="ms-new-name">
              Name
            </label>
            <input id="ms-new-name" className="field" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Autumn sale go-live" />
          </div>
          <div>
            <label className="label" htmlFor="ms-new-due">
              Due
            </label>
            <input id="ms-new-due" type="datetime-local" className="field" value={due} onChange={(e) => setDue(e.target.value)} />
          </div>
          <button type="submit" className="btn btn-primary" disabled={!name.trim() || !due}>
            Add milestone
          </button>
        </div>
      </form>
    </Modal>
  );
}

interface CardProps {
  ds: Dataset;
  plan: MilestonePlan;
  timeZone: string;
  active: boolean;
  title: (id: Id) => string;
  onCommit: (dataset: Dataset, label: string) => void;
  onShow: (milestoneId: Id | null) => void;
  onOpenRelease: (id: Id) => void;
}

function MilestoneCard({ ds, plan, timeZone, active, title, onCommit, onShow, onOpenRelease }: CardProps) {
  const m = plan.milestone;
  const [edit, setEdit] = useState<Milestone | null>(null);
  const uid = `ms-${m.id}`;

  const assign = (releaseId: Id, milestoneId: Id | undefined, label: string) =>
    onCommit(
      {
        ...ds,
        releases: ds.releases.map((r) => {
          if (r.id !== releaseId) return r;
          const { milestoneId: _old, ...rest } = r;
          void _old;
          return milestoneId ? { ...rest, milestoneId } : rest;
        }),
      },
      label,
    );
  const remove = () =>
    onCommit(
      {
        ...ds,
        milestones: ds.milestones.filter((x) => x.id !== m.id),
        releases: ds.releases.map((r) => {
          if (r.milestoneId !== m.id) return r;
          const { milestoneId: _old, ...rest } = r;
          void _old;
          return rest;
        }),
      },
      `Delete milestone "${m.name}"`,
    );
  const save = () => {
    if (!edit) return;
    onCommit({ ...ds, milestones: ds.milestones.map((x) => (x.id === m.id ? { ...edit, name: edit.name.trim() } : x)) }, `Edit milestone "${edit.name.trim()}"`);
    setEdit(null);
  };

  const candidates = ds.releases
    .filter((r) => r.status !== 'cancelled' && r.milestoneId !== m.id)
    .sort((a, b) => toInterval(a, timeZone).start - toInterval(b, timeZone).start);

  return (
    <section aria-labelledby={`${uid}-name`} className="rounded border border-rule p-3">
      {edit ? (
        <div className="grid gap-3 sm:grid-cols-[1fr_14rem] sm:items-end">
          <div>
            <label className="label" htmlFor={`${uid}-edit-name`}>
              Name
            </label>
            <input id={`${uid}-edit-name`} className="field" value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} />
          </div>
          <div>
            <label className="label" htmlFor={`${uid}-edit-due`}>
              Due
            </label>
            <input
              id={`${uid}-edit-due`}
              type="datetime-local"
              className="field"
              value={toLocalInput(edit.dueAt)}
              onChange={(e) => e.target.value && setEdit({ ...edit, dueAt: fromLocalInput(e.target.value) })}
            />
          </div>
          <div className="flex gap-2 sm:col-span-2">
            <button type="button" className="btn btn-primary" onClick={save} disabled={!edit.name.trim()}>
              Save
            </button>
            <button type="button" className="btn" onClick={() => setEdit(null)}>
              Cancel
            </button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap items-start gap-2">
          <div className="min-w-0 flex-1">
            <h3 id={`${uid}-name`} className="flex flex-wrap items-center gap-2 font-cond text-lg font-semibold leading-tight">
              <span aria-hidden="true">◆</span>
              {m.name}
              <StatusChip status={plan.status} />
            </h3>
            <p className="text-sm text-ink-soft">Due {formatShort(plan.dueAt, timeZone)}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn" aria-pressed={active} disabled={!plan.steps.length} onClick={() => onShow(active ? null : m.id)}>
              Show on calendar
            </button>
            <button type="button" className="btn" onClick={() => setEdit(m)} aria-label={`Edit ${m.name}`}>
              Edit
            </button>
            <button type="button" className="btn btn-danger" onClick={remove} aria-label={`Delete ${m.name}`}>
              Delete
            </button>
          </div>
        </div>
      )}

      <p className={`mt-2 text-sm ${plan.status === 'late' || plan.status === 'cycle' ? 'font-medium text-alert' : ''}`}>{planSummary(plan, timeZone, title)}</p>

      {plan.steps.length > 0 && (
        <div className="mt-2">
          <PlanSteps
            plan={plan}
            timeZone={timeZone}
            title={title}
            onOpenRelease={onOpenRelease}
            onUnassign={(id) => assign(id, undefined, `Unassign "${title(id)}" from "${m.name}"`)}
          />
        </div>
      )}

      <div className="mt-3">
        <label className="label" htmlFor={`${uid}-assign`}>
          Assign a release that must be finished for this milestone
        </label>
        <select
          id={`${uid}-assign`}
          className="field"
          value=""
          onChange={(e) => e.target.value && assign(e.target.value, m.id, `Assign "${title(e.target.value)}" to "${m.name}"`)}
        >
          <option value="">Choose a release…</option>
          {candidates.map((r) => (
            <option key={r.id} value={r.id}>
              {r.title} ({formatShort(toInterval(r, timeZone).start, timeZone)})
            </option>
          ))}
        </select>
      </div>
    </section>
  );
}
