import { emptyDataset, type Dataset } from '../../domain/types';
import { SCHEMA_VERSION, type StoredState } from '../DataSource';
import { validateDataset } from '../import/parse';
import { upgradeDataset } from '../upgrade';

/**
 * How a schedule is laid out in a folder on disk, and how tampering is detected.
 *
 *   manifest.json                 what was saved, a fingerprint of every file, and a seal
 *   READ-ME.txt                   tells a person who finds the folder not to edit it
 *   schedule/    releases, dependencies, change requests
 *   setup/       teams, products, environments, configuration items, settings
 *   guardrails/  windows, bookings
 *   milestones/  milestones
 *   uat/         user acceptance testing journeys and their results
 *   readiness/   release gates, and the record of go/no-go decisions
 *   dora/        deployment history, baseline settings
 *   backups/     one full copy per day, newest 14 kept
 *
 * Protection. A web page cannot lock a file, so it cannot stop someone editing one. It can
 * notice. The manifest holds the SHA-256 fingerprint of every data file, and the manifest's
 * own contents are sealed with a key that never leaves the browser that saved it. Change a
 * file and its fingerprint no longer matches; change the fingerprint too and the seal no
 * longer matches. Either way the folder is not loaded until a person decides what to do.
 *
 * Everything here works on the small `Dir` interface, so it runs the same over a real folder,
 * the browser's private file system, or an in-memory fake in tests.
 */
export interface Dir {
  readonly name: string;
  /** A sub-folder; created when `create` is set, otherwise null if it does not exist. */
  dir(name: string, create?: boolean): Promise<Dir | null>;
  read(name: string): Promise<string | null>;
  write(name: string, text: string): Promise<void>;
  remove(name: string): Promise<void>;
  /** File names directly in this folder. */
  list(): Promise<string[]>;
}

/** Signs text with a key only this browser holds. `id` says which key, never the key itself. */
export interface Sealer {
  id: string;
  sign(text: string): Promise<string>;
}

export const FOLDER_FORMAT = 1;
export const MANIFEST = 'manifest.json';
export const README = 'READ-ME.txt';
export const BACKUPS = 'backups';
export const BACKUPS_KEPT = 14;

/** Every data file, as [sub-folder, file, the part of the dataset it holds]. */
export const FILES: [string, string, keyof Dataset][] = [
  ['schedule', 'releases.json', 'releases'],
  ['schedule', 'dependencies.json', 'dependencies'],
  ['schedule', 'change-requests.json', 'changeRequests'],
  ['setup', 'teams.json', 'teams'],
  ['setup', 'products.json', 'products'],
  ['setup', 'environments.json', 'environments'],
  ['setup', 'config-items.json', 'configItems'],
  ['setup', 'settings.json', 'settings'],
  ['guardrails', 'windows.json', 'windows'],
  ['guardrails', 'bookings.json', 'bookings'],
  ['milestones', 'milestones.json', 'milestones'],
  ['uat', 'journeys.json', 'uatJourneys'],
  ['readiness', 'gates.json', 'gates'],
  ['readiness', 'reviews.json', 'readinessReviews'],
  ['dora', 'deployments.json', 'deployments'],
  ['dora', 'settings.json', 'dora'],
];

export const pathOf = (sub: string, file: string) => `${sub}/${file}`;

export interface Manifest {
  app: 'release-control-tower';
  format: number;
  schema: number;
  isDemo: boolean;
  savedAt: string;
  /** SHA-256 of each data file, by path. */
  files: Record<string, string>;
  /** Which browser key sealed this, and the seal. Null when saved without one. */
  sealedBy: string | null;
  seal: string | null;
}

const READ_ME = `Release Control Tower data folder
=================================

This folder is written by the Release Control Tower app. Please do not edit,
rename, move or delete anything in it by hand.

Every file here has a fingerprint recorded in manifest.json, and the manifest
is sealed. If a file is changed outside the app, the app will notice the next
time it opens, refuse to load the changed data, and offer to restore the most
recent backup from the "backups" folder.

To change your schedule, use the app. To move it to another computer, copy
this whole folder, or use Set up > Your data > Download all data in the app.
`;

export async function sha256(text: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** The exact text that is sealed: everything in the manifest except the seal itself. */
const sealText = (m: Omit<Manifest, 'seal'>) =>
  JSON.stringify([m.app, m.format, m.schema, m.isDemo, m.savedAt, m.sealedBy, Object.keys(m.files).sort().map((k) => [k, m.files[k]])]);

const serialize = (value: unknown) => `${JSON.stringify(value, null, 2)}\n`;

/** What was last written or read, so a save writes only the files that changed. */
export interface FolderCache {
  files: Record<string, string>;
  /** The manifest exactly as this session last read or wrote it; null before either. */
  manifest: string | null;
}
export const emptyCache = (): FolderCache => ({ files: {}, manifest: null });

export class FolderConflict extends Error {
  constructor() {
    super('The folder was changed by something else since it was last read.');
    this.name = 'FolderConflict';
  }
}

/**
 * Write the state into the folder: changed data files first, then the day's backup, and the
 * manifest last, so a save that is cut short leaves the old manifest and is caught as a
 * mismatch rather than believed.
 * Throws FolderConflict if the manifest on disk is not the one this session last saw.
 */
export async function writeFolder(root: Dir, state: StoredState, sealer: Sealer | null, cache: FolderCache, opts: { force?: boolean } = {}): Promise<void> {
  // Any difference at all in the manifest means something else has written to the folder.
  if (cache.manifest !== null && !opts.force && (await root.read(MANIFEST)) !== cache.manifest) throw new FolderConflict();

  const files: Record<string, string> = {};
  for (const [sub, file, key] of FILES) {
    const text = serialize(state.dataset[key]);
    const path = pathOf(sub, file);
    files[path] = await sha256(text);
    if (cache.files[path] !== files[path] || opts.force) await (await root.dir(sub, true))!.write(file, text);
  }

  const unsealed: Omit<Manifest, 'seal'> = {
    app: 'release-control-tower',
    format: FOLDER_FORMAT,
    schema: SCHEMA_VERSION,
    isDemo: state.isDemo,
    savedAt: state.savedAt,
    files,
    sealedBy: sealer?.id ?? null,
  };
  const manifest: Manifest = { ...unsealed, seal: sealer ? await sealer.sign(sealText(unsealed)) : null };
  // The dated copy goes in before the manifest. If a save is cut short after this point, the
  // manifest no longer matches the files, the app says so on the next open, and the copy it
  // offers to restore is this latest state rather than the one before it.
  await writeBackup(root, state, sealer);
  if ((await root.read(README)) !== READ_ME) await root.write(README, READ_ME);
  const manifestText = serialize(manifest);
  await root.write(MANIFEST, manifestText);

  cache.files = files;
  cache.manifest = manifestText;
}

function parseManifest(text: string | null): Manifest | null {
  if (!text) return null;
  try {
    const m = JSON.parse(text) as Manifest;
    return m && m.app === 'release-control-tower' && typeof m.files === 'object' && m.files !== null && typeof m.savedAt === 'string' ? m : null;
  } catch {
    return null;
  }
}

export type FolderProblem =
  /** No manifest: an empty or unrelated folder. */
  | { kind: 'empty' }
  /** Saved by a newer version of the app than this one. */
  | { kind: 'newer'; format: number }
  /** Files do not match their fingerprints, are missing, or the manifest's seal is wrong. */
  | { kind: 'changed'; files: string[]; manifestAltered: boolean }
  /** Fingerprints match, but the seal is from another browser (or absent), so it cannot be proved untouched. */
  | { kind: 'unverified' };

export type FolderRead = { ok: true; state: StoredState } | { ok: false; problem: FolderProblem };

const parseJson = (text: string | null): unknown => {
  if (text === null) return undefined;
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
};

/** Read the folder and check it. Loads nothing that fails a check. */
export async function readFolder(root: Dir, sealer: Sealer | null, cache: FolderCache): Promise<FolderRead> {
  const manifestText = await root.read(MANIFEST);
  if (manifestText === null) return { ok: false, problem: { kind: 'empty' } };
  const manifest = parseManifest(manifestText);
  if (!manifest) return { ok: false, problem: { kind: 'changed', files: [MANIFEST], manifestAltered: true } };
  if (manifest.format > FOLDER_FORMAT || manifest.schema > SCHEMA_VERSION) return { ok: false, problem: { kind: 'newer', format: manifest.format } };

  const dataset: Record<string, unknown> = { ...emptyDataset() };
  const bad: string[] = [];
  const seen: Record<string, string> = {};
  for (const [sub, file, key] of FILES) {
    const path = pathOf(sub, file);
    const text = await (await root.dir(sub))?.read(file);
    // A folder saved by an older version has no file for a part added since: that part is empty.
    if (text == null && manifest.files[path] === undefined) continue;
    const value = parseJson(text ?? null);
    if (text == null || value === undefined || (await sha256(text)) !== manifest.files[path]) {
      bad.push(path);
      continue;
    }
    seen[path] = manifest.files[path]!;
    dataset[key] = value;
  }

  const { seal, ...unsealed } = manifest;
  const mine = !!sealer && manifest.sealedBy === sealer.id;
  const manifestAltered = mine && (await sealer.sign(sealText(unsealed))) !== seal;
  if (bad.length || manifestAltered) return { ok: false, problem: { kind: 'changed', files: bad, manifestAltered } };
  if (!mine) return { ok: false, problem: { kind: 'unverified' } };

  cache.files = seen;
  cache.manifest = manifestText;
  // A folder written by an earlier version is brought up to date as it is read.
  return { ok: true, state: { version: SCHEMA_VERSION, dataset: upgradeDataset(dataset as Partial<Dataset>), isDemo: manifest.isDemo, savedAt: manifest.savedAt } };
}

/**
 * Load the folder as it stands, for a person who has chosen to trust it: after files were
 * edited by hand, or when it comes from another browser. Whatever is readable is passed through
 * the same checks as an imported file, so broken records are dropped and reported, not loaded.
 */
export async function readFolderUnchecked(root: Dir): Promise<{ state: StoredState; errors: string[] } | null> {
  const manifest = parseManifest(await root.read(MANIFEST));
  const input: Record<string, unknown> = {};
  const errors: string[] = [];
  for (const [sub, file, key] of FILES) {
    const text = await (await root.dir(sub))?.read(file);
    if (text == null) continue;
    const value = parseJson(text);
    if (value === undefined) errors.push(`${pathOf(sub, file)} is not valid JSON and was skipped.`);
    else if (key !== 'dora' && key !== 'settings' && !Array.isArray(value)) errors.push(`${pathOf(sub, file)} should hold a list and was skipped.`);
    else input[key] = value;
  }
  const checked = validateDataset(upgradeDataset(input as Partial<Dataset>));
  if (checked.kind !== 'dataset') return null;
  return {
    state: { version: SCHEMA_VERSION, dataset: checked.dataset, isDemo: manifest?.isDemo ?? false, savedAt: new Date().toISOString() },
    errors: [...errors, ...checked.errors],
  };
}

interface Backup {
  /** SHA-256 of the state as JSON, and the seal over that fingerprint. */
  checksum: string;
  sealedBy: string | null;
  seal: string | null;
  state: StoredState;
}

const backupName = (savedAt: string) => `${savedAt.slice(0, 10)}.json`;

/** One full copy per day (the latest save of the day), keeping the newest BACKUPS_KEPT. */
async function writeBackup(root: Dir, state: StoredState, sealer: Sealer | null): Promise<void> {
  const dir = (await root.dir(BACKUPS, true))!;
  const checksum = await sha256(JSON.stringify(state));
  const backup: Backup = { checksum, sealedBy: sealer?.id ?? null, seal: sealer ? await sealer.sign(checksum) : null, state };
  await dir.write(backupName(state.savedAt), serialize(backup));
  const old = (await dir.list()).filter((n) => /^\d{4}-\d\d-\d\d\.json$/.test(n)).sort().reverse().slice(BACKUPS_KEPT);
  for (const name of old) await dir.remove(name);
}

export interface BackupInfo {
  name: string;
  savedAt: string;
  releases: number;
}

/**
 * The newest backup that is itself intact: its contents match its fingerprint and, when it was
 * sealed by this browser, its seal.
 */
export async function latestBackup(root: Dir, sealer: Sealer | null): Promise<{ info: BackupInfo; state: StoredState } | null> {
  const dir = await root.dir(BACKUPS);
  if (!dir) return null;
  const names = (await dir.list()).filter((n) => /^\d{4}-\d\d-\d\d\.json$/.test(n)).sort().reverse();
  for (const name of names) {
    const backup = parseJson(await dir.read(name)) as Backup | undefined;
    if (!backup?.state?.dataset || typeof backup.checksum !== 'string') continue;
    if ((await sha256(JSON.stringify(backup.state))) !== backup.checksum) continue;
    if (sealer && backup.sealedBy === sealer.id && (await sealer.sign(backup.checksum)) !== backup.seal) continue;
    const dataset = { ...emptyDataset(), ...backup.state.dataset };
    return {
      info: { name, savedAt: backup.state.savedAt, releases: dataset.releases.length },
      state: { ...backup.state, version: SCHEMA_VERSION, dataset },
    };
  }
  return null;
}

/**
 * How the last copy to GitHub went. The sync program (a separate, scheduled job) leaves this
 * note in the data folder so the app can warn when that job is failing or has stopped running.
 * Null when the folder is not copied to GitHub at all.
 */
export interface SyncStatus {
  ok: boolean;
  /** When the sync last ran; null if the note does not say. */
  at: number | null;
  message: string;
}
export const SYNC_STATUS = '.sync-status.json';
/** A copy that has not run for this long is reported, even if its last run succeeded. */
export const SYNC_STALE_MS = 3 * 24 * 60 * 60 * 1000;

export async function readSyncStatus(root: Dir): Promise<SyncStatus | null> {
  const note = parseJson(await root.read(SYNC_STATUS)) as { ok?: unknown; at?: unknown; message?: unknown } | undefined;
  if (!note || typeof note !== 'object' || typeof note.ok !== 'boolean') return null;
  const at = typeof note.at === 'string' ? Date.parse(note.at) : NaN;
  return { ok: note.ok, at: Number.isNaN(at) ? null : at, message: typeof note.message === 'string' ? note.message : '' };
}

/** What, if anything, a person needs to be told about the copy to GitHub. */
export function syncWarning(status: SyncStatus | null, now: number): string | null {
  if (!status) return null;
  if (!status.ok) return status.message || 'The last copy to GitHub failed.';
  if (status.at !== null && now - status.at > SYNC_STALE_MS) {
    return `The copy to GitHub has not run for ${Math.floor((now - status.at) / (24 * 60 * 60 * 1000))} days. The computer may have been off, or the scheduled job may have stopped.`;
  }
  return null;
}

/** A folder held in memory, for tests. */
export function memoryDir(name = 'memory'): Dir & { files: Map<string, string>; dirs: Map<string, ReturnType<typeof memoryDir>> } {
  const files = new Map<string, string>();
  const dirs = new Map<string, ReturnType<typeof memoryDir>>();
  return {
    name,
    files,
    dirs,
    async dir(sub, create) {
      if (!dirs.has(sub) && create) dirs.set(sub, memoryDir(sub));
      return dirs.get(sub) ?? null;
    },
    read: async (file) => files.get(file) ?? null,
    write: async (file, text) => void files.set(file, text),
    remove: async (file) => void files.delete(file),
    list: async () => [...files.keys()],
  };
}
