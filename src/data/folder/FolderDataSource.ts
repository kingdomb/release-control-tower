import type { DataSource, StoredState } from '../DataSource';
import { FolderConflict, writeFolder, type Dir, type FolderCache, type Sealer } from './format';

export type SaveStatus =
  | { kind: 'saved'; at: string }
  | { kind: 'saving' }
  /** The folder was changed by another window or by hand since this session read it. Saving is paused. */
  | { kind: 'conflict' }
  | { kind: 'error'; message: string };

const fingerprint = (s: StoredState) => JSON.stringify([s.isDemo, s.dataset]);

/**
 * Keeps the schedule in a folder on disk. The folder has already been read and checked by the
 * time this is created, so `load` just hands that state over. Saves run one at a time; while
 * one is in flight only the newest pending state is kept.
 */
export class FolderDataSource implements DataSource {
  readonly name: string;
  private pending: StoredState | null = null;
  private latest: StoredState;
  private saved: string;
  private running = false;
  private paused = false;

  constructor(
    readonly root: Dir,
    private readonly sealer: Sealer | null,
    private readonly initial: StoredState,
    private readonly cache: FolderCache,
    private readonly onStatus: (status: SaveStatus) => void,
  ) {
    this.name = `Folder "${root.name}"`;
    this.latest = initial;
    this.saved = fingerprint(initial);
  }

  async load(): Promise<StoredState> {
    return this.initial;
  }

  async save(state: StoredState): Promise<void> {
    this.latest = state;
    // Opening the app changes nothing, so it writes nothing.
    if (fingerprint(state) === this.saved && !this.pending) return;
    this.pending = state;
    if (!this.paused) await this.drain(false);
  }

  /** After a conflict: write this session's data over whatever is in the folder. */
  async overwrite(): Promise<void> {
    this.paused = false;
    this.pending = this.latest;
    await this.drain(true);
  }

  private async drain(force: boolean): Promise<void> {
    if (this.running) return;
    this.running = true;
    try {
      while (this.pending) {
        const state = this.pending;
        this.pending = null;
        this.onStatus({ kind: 'saving' });
        await writeFolder(this.root, state, this.sealer, this.cache, { force });
        this.saved = fingerprint(state);
        this.onStatus({ kind: 'saved', at: state.savedAt });
      }
    } catch (e) {
      if (e instanceof FolderConflict) {
        this.paused = true;
        this.onStatus({ kind: 'conflict' });
      } else {
        this.onStatus({ kind: 'error', message: e instanceof Error ? e.message : String(e) });
      }
    } finally {
      this.running = false;
    }
  }

  /** Nothing to clear: an empty schedule is saved like any other. */
  async clear(): Promise<void> {}
}
