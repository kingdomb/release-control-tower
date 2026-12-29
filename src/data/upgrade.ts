import { defaultSettings, emptyDataset, type Dataset, type Release } from '../domain/types';

/**
 * Bring a dataset written by any earlier version up to the current shape. Used wherever data
 * comes in from outside the running app: browser storage, a data folder, an imported file.
 * Safe to run on current data: it changes nothing that is already right.
 */
export function upgradeDataset(input: Partial<Dataset>): Dataset {
  const ds: Dataset = { ...emptyDataset(), ...input };
  if (!ds.settings?.workingTime) ds.settings = defaultSettings();
  return {
    ...ds,
    releases: ds.releases.map((r) => {
      // "Feature flag" used to be one of the deployment strategies. It is now its own tick,
      // because a change can be deployed blue/green and sit behind a flag at the same time.
      if ((r.strategy as string | undefined) !== 'feature-flag') return r;
      const { strategy: _old, ...rest } = r;
      void _old;
      return { ...rest, featureFlag: true } as Release;
    }),
  };
}
