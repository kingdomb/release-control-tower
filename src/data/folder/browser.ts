import type { Dir, Sealer } from './format';

/**
 * The browser side of folder storage: turning a folder the user picked into a `Dir`, remembering
 * that folder between visits, and holding the key that seals what is saved.
 *
 * Needs the File System Access API (Chrome, Edge and other Chromium browsers).
 */

/** The parts of the File System Access API that TypeScript's DOM types do not include yet. */
type DirHandle = FileSystemDirectoryHandle & {
  keys(): AsyncIterable<string>;
  queryPermission(opts: { mode: 'readwrite' }): Promise<PermissionState>;
  requestPermission(opts: { mode: 'readwrite' }): Promise<PermissionState>;
};
type Picker = (opts: { mode: 'readwrite'; id?: string }) => Promise<FileSystemDirectoryHandle>;

const notFound = (e: unknown) => e instanceof DOMException && (e.name === 'NotFoundError' || e.name === 'TypeMismatchError');

export function handleDir(handle: FileSystemDirectoryHandle): Dir {
  return {
    name: handle.name,
    async dir(name, create) {
      try {
        return handleDir(await handle.getDirectoryHandle(name, { create: !!create }));
      } catch (e) {
        if (notFound(e)) return null;
        throw e;
      }
    },
    async read(name) {
      try {
        return await (await (await handle.getFileHandle(name)).getFile()).text();
      } catch (e) {
        if (notFound(e)) return null;
        throw e;
      }
    },
    async write(name, text) {
      // Written to a temporary file and swapped in on close, so a file is never half-written.
      const writable = await (await handle.getFileHandle(name, { create: true })).createWritable();
      await writable.write(text);
      await writable.close();
    },
    async remove(name) {
      try {
        await handle.removeEntry(name);
      } catch (e) {
        if (!notFound(e)) throw e;
      }
    },
    async list() {
      const names: string[] = [];
      for await (const name of (handle as DirHandle).keys()) names.push(name);
      return names;
    },
  };
}

export const folderStorageSupported = () => typeof window !== 'undefined' && typeof (window as unknown as { showDirectoryPicker?: Picker }).showDirectoryPicker === 'function';

/** Ask the user to choose a folder. Null if they cancel. */
export async function pickFolder(): Promise<FileSystemDirectoryHandle | null> {
  try {
    return await (window as unknown as { showDirectoryPicker: Picker }).showDirectoryPicker({ mode: 'readwrite', id: 'release-control-tower' });
  } catch (e) {
    if (e instanceof DOMException && e.name === 'AbortError') return null;
    throw e;
  }
}

/** Whether the page may read and write the folder right now. Asking needs a click, so `ask` is only set from one. */
export async function hasAccess(handle: FileSystemDirectoryHandle, ask: boolean): Promise<boolean> {
  const h = handle as DirHandle;
  // A folder inside the browser's own private file system never needs permission, and some
  // browsers misbehave when asked about one.
  if (await privatePathOf(handle)) return true;
  if (typeof h.queryPermission !== 'function') return true;
  if ((await h.queryPermission({ mode: 'readwrite' })) === 'granted') return true;
  return ask ? (await h.requestPermission({ mode: 'readwrite' })) === 'granted' : false;
}

// ---- A tiny key-value store in IndexedDB. Unlike localStorage it can hold a folder handle and a crypto key. ----

const DB = 'release-control-tower';
const STORE = 'kv';

function db(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open(DB, 1);
    open.onupgradeneeded = () => open.result.createObjectStore(STORE);
    open.onsuccess = () => resolve(open.result);
    open.onerror = () => reject(open.error);
  });
}

async function kv<T>(mode: IDBTransactionMode, run: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const database = await db();
  try {
    return await new Promise<T>((resolve, reject) => {
      const request = run(database.transaction(STORE, mode).objectStore(STORE));
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  } finally {
    database.close();
  }
}

const FOLDER_KEY = 'folder';
const SEAL_KEY = 'seal';

/**
 * A folder inside the browser's own private file system is remembered by its path and looked
 * up again, not stored as a handle: it needs no permission, and it keeps automated tests (which
 * use such a folder in place of the native picker) clear of a browser bug with stored handles.
 */
type Remembered = FileSystemDirectoryHandle | { privatePath: string[] };

async function privatePathOf(handle: FileSystemDirectoryHandle): Promise<string[] | null> {
  try {
    const own = await navigator.storage?.getDirectory?.();
    return own ? await own.resolve(handle) : null;
  } catch {
    return null;
  }
}

export const rememberedFolder = async (): Promise<FileSystemDirectoryHandle | null> => {
  try {
    const stored = (await kv<unknown>('readonly', (s) => s.get(FOLDER_KEY))) as Remembered | undefined;
    if (!stored) return null;
    if (!('privatePath' in stored)) return stored;
    let dir = await navigator.storage.getDirectory();
    for (const part of stored.privatePath) dir = await dir.getDirectoryHandle(part);
    return dir;
  } catch {
    return null;
  }
};
export const rememberFolder = async (handle: FileSystemDirectoryHandle) => {
  const privatePath = await privatePathOf(handle);
  const value: Remembered = privatePath ? { privatePath } : handle;
  await kv('readwrite', (s) => s.put(value, FOLDER_KEY));
};
export const forgetFolder = () => kv('readwrite', (s) => s.delete(FOLDER_KEY));

interface StoredSeal {
  id: string;
  key: CryptoKey;
}

const hex = (bytes: ArrayBuffer) => [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, '0')).join('');

/**
 * This browser's sealing key, made on first use. It is created as non-extractable: the page can
 * sign with it but can never read it out, so it cannot be copied into a file or another program.
 */
export async function browserSealer(): Promise<Sealer | null> {
  try {
    let stored = (await kv<unknown>('readonly', (s) => s.get(SEAL_KEY))) as StoredSeal | undefined;
    if (!stored) {
      const key = await crypto.subtle.generateKey({ name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
      stored = { id: hex(crypto.getRandomValues(new Uint8Array(8)).buffer), key };
      await kv('readwrite', (s) => s.put(stored, SEAL_KEY));
    }
    const { id, key } = stored;
    return { id, sign: async (text) => hex(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(text))) };
  } catch {
    // No IndexedDB or no Web Crypto (very old or locked-down browsers): fingerprints still work, sealing does not.
    return null;
  }
}
