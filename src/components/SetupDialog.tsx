import { useState } from 'react';
import { ensureEnvironments, ensureProduct, ensureTeam, productInUse, slug, teamInUse, uniqueId } from '../data/edit';
import { fromLocalInput } from '../domain/localInput';
import { formatRange, toInterval } from '../domain/time';
import type { Dataset, EnvironmentBooking, Id, Window, WindowKind } from '../domain/types';
import { SCHEMA_VERSION } from '../data/DataSource';
import { downloadText } from '../export/download';
import type { Storage } from '../state/storageContext';
import { WINDOW_LABEL } from '../views/model';
import { Modal } from './Modal';

interface Props {
  ds: Dataset;
  timeZone: string;
  /** True while the synthetic demo is loaded. */
  isDemo: boolean;
  storage: Storage;
  onCommit: (dataset: Dataset, label: string) => void;
  onLoadDemo: () => void;
  onClearAll: () => void;
  onClose: () => void;
}

type Tab = 'teams' | 'windows' | 'bookings' | 'data';
const TABS: { id: Tab; label: string }[] = [
  { id: 'teams', label: 'Teams and products' },
  { id: 'windows', label: 'Windows' },
  { id: 'bookings', label: 'Bookings' },
  { id: 'data', label: 'Your data' },
];

const WINDOW_HELP: Record<WindowKind, string> = {
  blackout: 'No release may run.',
  freeze: 'No release may run (a code freeze).',
  maintenance: 'The only time a Normal change to Production is allowed.',
};

/** Everything a schedule needs besides its releases: who owns what, and the windows and bookings around them. */
export function SetupDialog({ ds, timeZone, isDemo, storage, onCommit, onLoadDemo, onClearAll, onClose }: Props) {
  const [tab, setTab] = useState<Tab>('teams');
  return (
    <Modal
      title="Set up"
      onClose={onClose}
      wide
      footer={
        <button type="button" className="btn" onClick={onClose}>
          Done
        </button>
      }
    >
      <div role="group" aria-label="What to set up" className="flex flex-wrap gap-1">
        {TABS.map((t) => (
          <button key={t.id} type="button" className="btn" aria-pressed={tab === t.id} onClick={() => setTab(t.id)}>
            {t.label}
          </button>
        ))}
      </div>
      <div className="mt-4">
        {tab === 'teams' && <Teams ds={ds} onCommit={onCommit} />}
        {tab === 'windows' && <Windows ds={ds} timeZone={timeZone} onCommit={onCommit} />}
        {tab === 'bookings' && <Bookings ds={ds} timeZone={timeZone} onCommit={onCommit} />}
        {tab === 'data' && <Data ds={ds} isDemo={isDemo} storage={storage} onLoadDemo={onLoadDemo} onClearAll={onClearAll} />}
      </div>
    </Modal>
  );
}

type Part = Pick<Props, 'ds' | 'onCommit'>;

function Teams({ ds, onCommit }: Part) {
  const [team, setTeam] = useState('');
  const [product, setProduct] = useState('');
  const [productTeam, setProductTeam] = useState<Id>(ds.teams[0]?.id ?? '');
  const ownerId = ds.teams.some((t) => t.id === productTeam) ? productTeam : (ds.teams[0]?.id ?? '');

  return (
    <div className="space-y-4 text-sm">
      <p className="text-ink-soft">Every release belongs to a product, and every product to a team. You can also create both while adding a release.</p>
      {ds.teams.length === 0 ? (
        <p className="rounded border border-dashed border-rule p-3 text-ink-soft">No teams yet.</p>
      ) : (
        <ul className="space-y-2">
          {ds.teams.map((t) => {
            const products = ds.products.filter((p) => p.teamId === t.id);
            return (
              <li key={t.id} className="rounded border border-rule p-2">
                <div className="flex items-center gap-2">
                  <strong className="min-w-0 flex-1">{t.name}</strong>
                  <button
                    type="button"
                    className="btn"
                    disabled={teamInUse(ds, t.id)}
                    title={teamInUse(ds, t.id) ? 'Remove its products first' : undefined}
                    aria-label={`Remove team ${t.name}`}
                    onClick={() => onCommit({ ...ds, teams: ds.teams.filter((x) => x.id !== t.id) }, `Remove team "${t.name}"`)}
                  >
                    Remove
                  </button>
                </div>
                {products.length === 0 ? (
                  <p className="text-ink-soft">No products.</p>
                ) : (
                  <ul className="mt-1 space-y-1">
                    {products.map((p) => (
                      <li key={p.id} className="flex items-center gap-2 pl-3">
                        <span className="min-w-0 flex-1">{p.name}</span>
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
                    ))}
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

type TimedPart = Part & { timeZone: string };

function Windows({ ds, timeZone, onCommit }: TimedPart) {
  const [kind, setKind] = useState<WindowKind>('maintenance');
  const [name, setName] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [envId, setEnvId] = useState('');
  const [teamId, setTeamId] = useState('');
  // Scope lists offer all three environments even on an empty schedule.
  const full = ensureEnvironments(ds);
  const valid = name.trim() !== '' && !!from && !!to && Date.parse(fromLocalInput(to)) > Date.parse(fromLocalInput(from));
  const scopeText = (w: Window) => {
    const envs = (w.scope.environmentIds ?? []).map((id) => ds.environments.find((e) => e.id === id)?.name ?? id);
    const teams = (w.scope.teamIds ?? []).map((id) => ds.teams.find((t) => t.id === id)?.name ?? id);
    return [...envs, ...teams].join(', ') || 'everything';
  };
  const sorted = [...ds.windows].sort((a, b) => toInterval(a, timeZone).start - toInterval(b, timeZone).start);

  const add = () => {
    const w: Window = {
      id: uniqueId(`win-${slug(name)}`, ds.windows.map((x) => x.id)),
      kind,
      name: name.trim(),
      scope: { ...(envId ? { environmentIds: [envId] } : {}), ...(teamId ? { teamIds: [teamId] } : {}) },
      startAt: fromLocalInput(from),
      endAt: fromLocalInput(to),
    };
    onCommit({ ...full, windows: [...full.windows, w] }, `Add ${WINDOW_LABEL[kind].toLowerCase()} "${w.name}"`);
    setName('');
    setFrom('');
    setTo('');
  };

  return (
    <div className="space-y-4 text-sm">
      <p className="text-ink-soft">
        Windows are the guardrails. A <strong className="text-ink">blackout</strong> or <strong className="text-ink">freeze</strong> is a time when no
        release may run. A <strong className="text-ink">maintenance window</strong> is the only time a Normal change to Production is allowed.
      </p>
      {sorted.length === 0 ? (
        <p className="rounded border border-dashed border-rule p-3 text-ink-soft">
          No windows yet. Until you add a maintenance window, every Normal change to Production is flagged.
        </p>
      ) : (
        <ul className="space-y-1">
          {sorted.map((w) => (
            <li key={w.id} className="flex items-center gap-2 rounded border border-rule p-2">
              <span className="min-w-0 flex-1">
                <strong>{WINDOW_LABEL[w.kind]}:</strong> {w.name}
                <span className="block text-ink-soft">
                  {formatRange(toInterval(w, timeZone), timeZone)} · applies to {scopeText(w)}
                </span>
              </span>
              <button
                type="button"
                className="btn"
                aria-label={`Remove ${w.name}, ${formatRange(toInterval(w, timeZone), timeZone)}`}
                onClick={() => onCommit({ ...ds, windows: ds.windows.filter((x) => x.id !== w.id) }, `Remove window "${w.name}"`)}
              >
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}

      <form
        className="grid gap-3 rounded border border-rule bg-console p-3 sm:grid-cols-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (valid) add();
        }}
      >
        <h3 className="font-cond text-lg font-semibold sm:col-span-2">Add a window</h3>
        <div>
          <label className="label" htmlFor="w-kind">
            Kind
          </label>
          <select id="w-kind" className="field" value={kind} onChange={(e) => setKind(e.target.value as WindowKind)} aria-describedby="w-kind-help">
            <option value="maintenance">Maintenance window</option>
            <option value="blackout">Blackout</option>
            <option value="freeze">Freeze</option>
          </select>
          <p id="w-kind-help" className="mt-0.5 text-xs text-ink-soft">
            {WINDOW_HELP[kind]}
          </p>
        </div>
        <div>
          <label className="label" htmlFor="w-name">
            Name
          </label>
          <input id="w-name" className="field" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Saturday maintenance" />
        </div>
        <div>
          <label className="label" htmlFor="w-from">
            From
          </label>
          <input id="w-from" type="datetime-local" className="field" value={from} onChange={(e) => setFrom(e.target.value)} />
        </div>
        <div>
          <label className="label" htmlFor="w-to">
            Until
          </label>
          <input id="w-to" type="datetime-local" className="field" value={to} onChange={(e) => setTo(e.target.value)} />
        </div>
        <div>
          <label className="label" htmlFor="w-env">
            Applies to environment
          </label>
          <select id="w-env" className="field" value={envId} onChange={(e) => setEnvId(e.target.value)}>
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
          <select id="w-team" className="field" value={teamId} onChange={(e) => setTeamId(e.target.value)}>
            <option value="">All teams</option>
            {ds.teams.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        </div>
        <div className="sm:col-span-2">
          <button type="submit" className="btn btn-primary" disabled={!valid}>
            Add window
          </button>
          <p className="mt-1 text-xs text-ink-soft">Each window is one stretch of time. For a weekly maintenance slot, add one per week.</p>
        </div>
      </form>
    </div>
  );
}

function Bookings({ ds, timeZone, onCommit }: TimedPart) {
  const full = ensureEnvironments(ds);
  const [envId, setEnvId] = useState<Id>(full.environments.find((e) => e.kind === 'staging-uat')!.id);
  const [title, setTitle] = useState('');
  const [owner, setOwner] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const valid = title.trim() !== '' && owner.trim() !== '' && !!from && !!to && Date.parse(fromLocalInput(to)) > Date.parse(fromLocalInput(from));
  const sorted = [...ds.bookings].sort((a, b) => toInterval(a, timeZone).start - toInterval(b, timeZone).start);

  const add = () => {
    const b: EnvironmentBooking = {
      id: uniqueId(`bk-${slug(title)}`, ds.bookings.map((x) => x.id)),
      environmentId: envId,
      title: title.trim(),
      owner: owner.trim(),
      startAt: fromLocalInput(from),
      endAt: fromLocalInput(to),
    };
    onCommit({ ...full, bookings: [...full.bookings, b] }, `Add booking "${b.title}"`);
    setTitle('');
    setFrom('');
    setTo('');
  };

  return (
    <div className="space-y-4 text-sm">
      <p className="text-ink-soft">
        A booking reserves an environment for something that is not a release, such as a test cycle. A release scheduled over it is flagged.
      </p>
      {sorted.length === 0 ? (
        <p className="rounded border border-dashed border-rule p-3 text-ink-soft">No bookings yet.</p>
      ) : (
        <ul className="space-y-1">
          {sorted.map((b) => (
            <li key={b.id} className="flex items-center gap-2 rounded border border-rule p-2">
              <span className="min-w-0 flex-1">
                <strong>{b.title}</strong> ({b.owner})
                <span className="block text-ink-soft">
                  {ds.environments.find((e) => e.id === b.environmentId)?.name ?? b.environmentId} · {formatRange(toInterval(b, timeZone), timeZone)}
                </span>
              </span>
              <button
                type="button"
                className="btn"
                aria-label={`Remove ${b.title}, ${formatRange(toInterval(b, timeZone), timeZone)}`}
                onClick={() => onCommit({ ...ds, bookings: ds.bookings.filter((x) => x.id !== b.id) }, `Remove booking "${b.title}"`)}
              >
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}

      <form
        className="grid gap-3 rounded border border-rule bg-console p-3 sm:grid-cols-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (valid) add();
        }}
      >
        <h3 className="font-cond text-lg font-semibold sm:col-span-2">Add a booking</h3>
        <div>
          <label className="label" htmlFor="b-title">
            What for
          </label>
          <input id="b-title" className="field" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Regression test cycle" />
        </div>
        <div>
          <label className="label" htmlFor="b-owner">
            Booked by
          </label>
          <input id="b-owner" className="field" value={owner} onChange={(e) => setOwner(e.target.value)} placeholder="e.g. QA" />
        </div>
        <div className="sm:col-span-2">
          <label className="label" htmlFor="b-env">
            Environment
          </label>
          <select id="b-env" className="field" value={envId} onChange={(e) => setEnvId(e.target.value)}>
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
          <input id="b-from" type="datetime-local" className="field" value={from} onChange={(e) => setFrom(e.target.value)} />
        </div>
        <div>
          <label className="label" htmlFor="b-to">
            Until
          </label>
          <input id="b-to" type="datetime-local" className="field" value={to} onChange={(e) => setTo(e.target.value)} />
        </div>
        <div className="sm:col-span-2">
          <button type="submit" className="btn btn-primary" disabled={!valid}>
            Add booking
          </button>
        </div>
      </form>
    </div>
  );
}

function Data({ ds, isDemo, storage, onLoadDemo, onClearAll }: Pick<Props, 'ds' | 'isDemo' | 'storage' | 'onLoadDemo' | 'onClearAll'>) {
  const current = () => ({ version: SCHEMA_VERSION, dataset: ds, isDemo, savedAt: new Date().toISOString() }) as const;
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);
  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    setFailed(null);
    try {
      await action();
    } catch (e) {
      setFailed(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };
  const hasData = Object.values(ds).some((v) => Array.isArray(v) && v.length > 0);
  return (
    <div className="space-y-5 text-sm">
      <p className="rounded border border-rule bg-console p-3" role="note">
        {isDemo ? (
          <>
            <strong>You are looking at the demo.</strong> Everything in it is invented. Clear it to begin your own schedule.
          </>
        ) : (
          <>
            <strong>This is your own data.</strong>{' '}
            {storage.folderName ? `It is kept in the folder “${storage.folderName}” on this computer.` : 'It is kept in this browser only. Download a backup now and then, or keep it in a folder.'}
          </>
        )}
      </p>

      <section>
        <h3 className="font-cond text-lg font-semibold">Where it is kept</h3>
        {storage.folderName ? (
          <>
            <p className="max-w-prose text-ink-soft">
              In the folder <strong className="text-ink">{storage.folderName}</strong>, saved after every change, with a dated copy each day in its{' '}
              <code>backups</code> folder. Every file has a fingerprint: if one is changed outside the app, the app notices the next time it opens
              and will not load it until you decide what to do.
            </p>
            {storage.sync && (
              <p className="mt-2 max-w-prose">
                <strong>Copy on GitHub:</strong>{' '}
                {storage.sync.ok ? 'working.' : 'not working.'} Last run{' '}
                {storage.sync.at ? new Date(storage.sync.at).toLocaleString() : 'at an unknown time'}
                {storage.sync.message ? `: ${storage.sync.message}` : '.'}
              </p>
            )}
            <button type="button" className="btn mt-2" disabled={busy} onClick={() => run(() => storage.disconnect(current()))}>
              Stop using this folder
            </button>
            <p className="mt-1 text-xs text-ink-soft">Your data moves back into the browser. The folder is left as it is.</p>
          </>
        ) : storage.supported ? (
          <>
            <p className="max-w-prose text-ink-soft">
              In this browser. You can keep it in a folder on this computer instead: it survives clearing the browser, is easy to back up, and is
              checked for changes made outside the app. Choose an empty folder to move what is here into it, or a folder the app already uses to
              open that.
            </p>
            <button type="button" className="btn mt-2" disabled={busy} onClick={() => run(() => storage.connect(current()))}>
              Keep my data in a folder…
            </button>
          </>
        ) : (
          <p className="max-w-prose text-ink-soft">
            In this browser. Keeping it in a folder on your computer needs Chrome, Edge or another Chromium browser; this browser cannot write to
            folders.
          </p>
        )}
        {failed && <p className="mt-2 text-alert">That did not work: {failed}</p>}
      </section>

      <section>
        <h3 className="font-cond text-lg font-semibold">Back up</h3>
        <p className="max-w-prose text-ink-soft">
          One file with everything: releases, teams, windows, bookings, milestones, deployment history and baseline. Load it again, here or in
          another browser, with Import.
        </p>
        <button
          type="button"
          className="btn mt-2"
          disabled={!hasData}
          onClick={() => downloadText(`release-control-tower-${new Date().toISOString().slice(0, 10)}.json`, 'application/json', JSON.stringify(ds, null, 2))}
        >
          Download all data (.json)
        </button>
      </section>

      <section>
        <h3 className="font-cond text-lg font-semibold">Start over</h3>
        <p className="max-w-prose text-ink-soft">
          Clearing removes everything, including deployment history and the baseline. Loading the demo replaces what is here with invented data.
          Either can be reversed with Undo until you reload the page.
        </p>
        <div className="mt-2 flex flex-wrap gap-2">
          <button type="button" className="btn btn-danger" disabled={!hasData} onClick={onClearAll}>
            {isDemo ? 'Go live: clear demo data' : 'Clear all data'}
          </button>
          <button type="button" className="btn" onClick={onLoadDemo}>
            Load demo data
          </button>
        </div>
      </section>
    </div>
  );
}
