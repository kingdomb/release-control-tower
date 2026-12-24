import { describe, expect, it } from 'vitest';
import { emptyDataset } from '../domain/types';
import { SCHEMA_VERSION } from './DataSource';
import { LocalDataSource, migrate } from './LocalDataSource';

const v1 = (isDemo: boolean) => {
  const { milestones, ...dataset } = emptyDataset();
  void milestones;
  return { version: 1, dataset: { ...dataset, teams: [{ id: 't', name: 'Team' }] }, isDemo, savedAt: '2026-10-07T00:00:00.000Z' };
};

describe('stored data migration', () => {
  it('gives a version 1 schedule an empty milestone list and keeps the rest', () => {
    const out = migrate(v1(false))!;
    expect(out.version).toBe(SCHEMA_VERSION);
    expect(out.dataset.milestones).toEqual([]);
    expect(out.dataset.teams).toEqual([{ id: 't', name: 'Team' }]);
  });

  it('drops version 1 demo data so the current demo is generated', () => {
    expect(migrate(v1(true))).toBeNull();
  });

  it('rejects unknown versions and broken documents', () => {
    expect(migrate({ version: 99, dataset: emptyDataset() })).toBeNull();
    expect(migrate({ version: 1 })).toBeNull();
    expect(migrate(null)).toBeNull();
  });

  it('loads through the data source', async () => {
    const store = new Map<string, string>([['release-control-tower:v1', JSON.stringify(v1(false))]]);
    const source = new LocalDataSource({
      getItem: (k) => store.get(k) ?? null,
      setItem: (k, v) => void store.set(k, v),
      removeItem: (k) => void store.delete(k),
    });
    expect((await source.load())!.dataset.milestones).toEqual([]);
  });
});
