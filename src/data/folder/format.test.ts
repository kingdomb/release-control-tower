import { describe, expect, it } from 'vitest';
import { SCHEMA_VERSION, type StoredState } from '../DataSource';
import { generateSeed } from '../seed/generate';
import { FolderDataSource, type SaveStatus } from './FolderDataSource';
import { BACKUPS, emptyCache, FILES, FolderConflict, latestBackup, MANIFEST, memoryDir, readFolder, readFolderUnchecked, README, readSyncStatus, SYNC_STATUS, syncWarning, writeFolder, type Manifest, type Sealer } from './format';

/** Stands in for the browser's key: a different `secret` is a different browser. */
const sealer = (id: string, secret: string): Sealer => ({ id, sign: async (text) => `${secret}:${text.length}:${[...text].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7)}` });
const mine = sealer('browser-a', 'alpha');

const state = (savedAt = '2026-10-07T12:00:00.000Z'): StoredState => ({
  version: SCHEMA_VERSION,
  dataset: generateSeed({ anchor: new Date('2026-10-07T12:00:00Z') }),
  isDemo: false,
  savedAt,
});

const saved = async (s = state()) => {
  const root = memoryDir('plans');
  await writeFolder(root, s, mine, emptyCache());
  return root;
};
const filesIn = (root: ReturnType<typeof memoryDir>, sub: string) => root.dirs.get(sub)!.files;

describe('folder layout', () => {
  it('splits the data into sub-folders, with a manifest, a read-me and a dated backup', async () => {
    const root = await saved();
    expect([...root.dirs.keys()].sort()).toEqual(['backups', 'dora', 'guardrails', 'milestones', 'readiness', 'schedule', 'setup', 'uat']);
    expect([...root.files.keys()].sort()).toEqual([README, MANIFEST].sort());
    expect([...root.dirs.get('schedule')!.files.keys()].sort()).toEqual(['change-requests.json', 'dependencies.json', 'releases.json']);
    expect([...root.dirs.get('guardrails')!.files.keys()].sort()).toEqual(['bookings.json', 'windows.json']);
    expect([...root.dirs.get(BACKUPS)!.files.keys()]).toEqual(['2026-10-07.json']);
    const manifest = JSON.parse(root.files.get(MANIFEST)!) as Manifest;
    expect(Object.keys(manifest.files)).toHaveLength(FILES.length);
    expect(manifest).toMatchObject({ app: 'release-control-tower', sealedBy: 'browser-a', isDemo: false });
    expect(root.files.get(README)).toContain('do not edit');
  });

  it('reads back exactly what was written', async () => {
    const s = state();
    const read = await readFolder(await saved(s), mine, emptyCache());
    expect(read).toEqual({ ok: true, state: s });
  });

  it('writes only the files that changed', async () => {
    const root = memoryDir();
    const cache = emptyCache();
    const first = state();
    await writeFolder(root, first, mine, cache);
    const writes: string[] = [];
    for (const [name, dir] of root.dirs) {
      const write = dir.write;
      dir.write = async (f, text) => {
        writes.push(`${name}/${f}`);
        return write(f, text);
      };
    }
    const next = { ...first, savedAt: '2026-10-07T13:00:00.000Z', dataset: { ...first.dataset, teams: [...first.dataset.teams, { id: 't-new', name: 'New' }] } };
    await writeFolder(root, next, mine, cache);
    expect(writes.sort()).toEqual(['backups/2026-10-07.json', 'setup/teams.json']);
  });
});

describe('folders saved by an earlier version', () => {
  it('load with default settings when they have no settings file', async () => {
    // What version 0.2 wrote: no setup/settings.json, and no entry for it in the manifest.
    const root = await saved();
    root.dirs.get('setup')!.files.delete('settings.json');
    const manifest = JSON.parse(root.files.get(MANIFEST)!) as Manifest;
    delete manifest.files['setup/settings.json'];
    const { seal, ...unsealed } = manifest;
    void seal;
    const text = JSON.stringify([unsealed.app, unsealed.format, unsealed.schema, unsealed.isDemo, unsealed.savedAt, unsealed.sealedBy, Object.keys(unsealed.files).sort().map((k) => [k, unsealed.files[k]])]);
    root.files.set(MANIFEST, JSON.stringify({ ...unsealed, seal: await mine.sign(text) }));
    const read = await readFolder(root, mine, emptyCache());
    expect(read.ok).toBe(true);
    if (read.ok) expect(read.state.dataset.settings.workingTime.enabled).toBe(false);
  });
});

describe('tamper detection', () => {
  it('refuses a folder with a hand-edited file, and names the file', async () => {
    const root = await saved();
    const releases = filesIn(root, 'schedule');
    releases.set('releases.json', releases.get('releases.json')!.replace('Payments API', 'Payments APl'));
    expect(await readFolder(root, mine, emptyCache())).toEqual({ ok: false, problem: { kind: 'changed', files: ['schedule/releases.json'], manifestAltered: false } });
  });

  it('refuses a deleted file and a file that is no longer valid JSON', async () => {
    const root = await saved();
    filesIn(root, 'setup').delete('teams.json');
    filesIn(root, 'dora').set('settings.json', '{ not json');
    const read = await readFolder(root, mine, emptyCache());
    expect(read).toMatchObject({ ok: false, problem: { kind: 'changed', files: ['setup/teams.json', 'dora/settings.json'] } });
  });

  it('catches an edit even when the fingerprint in the manifest is updated to match', async () => {
    const root = await saved();
    const teams = filesIn(root, 'setup');
    const edited = teams.get('teams.json')!.replace('Checkout', 'Checkout!');
    teams.set('teams.json', edited);
    const manifest = JSON.parse(root.files.get(MANIFEST)!) as Manifest;
    const { sha256 } = await import('./format');
    manifest.files['setup/teams.json'] = await sha256(edited);
    root.files.set(MANIFEST, JSON.stringify(manifest));
    // Every fingerprint matches now; only the seal gives it away.
    expect(await readFolder(root, mine, emptyCache())).toEqual({ ok: false, problem: { kind: 'changed', files: [], manifestAltered: true } });
  });

  it('cannot vouch for a folder sealed by another browser, or not sealed at all', async () => {
    const root = await saved();
    expect(await readFolder(root, sealer('browser-b', 'beta'), emptyCache())).toEqual({ ok: false, problem: { kind: 'unverified' } });
    expect(await readFolder(root, null, emptyCache())).toEqual({ ok: false, problem: { kind: 'unverified' } });
  });

  it('tells an empty folder, a broken manifest and a newer format apart', async () => {
    expect(await readFolder(memoryDir(), mine, emptyCache())).toEqual({ ok: false, problem: { kind: 'empty' } });
    const root = await saved();
    const manifest = JSON.parse(root.files.get(MANIFEST)!) as Manifest;
    root.files.set(MANIFEST, JSON.stringify({ ...manifest, format: 99 }));
    expect(await readFolder(root, mine, emptyCache())).toEqual({ ok: false, problem: { kind: 'newer', format: 99 } });
    root.files.set(MANIFEST, 'garbage');
    expect(await readFolder(root, mine, emptyCache())).toMatchObject({ ok: false, problem: { kind: 'changed', manifestAltered: true } });
  });

  it('accepting changed files runs them through the import checks', async () => {
    const root = await saved();
    const releases = filesIn(root, 'schedule');
    const list = JSON.parse(releases.get('releases.json')!) as { id: string; title: string; productId: string }[];
    list[0]!.title = 'Renamed by hand';
    list[1]!.productId = 'no-such-product';
    releases.set('releases.json', JSON.stringify(list));
    const read = (await readFolderUnchecked(root))!;
    expect(read.state.dataset.releases).toHaveLength(79);
    expect(read.state.dataset.releases[0]!.title).toBe('Renamed by hand');
    expect(read.errors.join(' ')).toContain('unknown product "no-such-product"');
  });
});

describe('a save that is cut short', () => {
  it('is caught on the next open, and the backup on offer is the newest state', async () => {
    const root = memoryDir();
    const cache = emptyCache();
    const first = state();
    await writeFolder(root, first, mine, cache);
    // The next save dies just before the manifest is written (the tab is closed, the power goes).
    const next = { ...first, savedAt: '2026-10-07T13:00:00.000Z', dataset: { ...first.dataset, teams: [{ id: 't-only', name: 'Only' }] } };
    const write = root.write;
    root.write = async (file, text) => {
      if (file === MANIFEST) throw new Error('interrupted');
      return write(file, text);
    };
    await expect(writeFolder(root, next, mine, cache)).rejects.toThrow('interrupted');
    root.write = write;

    expect(await readFolder(root, mine, emptyCache())).toEqual({ ok: false, problem: { kind: 'changed', files: ['setup/teams.json'], manifestAltered: false } });
    expect((await latestBackup(root, mine))!.state.dataset.teams).toEqual([{ id: 't-only', name: 'Only' }]);
  });
});

describe('backups', () => {
  it('keeps one copy per day, the newest fourteen, and restores the latest intact one', async () => {
    const root = memoryDir();
    const cache = emptyCache();
    for (let day = 1; day <= 16; day++) {
      await writeFolder(root, state(`2026-10-${String(day).padStart(2, '0')}T12:00:00.000Z`), mine, cache);
    }
    const names = [...root.dirs.get(BACKUPS)!.files.keys()].sort();
    expect(names).toHaveLength(14);
    expect(names[0]).toBe('2026-10-03.json');
    expect((await latestBackup(root, mine))!.info).toMatchObject({ name: '2026-10-16.json', releases: 80 });

    // A backup that was itself edited is skipped in favour of the one before it.
    const backups = root.dirs.get(BACKUPS)!.files;
    backups.set('2026-10-16.json', backups.get('2026-10-16.json')!.replace('Payments API', 'Payments APl'));
    expect((await latestBackup(root, mine))!.info.name).toBe('2026-10-15.json');
  });
});

describe('saving to a folder', () => {
  const setup = async () => {
    const root = memoryDir();
    const cache = emptyCache();
    const first = state();
    await writeFolder(root, first, mine, cache);
    const seen: SaveStatus[] = [];
    return { root, first, seen, source: new FolderDataSource(root, mine, first, cache, (s) => seen.push(s)) };
  };

  it('writes nothing when nothing changed, and saves when something did', async () => {
    const { root, first, seen, source } = await setup();
    await source.save({ ...first, savedAt: '2026-10-07T12:30:00.000Z' });
    expect(seen).toEqual([]);
    const next = { ...first, savedAt: '2026-10-07T13:00:00.000Z', isDemo: true };
    await source.save(next);
    expect(seen).toEqual([{ kind: 'saving' }, { kind: 'saved', at: next.savedAt }]);
    expect(await readFolder(root, mine, emptyCache())).toEqual({ ok: true, state: next });
  });

  it('stops saving when the folder was changed underneath it, until told to overwrite', async () => {
    const { root, first, seen, source } = await setup();
    // Another window saves, in the very same millisecond as this session's last save.
    const other = { ...first, isDemo: true };
    await writeFolder(root, other, mine, emptyCache(), { force: true });

    const next = { ...first, savedAt: '2026-10-07T13:00:00.000Z', dataset: { ...first.dataset, teams: [] } };
    await source.save(next);
    expect(seen.at(-1)).toEqual({ kind: 'conflict' });
    expect(await readFolder(root, mine, emptyCache())).toMatchObject({ ok: true, state: { savedAt: other.savedAt } });
    await expect(writeFolder(root, next, mine, { files: {}, manifest: 'what this session last saw' })).rejects.toBeInstanceOf(FolderConflict);

    await source.overwrite();
    expect(seen.at(-1)).toEqual({ kind: 'saved', at: next.savedAt });
    expect(await readFolder(root, mine, emptyCache())).toMatchObject({ ok: true, state: { savedAt: next.savedAt, dataset: { teams: [] } } });
  });
});

describe('copy to GitHub: the note the sync leaves', () => {
  const NOW = Date.parse('2026-12-25T12:00:00Z');
  const withNote = async (note: unknown) => {
    const root = await saved();
    root.files.set(SYNC_STATUS, typeof note === 'string' ? note : JSON.stringify(note));
    return root;
  };

  it('is absent when the folder is not copied to GitHub, and never upsets the fingerprint check', async () => {
    expect(await readSyncStatus(await saved())).toBeNull();
    expect(syncWarning(null, NOW)).toBeNull();
    const root = await withNote({ ok: true, at: '2026-12-25T11:00:00Z', message: 'Sent to GitHub.' });
    expect((await readFolder(root, mine, emptyCache())).ok).toBe(true);
  });

  it('says nothing after a recent success', async () => {
    const status = await readSyncStatus(await withNote({ ok: true, at: '2026-12-25T11:00:00Z', message: 'Sent to GitHub.' }));
    expect(status).toEqual({ ok: true, at: Date.parse('2026-12-25T11:00:00Z'), message: 'Sent to GitHub.' });
    expect(syncWarning(status, NOW)).toBeNull();
  });

  it('passes on the reason for a failure, such as Node.js going missing', async () => {
    const status = await readSyncStatus(await withNote({ ok: false, at: '2026-12-25T11:00:00Z', message: 'Node.js was not found on this computer.' }));
    expect(syncWarning(status, NOW)).toBe('Node.js was not found on this computer.');
  });

  it('warns when the copy has not run for three days, even if its last run worked', async () => {
    const status = await readSyncStatus(await withNote({ ok: true, at: '2026-12-20T11:00:00Z', message: 'Sent to GitHub.' }));
    expect(syncWarning(status, NOW)).toBe('The copy to GitHub has not run for 5 days. The computer may have been off, or the scheduled job may have stopped.');
  });

  it('ignores a note that is not what the sync writes', async () => {
    expect(await readSyncStatus(await withNote('not json'))).toBeNull();
    expect(await readSyncStatus(await withNote({ at: 'x' }))).toBeNull();
    // A date it cannot read is not treated as "long ago".
    const odd = await readSyncStatus(await withNote({ ok: true, at: '25/12/2026', message: '' }));
    expect(odd).toEqual({ ok: true, at: null, message: '' });
    expect(syncWarning(odd, NOW)).toBeNull();
  });
});
