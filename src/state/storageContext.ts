import { createContext, useContext } from 'react';
import type { StoredState } from '../data/DataSource';
import type { SaveStatus } from '../data/folder/FolderDataSource';
import type { SyncStatus } from '../data/folder/format';

/** Where the schedule is kept, and the controls for changing that. */
export interface Storage {
  /** False in browsers that cannot write to a folder (anything but Chrome, Edge and their relatives). */
  supported: boolean;
  /** The folder in use, or null while data is kept in the browser. */
  folderName: string | null;
  status: SaveStatus | null;
  /** How the last scheduled copy to GitHub went; null when the folder is not copied there. */
  sync: SyncStatus | null;
  /** Choose a folder. An empty one receives `current`; one that already holds a schedule is loaded instead. */
  connect: (current: StoredState) => Promise<void>;
  /** Go back to keeping data in the browser, taking `current` along. The folder is left as it is. */
  disconnect: (current: StoredState) => Promise<void>;
}

export const StorageContext = createContext<Storage | null>(null);

export function useStorage(): Storage {
  const s = useContext(StorageContext);
  if (!s) throw new Error('useStorage must be used inside <StorageRoot>');
  return s;
}
