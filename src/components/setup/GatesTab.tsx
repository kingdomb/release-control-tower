import { useState } from 'react';
import { slug, uniqueId } from '../../data/edit';
import { COMMON_GATES } from '../../data/readiness';
import type { Gate, Id } from '../../domain/types';
import type { Part } from './TeamsTab';

/**
 * Release gates: the things every Normal change to Production must pass before it goes,
 * such as an accessibility check, a privacy review or a security scan.
 */
export function GatesTab({ ds, onCommit }: Part) {
  const gates = ds.gates ?? [];
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [editingId, setEditingId] = useState<Id | null>(null);
  const editing = editingId ? (gates.find((g) => g.id === editingId) ?? null) : null;
  const clash = gates.some((g) => g.id !== editingId && g.name.toLowerCase() === name.trim().toLowerCase());
  const valid = name.trim() !== '' && !clash;
  const missingCommon = COMMON_GATES.filter((c) => !gates.some((g) => g.name.toLowerCase() === c.name.toLowerCase()));
  const used = (id: Id) => ds.releases.filter((r) => r.gates?.[id]).length;

  const make = (fields: Omit<Gate, 'id'>, taken: Id[]): Gate => ({ id: uniqueId(`gate-${slug(fields.name)}`, taken), ...fields });
  const submit = () => {
    if (!valid) return;
    const fields = { name: name.trim(), description: description.trim() };
    if (editing) onCommit({ ...ds, gates: gates.map((g) => (g.id === editing.id ? { ...g, ...fields } : g)) }, `Change gate "${fields.name}"`);
    else onCommit({ ...ds, gates: [...gates, make(fields, gates.map((g) => g.id))] }, `Add gate "${fields.name}"`);
    setName('');
    setDescription('');
    setEditingId(null);
  };
  const remove = (g: Gate) => {
    if (g.id === editingId) setEditingId(null);
    onCommit(
      {
        ...ds,
        gates: gates.filter((x) => x.id !== g.id),
        // Results recorded against the gate go with it.
        releases: ds.releases.map((r) => {
          if (!r.gates?.[g.id]) return r;
          const rest = Object.fromEntries(Object.entries(r.gates).filter(([id]) => id !== g.id));
          const { gates: _old, ...release } = r;
          void _old;
          return Object.keys(rest).length ? { ...release, gates: rest } : release;
        }),
      },
      `Remove gate "${g.name}"`,
    );
  };

  return (
    <div className="space-y-4 text-sm">
      <p className="text-ink-soft">
        A gate is something every Normal change to Production must pass before it goes: a check with evidence, not a meeting. Each release then
        records a result and where the evidence is. An open gate shows as a warning; it never stops a release.
      </p>
      {gates.length === 0 ? (
        <p className="rounded border border-dashed border-rule p-3 text-ink-soft">No gates yet, so no release is asked for any.</p>
      ) : (
        <ul className="space-y-1" aria-label="Gates">
          {gates.map((g) => (
            <li key={g.id} className={`flex flex-wrap items-center gap-2 rounded border p-2 ${g.id === editingId ? 'border-approach bg-approach-tint/50' : 'border-rule'}`}>
              <span className="min-w-0 flex-1">
                <strong>{g.name}</strong>
                <span className="block text-ink-soft">
                  {g.description || 'No description'} · recorded on {used(g.id)} release{used(g.id) === 1 ? '' : 's'}
                </span>
              </span>
              <button
                type="button"
                className="btn"
                aria-label={`Change gate ${g.name}`}
                onClick={() => {
                  setEditingId(g.id);
                  setName(g.name);
                  setDescription(g.description);
                }}
              >
                Change
              </button>
              <button type="button" className="btn" aria-label={`Remove gate ${g.name}`} onClick={() => remove(g)}>
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}

      {missingCommon.length > 0 && !editing && (
        <div className="rounded border border-rule p-3">
          <p>
            Three gates most organisations need: <strong>Accessibility</strong>, <strong>Data privacy</strong> and <strong>Security scan</strong>.
          </p>
          <button
            type="button"
            className="btn mt-2"
            onClick={() => {
              const taken = gates.map((g) => g.id);
              const added: Gate[] = [];
              for (const c of missingCommon) added.push(make(c, [...taken, ...added.map((a) => a.id)]));
              onCommit({ ...ds, gates: [...gates, ...added] }, `Add ${added.length} common gate${added.length === 1 ? '' : 's'}`);
            }}
          >
            Add {missingCommon.length === 3 ? 'these three' : `the ${missingCommon.length} missing`}
          </button>
        </div>
      )}

      <form
        className="grid gap-3 rounded border border-rule bg-console p-3"
        aria-label={editing ? 'Change a gate' : 'Add a gate'}
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <h3 className="font-cond text-lg font-semibold">{editing ? `Change “${editing.name}”` : 'Add a gate'}</h3>
        <div>
          <label className="label" htmlFor="gate-name">
            Gate name
          </label>
          <input id="gate-name" className="field" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Performance test" />
        </div>
        <div>
          <label className="label" htmlFor="gate-description">
            What passing means
          </label>
          <input id="gate-description" className="field" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="e.g. Response time under 300 ms at twice peak load" />
        </div>
        {clash && <p className="text-alert">Another gate already has that name.</p>}
        <div className="flex flex-wrap gap-2">
          <button type="submit" className="btn btn-primary" disabled={!valid}>
            {editing ? 'Save changes' : 'Add gate'}
          </button>
          {editing && (
            <button
              type="button"
              className="btn"
              onClick={() => {
                setEditingId(null);
                setName('');
                setDescription('');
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
