import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { DataSource, StoredState } from '../data/DataSource';
import { browserSealer, folderStorageSupported, forgetFolder, handleDir, hasAccess, pickFolder, rememberedFolder, rememberFolder } from '../data/folder/browser';
import { FolderDataSource, type SaveStatus } from '../data/folder/FolderDataSource';
import { emptyCache, latestBackup, readFolder, readFolderUnchecked, readSyncStatus, syncWarning, writeFolder, type BackupInfo, type Dir, type FolderCache, type FolderProblem, type Sealer, type SyncStatus } from '../data/folder/format';
import { LocalDataSource } from '../data/LocalDataSource';
import { formatShort } from '../domain/time';
import { StorageContext, type Storage } from './storageContext';
import { StoreProvider } from './store';

type Mode =
  | { kind: 'starting' }
  | { kind: 'browser' }
  | { kind: 'folder'; source: FolderDataSource; name: string }
  /** The remembered folder needs the user to allow access again (browsers ask after a restart). */
  | { kind: 'locked'; handle: FileSystemDirectoryHandle }
  | { kind: 'problem'; root: Dir; problem: Exclude<FolderProblem, { kind: 'empty' }>; backup: BackupInfo | null };

const tz = () => Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';

/**
 * Decides where the schedule lives (the browser, or a folder on disk) and mounts the store on
 * top of that. A folder is read and checked before anything is shown; if its files were changed
 * outside the app, a person chooses what happens next.
 */
export function StorageRoot({ children }: { children: ReactNode }) {
  const local = useMemo(() => new LocalDataSource(), []);
  const [mode, setMode] = useState<Mode>({ kind: 'starting' });
  const [status, setStatus] = useState<SaveStatus | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [sync, setSync] = useState<SyncStatus | null>(null);
  // Bumped to remount the store whenever the data underneath it is swapped.
  const [epoch, setEpoch] = useState(0);
  const sealer = useRef<Sealer | null>(null);

  const enterFolder = useCallback((root: Dir, state: StoredState, cache: FolderCache) => {
    setStatus({ kind: 'saved', at: state.savedAt });
    setMode({ kind: 'folder', name: root.name, source: new FolderDataSource(root, sealer.current, state, cache, setStatus) });
    setEpoch((n) => n + 1);
  }, []);

  const enterBrowser = useCallback(() => {
    setStatus(null);
    setMode({ kind: 'browser' });
    setEpoch((n) => n + 1);
  }, []);

  /** Read a folder and act on what is found. `seed` is written into an empty folder. */
  const open = useCallback(
    async (root: Dir, seed: StoredState | null) => {
      const cache = emptyCache();
      const read = await readFolder(root, sealer.current, cache);
      if (read.ok) return enterFolder(root, read.state, cache);
      if (read.problem.kind === 'empty') {
        if (!seed) return enterBrowser();
        await writeFolder(root, seed, sealer.current, cache, { force: true });
        return enterFolder(root, seed, cache);
      }
      const backup = read.problem.kind === 'changed' ? ((await latestBackup(root, sealer.current))?.info ?? null) : null;
      setMode({ kind: 'problem', root, problem: read.problem, backup });
    },
    [enterFolder, enterBrowser],
  );

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const handle = folderStorageSupported() ? await rememberedFolder() : null;
      if (cancelled) return;
      if (!handle) return enterBrowser();
      sealer.current = await browserSealer();
      if (cancelled) return;
      try {
        if (!(await hasAccess(handle, false))) return setMode({ kind: 'locked', handle });
        await open(handleDir(handle), null);
      } catch {
        // The folder was moved, renamed or deleted.
        setMode({ kind: 'locked', handle });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [open, enterBrowser]);

  // The copy to GitHub is a separate scheduled job. Look at the note it leaves whenever the folder
  // is opened and whenever the window is returned to, so a failure there is seen here.
  const folderRoot = mode.kind === 'folder' ? mode.source.root : null;
  useEffect(() => {
    if (!folderRoot) return setSync(null);
    let cancelled = false;
    const check = () =>
      void readSyncStatus(folderRoot)
        .then((s) => !cancelled && setSync(s))
        .catch(() => {});
    check();
    window.addEventListener('focus', check);
    return () => {
      cancelled = true;
      window.removeEventListener('focus', check);
    };
  }, [folderRoot]);
  const syncProblem = syncWarning(sync, Date.now());

  const leaveFolder = useCallback(async () => {
    await forgetFolder();
    enterBrowser();
  }, [enterBrowser]);

  const storage = useMemo<Storage>(
    () => ({
      supported: folderStorageSupported(),
      folderName: mode.kind === 'folder' ? mode.name : null,
      status,
      sync,
      connect: async (current) => {
        const handle = await pickFolder();
        if (!handle || !(await hasAccess(handle, true))) return;
        sealer.current ??= await browserSealer();
        await rememberFolder(handle);
        const root = handleDir(handle);
        const hadData = (await root.read('manifest.json')) !== null;
        await open(root, current);
        if (hadData) setNotice(`“${root.name}” already held a schedule, so that is what is shown now. What you had in the browser is untouched.`);
      },
      disconnect: async (current) => {
        await local.save(current);
        await leaveFolder();
      },
    }),
    [mode, status, sync, open, local, leaveFolder],
  );

  if (mode.kind === 'starting') return <p className="p-6 text-sm text-ink-soft">Opening your data…</p>;

  if (mode.kind === 'locked') {
    const { handle } = mode;
    return (
      <Screen title={`Reconnect to “${handle.name}”`}>
        <p>Your schedule is kept in the folder “{handle.name}”. After a restart, the browser asks you to allow access to it again.</p>
        <Actions>
          <button
            type="button"
            className="btn btn-primary"
            onClick={async () => {
              try {
                if (await hasAccess(handle, true)) await open(handleDir(handle), null);
              } catch {
                setNotice(`The folder “${handle.name}” could not be opened. It may have been moved, renamed or deleted.`);
              }
            }}
          >
            Allow access to the folder
          </button>
          <button type="button" className="btn" onClick={leaveFolder}>
            Use browser storage instead
          </button>
        </Actions>
        {notice && <p className="mt-3 text-alert">{notice}</p>}
      </Screen>
    );
  }

  if (mode.kind === 'problem') {
    const { root, problem, backup } = mode;
    const adopt = async (state: StoredState, message: string | null) => {
      const cache = emptyCache();
      await writeFolder(root, { ...state, savedAt: new Date().toISOString() }, sealer.current, cache, { force: true });
      setNotice(message);
      await open(root, null);
    };
    const acceptAsIs = async () => {
      const read = await readFolderUnchecked(root);
      if (!read) return setNotice('The files could not be read at all. Restore a backup, or use browser storage.');
      await adopt(read.state, read.errors.length ? `Loaded, leaving out ${read.errors.length} record${read.errors.length === 1 ? '' : 's'} that did not pass the checks: ${read.errors.slice(0, 3).join(' ')}` : null);
    };
    const restore = async () => {
      const found = await latestBackup(root, sealer.current);
      if (found) await adopt(found.state, `Restored the backup from ${formatShort(Date.parse(found.info.savedAt), tz())}.`);
    };

    return (
      <Screen title={problem.kind === 'changed' ? 'This folder was changed outside the app' : problem.kind === 'unverified' ? 'This folder was saved by another browser' : 'This folder needs a newer version'}>
        <p>
          Folder: <strong>{root.name}</strong>
        </p>
        {problem.kind === 'changed' && (
          <>
            <p className="mt-2">
              The app records a fingerprint of every file it saves. These no longer match, so they were edited, replaced or deleted by something
              other than the app. Nothing from the folder has been loaded.
            </p>
            <ul className="mt-2 list-disc pl-6" aria-label="Changed files">
              {problem.files.map((f) => (
                <li key={f}>
                  <code>{f}</code>
                </li>
              ))}
              {problem.manifestAltered && (
                <li>
                  <code>manifest.json</code> (the record of fingerprints itself)
                </li>
              )}
            </ul>
            <Actions>
              <button type="button" className="btn btn-primary" disabled={!backup} onClick={restore}>
                {backup ? `Restore the backup from ${formatShort(Date.parse(backup.savedAt), tz())} (${backup.releases} releases)` : 'No intact backup to restore'}
              </button>
              <button type="button" className="btn" onClick={acceptAsIs}>
                Accept the changed files
              </button>
              <button type="button" className="btn" onClick={leaveFolder}>
                Use browser storage instead
              </button>
            </Actions>
            <p className="mt-2 text-ink-soft">Accepting loads the files as they are now, after the same checks an imported file gets, and seals them again.</p>
          </>
        )}
        {problem.kind === 'unverified' && (
          <>
            <p className="mt-2">
              Every file matches its fingerprint, but the folder was sealed by a different browser or profile, so this one cannot prove nobody
              changed the files and the fingerprints together. If you copied the folder here yourself, it is safe to trust.
            </p>
            <Actions>
              <button type="button" className="btn btn-primary" onClick={acceptAsIs}>
                Trust this folder
              </button>
              <button type="button" className="btn" onClick={leaveFolder}>
                Use browser storage instead
              </button>
            </Actions>
          </>
        )}
        {problem.kind === 'newer' && (
          <>
            <p className="mt-2">It was saved by a newer version of the app than this one. Update the app to open it; it has not been touched.</p>
            <Actions>
              <button type="button" className="btn" onClick={leaveFolder}>
                Use browser storage instead
              </button>
            </Actions>
          </>
        )}
        {notice && <p className="mt-3 text-alert">{notice}</p>}
      </Screen>
    );
  }

  const source: DataSource = mode.kind === 'folder' ? mode.source : local;
  return (
    <StorageContext.Provider value={storage}>
      {notice && (
        <div role="status" className="no-print border-b border-rule bg-approach-tint">
          <div className="mx-auto flex max-w-[1600px] flex-wrap items-center gap-2 px-4 py-2 text-sm">
            <p className="min-w-0 flex-1">{notice}</p>
            <button type="button" className="btn" onClick={() => setNotice(null)}>
              Dismiss
            </button>
          </div>
        </div>
      )}
      {mode.kind === 'folder' && (status?.kind === 'conflict' || status?.kind === 'error') && (
        <div role="alert" className="no-print border-b border-alert/50 bg-alert-tint">
          <div className="mx-auto flex max-w-[1600px] flex-wrap items-center gap-2 px-4 py-2 text-sm">
            <p className="min-w-0 flex-1">
              {status.kind === 'conflict' ? (
                <>
                  <strong>Not saved.</strong> The folder “{mode.name}” was changed by another window, or by hand, since you opened it. Your latest
                  changes are only on this screen.
                </>
              ) : (
                <>
                  <strong>Not saved.</strong> The folder “{mode.name}” could not be written: {status.message}
                </>
              )}
            </p>
            <button type="button" className="btn" onClick={() => void open(mode.source.root, null)}>
              Load what is in the folder
            </button>
            <button type="button" className="btn btn-danger" onClick={() => void mode.source.overwrite()}>
              Keep mine and overwrite the folder
            </button>
          </div>
        </div>
      )}
      {mode.kind === 'folder' && syncProblem && (
        <div role="alert" className="no-print border-b border-amber/60 bg-amber-tint" data-sync-warning>
          <div className="mx-auto max-w-[1600px] px-4 py-2 text-sm">
            <p>
              <strong>The copy to GitHub is not working.</strong> {syncProblem}
            </p>
            <p className="mt-1 text-ink-soft">
              Your data here is safe and still being saved to “{mode.name}”. Only the off-computer copy is affected. To fix it, open
              START-HERE.md in the live app folder and see “If it will not start: check Node.js” and “The GitHub copy”; the details of each run
              are in sync.log there.
            </p>
          </div>
        </div>
      )}
      <StoreProvider key={epoch} source={source}>
        {children}
      </StoreProvider>
    </StorageContext.Provider>
  );
}

function Screen({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main className="mx-auto max-w-2xl px-4 py-10 text-sm">
      <h1 className="font-cond text-3xl font-semibold">{title}</h1>
      <div className="mt-3">{children}</div>
    </main>
  );
}

function Actions({ children }: { children: ReactNode }) {
  return <div className="mt-4 flex flex-wrap gap-2">{children}</div>;
}
