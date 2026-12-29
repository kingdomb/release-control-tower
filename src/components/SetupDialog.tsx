import { useState } from 'react';
import type { Dataset } from '../domain/types';
import { SCHEMA_VERSION } from '../data/DataSource';
import { downloadText } from '../export/download';
import type { Storage } from '../state/storageContext';
import { Modal } from './Modal';
import { BookingsTab } from './setup/BookingsTab';
import { EnvironmentsTab } from './setup/EnvironmentsTab';
import { GatesTab } from './setup/GatesTab';
import { SystemsTab } from './setup/SystemsTab';
import { TeamsTab } from './setup/TeamsTab';
import { WindowsTab } from './setup/WindowsTab';
import { WorkingTimeTab } from './setup/WorkingTimeTab';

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

type Tab = 'teams' | 'environments' | 'windows' | 'bookings' | 'systems' | 'gates' | 'working' | 'data';
const TABS: { id: Tab; label: string }[] = [
  { id: 'teams', label: 'Teams and products' },
  { id: 'environments', label: 'Environments' },
  { id: 'windows', label: 'Windows' },
  { id: 'bookings', label: 'Bookings' },
  { id: 'systems', label: 'Systems' },
  { id: 'gates', label: 'Gates' },
  { id: 'working', label: 'Working time' },
  { id: 'data', label: 'Your data' },
];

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
        {tab === 'teams' && <TeamsTab ds={ds} onCommit={onCommit} />}
        {tab === 'environments' && <EnvironmentsTab ds={ds} onCommit={onCommit} />}
        {tab === 'windows' && <WindowsTab ds={ds} timeZone={timeZone} onCommit={onCommit} />}
        {tab === 'bookings' && <BookingsTab ds={ds} timeZone={timeZone} onCommit={onCommit} />}
        {tab === 'systems' && <SystemsTab ds={ds} onCommit={onCommit} />}
        {tab === 'gates' && <GatesTab ds={ds} onCommit={onCommit} />}
        {tab === 'working' && <WorkingTimeTab key={JSON.stringify(ds.settings)} ds={ds} timeZone={timeZone} onCommit={onCommit} />}
        {tab === 'data' && <Data ds={ds} isDemo={isDemo} storage={storage} onLoadDemo={onLoadDemo} onClearAll={onClearAll} />}
      </div>
    </Modal>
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
