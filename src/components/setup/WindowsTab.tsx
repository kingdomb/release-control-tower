import { useState } from 'react';
import { ensureEnvironments } from '../../data/edit';
import { editSeries, MAX_REPEAT_WEEKS, weeklySeries } from '../../data/windows';
import { fromLocalInput, toLocalInput } from '../../domain/localInput';
import { formatRange, toInterval } from '../../domain/time';
import type { Id, Window, WindowKind } from '../../domain/types';
import { WINDOW_LABEL } from '../../views/model';
import type { Part } from './TeamsTab';

const HELP: Record<WindowKind, string> = {
  blackout: 'No release may run.',
  freeze: 'No release may run (a code freeze).',
  maintenance: 'The only time a Normal change to Production is allowed.',
};

interface Form {
  kind: WindowKind;
  name: string;
  from: string;
  to: string;
  envId: string;
  teamId: string;
  repeat: boolean;
  weeks: string;
  /** When editing a window that is part of a series: change all of them. */
  wholeSeries: boolean;
}
const blank: Form = { kind: 'maintenance', name: '', from: '', to: '', envId: '', teamId: '', repeat: false, weeks: '12', wholeSeries: true };

/** Guardrail windows: add one or a weekly series, change them, remove them. */
export function WindowsTab({ ds, timeZone, onCommit }: Part & { timeZone: string }) {
  const [f, setF] = useState<Form>(blank);
  const [editingId, setEditingId] = useState<Id | null>(null);
  const set = (patch: Partial<Form>) => setF({ ...f, ...patch });
  // Scope lists offer all three environments even on an empty schedule.
  const full = ensureEnvironments(ds);
  const editing = editingId ? (ds.windows.find((w) => w.id === editingId) ?? null) : null;
  const seriesSize = (w: Window) => (w.seriesId ? ds.windows.filter((x) => x.seriesId === w.seriesId).length : 1);

  const weeks = Number(f.weeks);
  const weeksOk = !f.repeat || (Number.isInteger(weeks) && weeks >= 2 && weeks <= MAX_REPEAT_WEEKS);
  const timesOk = !!f.from && !!f.to && Date.parse(fromLocalInput(f.to)) > Date.parse(fromLocalInput(f.from));
  const valid = f.name.trim() !== '' && timesOk && weeksOk;

  const scopeText = (w: Window) => {
    const envs = (w.scope.environmentIds ?? []).map((id) => full.environments.find((e) => e.id === id)?.name ?? id);
    const teams = (w.scope.teamIds ?? []).map((id) => ds.teams.find((t) => t.id === id)?.name ?? id);
    return [...envs, ...teams].join(', ') || 'everything';
  };
  const when = (w: Window) => formatRange(toInterval(w, timeZone), timeZone);
  const sorted = [...ds.windows].sort((a, b) => toInterval(a, timeZone).start - toInterval(b, timeZone).start);

  const fromForm = (): Omit<Window, 'id' | 'seriesId'> => ({
    kind: f.kind,
    name: f.name.trim(),
    scope: { ...(f.envId ? { environmentIds: [f.envId] } : {}), ...(f.teamId ? { teamIds: [f.teamId] } : {}) },
    startAt: fromLocalInput(f.from),
    endAt: fromLocalInput(f.to),
  });

  const submit = () => {
    if (!valid) return;
    if (editing) {
      const after: Window = { ...editing, ...fromForm() };
      // An all-day window keeps its dates as they were; only timed windows are edited here.
      const windows = f.wholeSeries && editing.seriesId ? editSeries(ds.windows, editing, after) : ds.windows.map((w) => (w.id === editing.id ? after : w));
      onCommit({ ...full, windows }, f.wholeSeries && editing.seriesId ? `Change all ${seriesSize(editing)} "${after.name}" windows` : `Change window "${after.name}"`);
    } else {
      const made = weeklySeries(fromForm(), f.repeat ? weeks : 1, ds.windows.map((w) => w.id));
      const label = `${WINDOW_LABEL[f.kind].toLowerCase()} "${made[0]!.name}"`;
      onCommit({ ...full, windows: [...full.windows, ...made] }, made.length > 1 ? `Add ${made.length} weekly windows: ${label}` : `Add ${label}`);
    }
    setF(blank);
    setEditingId(null);
  };

  const startEdit = (w: Window) => {
    setEditingId(w.id);
    setF({
      ...blank,
      kind: w.kind,
      name: w.name,
      from: toLocalInput(w.startAt),
      to: toLocalInput(w.endAt),
      envId: w.scope.environmentIds?.[0] ?? '',
      teamId: w.scope.teamIds?.[0] ?? '',
    });
  };

  return (
    <div className="space-y-4 text-sm">
      <p className="text-ink-soft">
        Windows are the guardrails. A <strong className="text-ink">blackout</strong> or <strong className="text-ink">freeze</strong> is a time when no
        release may run. A <strong className="text-ink">maintenance window</strong> is the only time a Normal change to Production is allowed.
      </p>
      {sorted.length === 0 ? (
        <p className="rounded border border-dashed border-rule p-3 text-ink-soft">
          No windows yet. As soon as there is one maintenance window, every Normal change to Production has to fall inside a maintenance window, or it is flagged.
        </p>
      ) : (
        <ul className="max-h-72 space-y-1 overflow-y-auto" aria-label="Windows">
          {sorted.map((w) => (
            <li key={w.id} className={`flex flex-wrap items-center gap-2 rounded border p-2 ${w.id === editingId ? 'border-approach bg-approach-tint/50' : 'border-rule'}`}>
              <span className="min-w-0 flex-1">
                <strong>{WINDOW_LABEL[w.kind]}:</strong> {w.name}
                <span className="block text-ink-soft">
                  {when(w)} · applies to {scopeText(w)}
                  {w.seriesId ? ` · one of ${seriesSize(w)} weekly` : ''}
                </span>
              </span>
              <button type="button" className="btn" disabled={!!w.allDay} title={w.allDay ? 'Whole-day windows are changed by importing' : undefined} aria-label={`Change ${w.name}, ${when(w)}`} onClick={() => startEdit(w)}>
                Change
              </button>
              <button
                type="button"
                className="btn"
                aria-label={`Remove ${w.name}, ${when(w)}`}
                onClick={() => {
                  if (w.id === editingId) setEditingId(null);
                  onCommit({ ...ds, windows: ds.windows.filter((x) => x.id !== w.id) }, `Remove window "${w.name}"`);
                }}
              >
                Remove
              </button>
              {w.seriesId && (
                <button
                  type="button"
                  className="btn btn-danger"
                  aria-label={`Remove all ${seriesSize(w)} ${w.name} windows`}
                  onClick={() => {
                    setEditingId(null);
                    onCommit({ ...ds, windows: ds.windows.filter((x) => x.seriesId !== w.seriesId) }, `Remove all ${seriesSize(w)} "${w.name}" windows`);
                  }}
                >
                  Remove all {seriesSize(w)}
                </button>
              )}
            </li>
          ))}
        </ul>
      )}

      <form
        className="grid gap-3 rounded border border-rule bg-console p-3 sm:grid-cols-2"
        aria-label={editing ? 'Change a window' : 'Add a window'}
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <h3 className="font-cond text-lg font-semibold sm:col-span-2">{editing ? `Change “${editing.name}”` : 'Add a window'}</h3>
        <div>
          <label className="label" htmlFor="w-kind">
            Kind
          </label>
          <select id="w-kind" className="field" value={f.kind} onChange={(e) => set({ kind: e.target.value as WindowKind })} aria-describedby="w-kind-help">
            <option value="maintenance">Maintenance window</option>
            <option value="blackout">Blackout</option>
            <option value="freeze">Freeze</option>
          </select>
          <p id="w-kind-help" className="mt-0.5 text-xs text-ink-soft">
            {HELP[f.kind]}
          </p>
        </div>
        <div>
          <label className="label" htmlFor="w-name">
            Name
          </label>
          <input id="w-name" className="field" value={f.name} onChange={(e) => set({ name: e.target.value })} placeholder="e.g. Saturday maintenance" />
        </div>
        <div>
          <label className="label" htmlFor="w-from">
            From
          </label>
          <input id="w-from" type="datetime-local" className="field" value={f.from} onChange={(e) => set({ from: e.target.value })} />
        </div>
        <div>
          <label className="label" htmlFor="w-to">
            Until
          </label>
          <input id="w-to" type="datetime-local" className="field" value={f.to} onChange={(e) => set({ to: e.target.value })} />
        </div>
        {f.from && f.to && !timesOk && <p className="text-alert sm:col-span-2">It must end after it begins.</p>}
        <div>
          <label className="label" htmlFor="w-env">
            Applies to environment
          </label>
          <select id="w-env" className="field" value={f.envId} onChange={(e) => set({ envId: e.target.value })}>
            <option value="">All environments</option>
            {full.environments.map((x) => (
              <option key={x.id} value={x.id}>
                {x.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="w-team">
            Applies to team
          </label>
          <select id="w-team" className="field" value={f.teamId} onChange={(e) => set({ teamId: e.target.value })}>
            <option value="">All teams</option>
            {ds.teams.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        </div>

        {editing ? (
          editing.seriesId && (
            <label className="flex min-h-[44px] items-center gap-2 sm:col-span-2">
              <input type="checkbox" className="h-5 w-5" checked={f.wholeSeries} onChange={(e) => set({ wholeSeries: e.target.checked })} />
              Change all {seriesSize(editing)} windows in this weekly series the same way
            </label>
          )
        ) : (
          <div className="grid gap-3 sm:col-span-2 sm:grid-cols-2">
            <label className="flex min-h-[44px] items-center gap-2">
              <input type="checkbox" className="h-5 w-5" checked={f.repeat} onChange={(e) => set({ repeat: e.target.checked })} />
              Repeat every week
            </label>
            {f.repeat && (
              <div>
                <label className="label" htmlFor="w-weeks">
                  For how many weeks (2 to {MAX_REPEAT_WEEKS})
                </label>
                <input id="w-weeks" inputMode="numeric" className="field" value={f.weeks} onChange={(e) => set({ weeks: e.target.value })} aria-invalid={!weeksOk || undefined} />
              </div>
            )}
            {f.repeat && !weeksOk && <p className="text-alert sm:col-span-2">Enter a whole number of weeks from 2 to {MAX_REPEAT_WEEKS}.</p>}
          </div>
        )}

        <div className="flex flex-wrap gap-2 sm:col-span-2">
          <button type="submit" className="btn btn-primary" disabled={!valid}>
            {editing ? 'Save changes' : f.repeat && weeksOk ? `Add ${weeks} windows` : 'Add window'}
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
        {!editing && (
          <p className="text-xs text-ink-soft sm:col-span-2">
            A repeat makes one window per week at the same time of day. They can be changed or removed together later. When the last one is near, add
            more.
          </p>
        )}
      </form>
    </div>
  );
}
