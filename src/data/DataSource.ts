import type { Dataset } from '../domain/types';

/**
 * 2: datasets gained `milestones` and releases an optional `milestoneId`.
 * 3: datasets gained `deployments` and `dora`; releases gained outcome fields.
 * 7: feature flag became its own field instead of a deployment strategy; environments and releases can be ephemeral.
 * 6: datasets gained `gates` and `readinessReviews`; releases gained strategy, gate results and review fields.
 * 5: datasets gained `uatJourneys`; releases gained UAT sign-off fields.
 * 4: datasets gained `settings` (working time); windows an optional `seriesId`; deployments an optional `productId`.
 */
export const SCHEMA_VERSION = 7;

export interface StoredState {
  version: typeof SCHEMA_VERSION;
  dataset: Dataset;
  /** True while the synthetic seed is loaded (drives the demo banner). */
  isDemo: boolean;
  savedAt: string;
}

/**
 * All persistence goes through this interface.
 * Phase 1: LocalDataSource (browser storage). Phase 2: a Supabase implementation with the
 * same shape, where `subscribe` delivers changes pushed by webhook-driven Edge Functions.
 */
export interface DataSource {
  readonly name: string;
  load(): Promise<StoredState | null>;
  save(state: StoredState): Promise<void>;
  clear(): Promise<void>;
  /** Optional push channel for remote changes. Returns an unsubscribe function. */
  subscribe?(onChange: (state: StoredState) => void): () => void;
}
