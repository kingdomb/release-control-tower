import { useState } from 'react';
import { ensureProduct, ensureTeam, productInUse, teamInUse } from '../../data/edit';
import type { Dataset, Id } from '../../domain/types';

export interface Part {
  ds: Dataset;
  onCommit: (dataset: Dataset, label: string) => void;
}

type Editing = { kind: 'team'; id: Id; name: string } | { kind: 'product'; id: Id; name: string; teamId: Id } | null;

/** Who owns what: teams and their products. Names can be changed, and a product moved to another team. */
export function TeamsTab({ ds, onCommit }: Part) {
  const [team, setTeam] = useState('');
  const [product, setProduct] = useState('');
  const [productTeam, setProductTeam] = useState<Id>(ds.teams[0]?.id ?? '');
  const [edit, setEdit] = useState<Editing>(null);
  const ownerId = ds.teams.some((t) => t.id === productTeam) ? productTeam : (ds.teams[0]?.id ?? '');

  const clash = (() => {
    if (!edit) return false;
    const name = edit.name.trim().toLowerCase();
    return edit.kind === 'team'
      ? ds.teams.some((t) => t.id !== edit.id && t.name.toLowerCase() === name)
      : ds.products.some((p) => p.id !== edit.id && p.teamId === edit.teamId && p.name.toLowerCase() === name);
  })();
  const save = () => {
    if (!edit || !edit.name.trim() || clash) return;
    const name = edit.name.trim();
    if (edit.kind === 'team') onCommit({ ...ds, teams: ds.teams.map((t) => (t.id === edit.id ? { ...t, name } : t)) }, `Rename team to "${name}"`);
    else onCommit({ ...ds, products: ds.products.map((p) => (p.id === edit.id ? { ...p, name, teamId: edit.teamId } : p)) }, `Change product "${name}"`);
    setEdit(null);
  };

  return (
    <div className="space-y-4 text-sm">
      <p className="text-ink-soft">
        Every release belongs to a product, and every product to a team. You can also create both while adding a release. Renaming keeps every
        release, milestone and metric attached.
      </p>
      {ds.teams.length === 0 ? (
        <p className="rounded border border-dashed border-rule p-3 text-ink-soft">No teams yet.</p>
      ) : (
        <ul className="space-y-2">
          {ds.teams.map((t) => {
            const products = ds.products.filter((p) => p.teamId === t.id);
            const editingTeam = edit?.kind === 'team' && edit.id === t.id;
            return (
              <li key={t.id} className="rounded border border-rule p-2">
                {editingTeam ? (
                  <form
                    className="flex flex-wrap items-end gap-2"
                    onSubmit={(e) => {
                      e.preventDefault();
                      save();
                    }}
                  >
                    <div className="min-w-[12rem] flex-1">
                      <label className="label" htmlFor={`team-name-${t.id}`}>
                        Team name
                      </label>
                      <input id={`team-name-${t.id}`} className="field" value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} data-autofocus />
                    </div>
                    <button type="submit" className="btn btn-primary" disabled={!edit.name.trim() || clash}>
                      Save
                    </button>
                    <button type="button" className="btn" onClick={() => setEdit(null)}>
                      Cancel
                    </button>
                    {clash && <p className="w-full text-alert">Another team already has that name.</p>}
                  </form>
                ) : (
                  <div className="flex flex-wrap items-center gap-2">
                    <strong className="min-w-0 flex-1">{t.name}</strong>
                    <button type="button" className="btn" aria-label={`Rename team ${t.name}`} onClick={() => setEdit({ kind: 'team', id: t.id, name: t.name })}>
                      Rename
                    </button>
                    <button
                      type="button"
                      className="btn"
                      disabled={teamInUse(ds, t.id)}
                      title={teamInUse(ds, t.id) ? 'Remove or move its products first' : undefined}
                      aria-label={`Remove team ${t.name}`}
                      onClick={() => onCommit({ ...ds, teams: ds.teams.filter((x) => x.id !== t.id) }, `Remove team "${t.name}"`)}
                    >
                      Remove
                    </button>
                  </div>
                )}
                {products.length === 0 ? (
                  <p className="text-ink-soft">No products.</p>
                ) : (
                  <ul className="mt-1 space-y-1">
                    {products.map((p) =>
                      edit?.kind === 'product' && edit.id === p.id ? (
                        <li key={p.id} className="pl-3">
                          <form
                            className="flex flex-wrap items-end gap-2"
                            onSubmit={(e) => {
                              e.preventDefault();
                              save();
                            }}
                          >
                            <div className="min-w-[10rem] flex-1">
                              <label className="label" htmlFor={`product-name-${p.id}`}>
                                Product name
                              </label>
                              <input id={`product-name-${p.id}`} className="field" value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} data-autofocus />
                            </div>
                            <div className="min-w-[10rem] flex-1">
                              <label className="label" htmlFor={`product-team-${p.id}`}>
                                Team
                              </label>
                              <select id={`product-team-${p.id}`} className="field" value={edit.teamId} onChange={(e) => setEdit({ ...edit, teamId: e.target.value })}>
                                {ds.teams.map((x) => (
                                  <option key={x.id} value={x.id}>
                                    {x.name}
                                  </option>
                                ))}
                              </select>
                            </div>
                            <button type="submit" className="btn btn-primary" disabled={!edit.name.trim() || clash}>
                              Save
                            </button>
                            <button type="button" className="btn" onClick={() => setEdit(null)}>
                              Cancel
                            </button>
                            {clash && <p className="w-full text-alert">That team already has a product with this name.</p>}
                          </form>
                        </li>
                      ) : (
                        <li key={p.id} className="flex flex-wrap items-center gap-2 pl-3">
                          <span className="min-w-0 flex-1">{p.name}</span>
                          <button type="button" className="btn" aria-label={`Change product ${p.name}`} onClick={() => setEdit({ kind: 'product', id: p.id, name: p.name, teamId: p.teamId })}>
                            Change
                          </button>
                          <button
                            type="button"
                            className="btn"
                            disabled={productInUse(ds, p.id)}
                            title={productInUse(ds, p.id) ? 'It still has releases' : undefined}
                            aria-label={`Remove product ${p.name}`}
                            onClick={() => onCommit({ ...ds, products: ds.products.filter((x) => x.id !== p.id) }, `Remove product "${p.name}"`)}
                          >
                            Remove
                          </button>
                        </li>
                      ),
                    )}
                  </ul>
                )}
              </li>
            );
          })}
        </ul>
      )}

      <form
        className="grid gap-3 rounded border border-rule bg-console p-3 sm:grid-cols-[1fr_auto] sm:items-end"
        onSubmit={(e) => {
          e.preventDefault();
          if (!team.trim()) return;
          const next = ensureTeam(ds, team);
          onCommit(next.ds, `Add team "${next.team.name}"`);
          setProductTeam(next.team.id);
          setTeam('');
        }}
      >
        <div>
          <label className="label" htmlFor="s-team">
            New team
          </label>
          <input id="s-team" className="field" value={team} onChange={(e) => setTeam(e.target.value)} />
        </div>
        <button type="submit" className="btn btn-primary" disabled={!team.trim()}>
          Add team
        </button>
      </form>

      <form
        className="grid gap-3 rounded border border-rule bg-console p-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end"
        onSubmit={(e) => {
          e.preventDefault();
          if (!product.trim() || !ownerId) return;
          const next = ensureProduct(ds, product, ownerId);
          onCommit(next.ds, `Add product "${next.product.name}"`);
          setProduct('');
        }}
      >
        <div>
          <label className="label" htmlFor="s-product">
            New product
          </label>
          <input id="s-product" className="field" value={product} onChange={(e) => setProduct(e.target.value)} disabled={!ds.teams.length} />
        </div>
        <div>
          <label className="label" htmlFor="s-product-team">
            Owned by
          </label>
          <select id="s-product-team" className="field" value={ownerId} onChange={(e) => setProductTeam(e.target.value)} disabled={!ds.teams.length}>
            {ds.teams.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        </div>
        <button type="submit" className="btn btn-primary" disabled={!product.trim() || !ownerId}>
          Add product
        </button>
      </form>
    </div>
  );
}
