import { emptyDataset, type Dataset } from '../domain/types';
import { SCHEMA_VERSION, type DataSource, type StoredState } from './DataSource';

const KEY = 'release-control-tower:v1';

/**
 * Phase 1 data source: one JSON document in localStorage. Storage can be unavailable
 * (private windows, blocked site data), so every access is guarded and the app keeps
 * working in memory.
 */
export class LocalDataSource implements DataSource {
  readonly name = 'Browser storage';

  constructor(private readonly storage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> | null = safeLocalStorage()) {}

  async load(): Promise<StoredState | null> {
    try {
      const raw = this.storage?.getItem(KEY);
      if (!raw) return null;
      return migrate(JSON.parse(raw));
    } catch {
      return null;
    }
  }

  async save(state: StoredState): Promise<void> {
    try {
      this.storage?.setItem(KEY, JSON.stringify(state));
    } catch {
      // Quota exceeded or storage blocked: keep running in memory.
    }
  }

  async clear(): Promise<void> {
    try {
      this.storage?.removeItem(KEY);
    } catch {
      // ignore
    }
  }
}

/**
 * Bring stored data up to the current schema. Version 1 had no milestones: a user's own
 * schedule gains an empty list; stored demo data is dropped so the current demo is generated.
 */
export function migrate(parsed: { version?: number; dataset?: unknown; isDemo?: boolean; savedAt?: string } | null): StoredState | null {
  if (!parsed || !parsed.dataset || typeof parsed.dataset !== 'object') return null;
  if (parsed.version === SCHEMA_VERSION) return parsed as StoredState;
  if (parsed.version === 1) {
    if (parsed.isDemo) return null;
    return {
      version: SCHEMA_VERSION,
      dataset: { ...emptyDataset(), ...(parsed.dataset as Partial<Dataset>) },
      isDemo: false,
      savedAt: parsed.savedAt ?? new Date().toISOString(),
    };
  }
  return null;
}

function safeLocalStorage(): Storage | null {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch {
    return null;
  }
}
