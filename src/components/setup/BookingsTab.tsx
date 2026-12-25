import { useState } from 'react';
import { ensureEnvironments, slug, uniqueId } from '../../data/edit';
import { fromLocalInput, toLocalInput } from '../../domain/localInput';
import { formatRange, toInterval } from '../../domain/time';
import type { EnvironmentBooking, Id } from '../../domain/types';
import type { Part } from './TeamsTab';

interface Form {
  envId: Id;
  title: string;
  owner: string;
  from: string;
  to: string;
}

/** Environment bookings that are not releases, such as test cycles: add, change, remove. */
export function BookingsTab({ ds, timeZone, onCommit }: Part & { timeZone: string }) {
  const full = ensureEnvironments(ds);
  const staging = full.environments.find((e) => e.kind === 'staging-uat')!.id;
  const blank: Form = { envId: staging, title: '', owner: '', from: '', to: '' };
  const [f, setF] = useState<Form>(blank);
  const [editingId, setEditingId] = useState<Id | null>(null);
  const set = (patch: Partial<Form>) => setF({ ...f, ...patch });
  const editing = editingId ? (ds.bookings.find((b) => b.id === editingId) ?? null) : null;
  const timesOk = !!f.from && !!f.to && Date.parse(fromLocalInput(f.to)) > Date.parse(fromLocalInput(f.from));
  const valid = f.title.trim() !== '' && f.owner.trim() !== '' && timesOk;
  const when = (b: EnvironmentBooking) => formatRange(toInterval(b, timeZone), timeZone);
  const sorted = [...ds.bookings].sort((a, b) => toInterval(a, timeZone).start - toInterval(b, timeZone).start);

  const submit = () => {
    if (!valid) return;
    const fields = { environmentId: f.envId, title: f.title.trim(), owner: f.owner.trim(), startAt: fromLocalInput(f.from), endAt: fromLocalInput(f.to) };
    if (editing) {
      onCommit({ ...full, bookings: ds.bookings.map((b) => (b.id === editing.id ? { ...b, ...fields } : b)) }, `Change booking "${fields.title}"`);
    } else {
      const b: EnvironmentBooking = { id: uniqueId(`bk-${slug(fields.title)}`, ds.bookings.map((x) => x.id)), ...fields };
      onCommit({ ...full, bookings: [...full.bookings, b] }, `Add booking "${b.title}"`);
    }
    setF({ ...blank, envId: f.envId, owner: f.owner });
    setEditingId(null);
  };

  return (
    <div className="space-y-4 text-sm">
      <p className="text-ink-soft">
        A booking reserves an environment for something that is not a release, such as a test cycle. A release scheduled over it is flagged.
      </p>
      {sorted.length === 0 ? (
        <p className="rounded border border-dashed border-rule p-3 text-ink-soft">No bookings yet.</p>
      ) : (
        <ul className="max-h-72 space-y-1 overflow-y-auto" aria-label="Bookings">
          {sorted.map((b) => (
            <li key={b.id} className={`flex flex-wrap items-center gap-2 rounded border p-2 ${b.id === editingId ? 'border-approach bg-approach-tint/50' : 'border-rule'}`}>
              <span className="min-w-0 flex-1">
                <strong>{b.title}</strong> ({b.owner})
                <span className="block text-ink-soft">
                  {full.environments.find((e) => e.id === b.environmentId)?.name ?? b.environmentId} · {when(b)}
                </span>
              </span>
              <button
                type="button"
                className="btn"
                disabled={!!b.allDay}
                title={b.allDay ? 'Whole-day bookings are changed by importing' : undefined}
                aria-label={`Change ${b.title}, ${when(b)}`}
                onClick={() => {
                  setEditingId(b.id);
                  setF({ envId: b.environmentId, title: b.title, owner: b.owner, from: toLocalInput(b.startAt), to: toLocalInput(b.endAt) });
                }}
              >
                Change
              </button>
              <button
                type="button"
                className="btn"
                aria-label={`Remove ${b.title}, ${when(b)}`}
                onClick={() => {
                  if (b.id === editingId) setEditingId(null);
                  onCommit({ ...ds, bookings: ds.bookings.filter((x) => x.id !== b.id) }, `Remove booking "${b.title}"`);
                }}
              >
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}

      <form
        className="grid gap-3 rounded border border-rule bg-console p-3 sm:grid-cols-2"
        aria-label={editing ? 'Change a booking' : 'Add a booking'}
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <h3 className="font-cond text-lg font-semibold sm:col-span-2">{editing ? `Change “${editing.title}”` : 'Add a booking'}</h3>
        <div>
          <label className="label" htmlFor="b-title">
            What for
          </label>
          <input id="b-title" className="field" value={f.title} onChange={(e) => set({ title: e.target.value })} placeholder="e.g. Regression test cycle" />
        </div>
        <div>
          <label className="label" htmlFor="b-owner">
            Booked by
          </label>
          <input id="b-owner" className="field" value={f.owner} onChange={(e) => set({ owner: e.target.value })} placeholder="e.g. QA" />
        </div>
        <div className="sm:col-span-2">
          <label className="label" htmlFor="b-env">
            Environment
          </label>
          <select id="b-env" className="field" value={f.envId} onChange={(e) => set({ envId: e.target.value })}>
            {full.environments.map((x) => (
              <option key={x.id} value={x.id}>
                {x.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="b-from">
            From
          </label>
          <input id="b-from" type="datetime-local" className="field" value={f.from} onChange={(e) => set({ from: e.target.value })} />
        </div>
        <div>
          <label className="label" htmlFor="b-to">
            Until
          </label>
          <input id="b-to" type="datetime-local" className="field" value={f.to} onChange={(e) => set({ to: e.target.value })} />
        </div>
        {f.from && f.to && !timesOk && <p className="text-alert sm:col-span-2">It must end after it begins.</p>}
        <div className="flex flex-wrap gap-2 sm:col-span-2">
          <button type="submit" className="btn btn-primary" disabled={!valid}>
            {editing ? 'Save changes' : 'Add booking'}
          </button>
          {editing && (
            <button
              type="button"
              className="btn"
              onClick={() => {
                setEditingId(null);
                setF(blank);
              }}
            >
              Cancel
            </button>
          )}
        </div>
      </form>
    </div>
  );
}
