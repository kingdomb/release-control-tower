import { useState } from 'react';
import { ENV_KINDS, ENV_NAMES, ensureEnvironment, ensureProduct, ensureTeam, slug, uniqueId } from '../data/edit';
import { fromLocalInput, toLocalInput } from '../domain/localInput';
import { HOUR } from '../domain/time';
import type { ChangeClass, Dataset, EnvironmentKind, Id, Release } from '../domain/types';
import { Modal } from './Modal';

interface Props {
  ds: Dataset;
  /** Team to preselect (the one the calendar is filtered to, if any). */
  initialTeamId: Id | null;
  onCreate: (dataset: Dataset, label: string, releaseId: Id) => void;
  onClose: () => void;
}

const NEW = '__new__';

/** Tomorrow at 09:00 local time, as a sensible first guess. */
const defaultStart = () => {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  d.setHours(9, 0, 0, 0);
  return d.toISOString();
};

/**
 * Add a release to the calendar. A team, a product or an environment that does not exist yet
 * is created on the way, so this works on an empty schedule.
 */
export function NewReleaseDialog({ ds, initialTeamId, onCreate, onClose }: Props) {
  const [title, setTitle] = useState('');
  const [teamId, setTeamId] = useState<Id>(initialTeamId ?? ds.teams[0]?.id ?? NEW);
  const [teamName, setTeamName] = useState('');
  const teamProducts = ds.products.filter((p) => p.teamId === teamId);
  const [productId, setProductId] = useState<Id>(teamProducts[0]?.id ?? NEW);
  const [productName, setProductName] = useState('');
  const [kind, setKind] = useState<EnvironmentKind>('prod');
  const [changeClass, setChangeClass] = useState<ChangeClass>('normal');
  const [startAt, setStartAt] = useState(defaultStart);
  const [endAt, setEndAt] = useState(() => new Date(Date.parse(defaultStart()) + HOUR).toISOString());

  const newTeam = teamId === NEW;
  const newProduct = newTeam || productId === NEW;
  const timesOk = Date.parse(endAt) > Date.parse(startAt);
  const valid = title.trim() !== '' && (!newTeam || teamName.trim() !== '') && (!newProduct || productName.trim() !== '') && timesOk;

  const changeTeam = (id: Id) => {
    setTeamId(id);
    setProductId(ds.products.find((p) => p.teamId === id)?.id ?? NEW);
  };

  const create = () => {
    let next = ds;
    const team = newTeam ? ensureTeam(next, teamName) : { ds: next, team: ds.teams.find((t) => t.id === teamId)! };
    next = team.ds;
    const product = newProduct ? ensureProduct(next, productName, team.team.id) : { ds: next, product: ds.products.find((p) => p.id === productId)! };
    next = product.ds;
    const env = ensureEnvironment(next, kind);
    next = env.ds;
    const id = uniqueId(`rel-${slug(title)}`, next.releases.map((r) => r.id));
    const release: Release = { id, productId: product.product.id, title: title.trim(), environmentId: env.environment.id, status: 'planned', changeClass, startAt, endAt };
    onCreate({ ...next, releases: [...next.releases, release] }, `Add "${release.title}"`, id);
  };

  return (
    <Modal
      title="New release"
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" form="new-release" className="btn btn-primary" disabled={!valid}>
            Add release
          </button>
        </>
      }
    >
      <form
        id="new-release"
        className="grid gap-3 sm:grid-cols-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (valid) create();
        }}
      >
        <div className="sm:col-span-2">
          <label className="label" htmlFor="n-title">
            Title
          </label>
          <input id="n-title" className="field" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Orders API 2.4 → Production" data-autofocus />
        </div>

        <div>
          <label className="label" htmlFor="n-team">
            Team
          </label>
          <select id="n-team" className="field" value={teamId} onChange={(e) => changeTeam(e.target.value)}>
            {ds.teams.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
            <option value={NEW}>New team…</option>
          </select>
        </div>
        {newTeam ? (
          <div>
            <label className="label" htmlFor="n-team-name">
              New team name
            </label>
            <input id="n-team-name" className="field" value={teamName} onChange={(e) => setTeamName(e.target.value)} />
          </div>
        ) : (
          <div className="hidden sm:block" />
        )}

        {!newTeam && (
          <div>
            <label className="label" htmlFor="n-product">
              Product
            </label>
            <select id="n-product" className="field" value={productId} onChange={(e) => setProductId(e.target.value)}>
              {teamProducts.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
              <option value={NEW}>New product…</option>
            </select>
          </div>
        )}
        {newProduct ? (
          <div className={newTeam ? 'sm:col-span-2' : ''}>
            <label className="label" htmlFor="n-product-name">
              New product name
            </label>
            <input id="n-product-name" className="field" value={productName} onChange={(e) => setProductName(e.target.value)} placeholder="The product or service being released" />
          </div>
        ) : (
          <div className="hidden sm:block" />
        )}

        <div>
          <label className="label" htmlFor="n-env">
            Environment
          </label>
          <select id="n-env" className="field" value={kind} onChange={(e) => setKind(e.target.value as EnvironmentKind)}>
            {ENV_KINDS.map((k) => (
              <option key={k} value={k}>
                {ds.environments.find((e) => e.kind === k)?.name ?? ENV_NAMES[k]}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="n-class">
            Change class
          </label>
          <select id="n-class" className="field" value={changeClass} onChange={(e) => setChangeClass(e.target.value as ChangeClass)}>
            <option value="standard">Standard (pre-approved)</option>
            <option value="normal">Normal (needs approval)</option>
            <option value="emergency">Emergency (urgent fix)</option>
          </select>
        </div>

        <div>
          <label className="label" htmlFor="n-from">
            Begins
          </label>
          <input id="n-from" type="datetime-local" className="field" value={toLocalInput(startAt)} onChange={(e) => e.target.value && setStartAt(fromLocalInput(e.target.value))} />
        </div>
        <div>
          <label className="label" htmlFor="n-to">
            Finishes
          </label>
          <input id="n-to" type="datetime-local" className="field" value={toLocalInput(endAt)} onChange={(e) => e.target.value && setEndAt(fromLocalInput(e.target.value))} />
        </div>
        {!timesOk && <p className="text-sm text-alert sm:col-span-2">It must finish after it begins.</p>}
        <p className="text-xs text-ink-soft sm:col-span-2">
          After adding it, its details open so you can fill in the change request, what it waits for, and its milestone.
        </p>
      </form>
    </Modal>
  );
}
