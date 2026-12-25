import { useState } from 'react';
import { slug, uniqueId } from '../../data/edit';
import { dependents } from '../../data/systems';
import type { ConfigItem, Dataset, Id } from '../../domain/types';
import type { Part } from './TeamsTab';

const inUse = (ds: Dataset, id: Id) => ds.releases.some((r) => r.configItemIds?.includes(id)) || ds.configItems.some((c) => c.dependsOnId === id);

interface Form {
  name: string;
  dependsOnId: string;
}
const blank: Form = { name: '', dependsOnId: '' };

/**
 * The systems releases touch (databases, services, clusters) and which depends on which.
 * Two releases touching the same system at once are flagged, and a release to one system
 * shows up in the ripple effect of the systems that depend on it.
 */
export function SystemsTab({ ds, onCommit }: Part) {
  const [f, setF] = useState<Form>(blank);
  const [editingId, setEditingId] = useState<Id | null>(null);
  const editing = editingId ? (ds.configItems.find((c) => c.id === editingId) ?? null) : null;
  const name = (id: Id | null) => (id ? (ds.configItems.find((c) => c.id === id)?.name ?? id) : null);
  const clash = ds.configItems.some((c) => c.id !== editingId && c.name.toLowerCase() === f.name.trim().toLowerCase());
  const valid = f.name.trim() !== '' && !clash;
  // A system cannot depend on itself or on anything that depends on it.
  const blocked = editing ? dependents(ds, editing.id).add(editing.id) : new Set<Id>();
  const sorted = [...ds.configItems].sort((a, b) => a.name.localeCompare(b.name));
  const uses = (id: Id) => ds.releases.filter((r) => r.configItemIds?.includes(id)).length;

  const submit = () => {
    if (!valid) return;
    const fields = { name: f.name.trim(), dependsOnId: f.dependsOnId || null };
    if (editing) {
      onCommit({ ...ds, configItems: ds.configItems.map((c) => (c.id === editing.id ? { ...c, ...fields } : c)) }, `Change system "${fields.name}"`);
    } else {
      const item: ConfigItem = { id: uniqueId(`ci-${slug(fields.name)}`, ds.configItems.map((c) => c.id)), ...fields };
      onCommit({ ...ds, configItems: [...ds.configItems, item] }, `Add system "${item.name}"`);
    }
    setF(blank);
    setEditingId(null);
  };

  return (
    <div className="space-y-4 text-sm">
      <p className="text-ink-soft">
        Systems are the things releases change: a database, a service, a cluster. Say which systems a release touches in its details. Two releases
        touching the same system at the same time are flagged, and when one system depends on another, a release to the second shows up in the
        ripple effect of the first.
      </p>
      {sorted.length === 0 ? (
        <p className="rounded border border-dashed border-rule p-3 text-ink-soft">No systems yet.</p>
      ) : (
        <ul className="max-h-72 space-y-1 overflow-y-auto" aria-label="Systems">
          {sorted.map((c) => (
            <li key={c.id} className={`flex flex-wrap items-center gap-2 rounded border p-2 ${c.id === editingId ? 'border-approach bg-approach-tint/50' : 'border-rule'}`}>
              <span className="min-w-0 flex-1">
                <strong>{c.name}</strong>
                <span className="block text-ink-soft">
                  {c.dependsOnId ? `Depends on ${name(c.dependsOnId)}` : 'Depends on nothing'} · touched by {uses(c.id)} release{uses(c.id) === 1 ? '' : 's'}
                </span>
              </span>
              <button
                type="button"
                className="btn"
                aria-label={`Change system ${c.name}`}
                onClick={() => {
                  setEditingId(c.id);
                  setF({ name: c.name, dependsOnId: c.dependsOnId ?? '' });
                }}
              >
                Change
              </button>
              <button
                type="button"
                className="btn"
                disabled={inUse(ds, c.id)}
                title={inUse(ds, c.id) ? 'A release touches it, or another system depends on it' : undefined}
                aria-label={`Remove system ${c.name}`}
                onClick={() => {
                  if (c.id === editingId) setEditingId(null);
                  onCommit({ ...ds, configItems: ds.configItems.filter((x) => x.id !== c.id) }, `Remove system "${c.name}"`);
                }}
              >
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}

      <form
        className="grid gap-3 rounded border border-rule bg-console p-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end"
        aria-label={editing ? 'Change a system' : 'Add a system'}
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <div>
          <label className="label" htmlFor="ci-name">
            {editing ? 'System name' : 'New system'}
          </label>
          <input id="ci-name" className="field" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="e.g. Orders Database" />
        </div>
        <div>
          <label className="label" htmlFor="ci-parent">
            Depends on
          </label>
          <select id="ci-parent" className="field" value={f.dependsOnId} onChange={(e) => setF({ ...f, dependsOnId: e.target.value })}>
            <option value="">Nothing</option>
            {sorted
              .filter((c) => !blocked.has(c.id))
              .map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
          </select>
        </div>
        <div className="flex gap-2">
          <button type="submit" className="btn btn-primary" disabled={!valid}>
            {editing ? 'Save' : 'Add system'}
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
        {clash && <p className="text-alert sm:col-span-3">Another system already has that name.</p>}
      </form>
    </div>
  );
}
