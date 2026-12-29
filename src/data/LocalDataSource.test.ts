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

  it('gives a version 2 schedule empty deployment history and DORA settings', () => {
    const { deployments, dora, ...dataset } = emptyDataset();
    void deployments;
    void dora;
    const out = migrate({ version: 2, dataset: { ...dataset, milestones: [{ id: 'm', name: 'M', dueAt: '2026-10-07T00:00:00.000Z' }] }, isDemo: false })!;
    expect(out.version).toBe(SCHEMA_VERSION);
    expect(out.dataset.deployments).toEqual([]);
    expect(out.dataset.dora).toEqual({ trackingStart: null, baseline: null });
    expect(out.dataset.milestones).toHaveLength(1);
    expect(migrate({ version: 2, dataset, isDemo: true })).toBeNull();
  });

  it('gives a version 3 schedule default settings (working time off)', () => {
    const { settings, ...dataset } = emptyDataset();
    void settings;
    const out = migrate({ version: 3, dataset, isDemo: false })!;
    expect(out.version).toBe(SCHEMA_VERSION);
    expect(out.dataset.settings).toEqual({ workingTime: { enabled: false, days: [1, 2, 3, 4, 5], startHour: 9, endHour: 17 } });
  });

  it('gives a version 4 schedule an empty UAT list', () => {
    const { uatJourneys, ...dataset } = emptyDataset();
    void uatJourneys;
    const out = migrate({ version: 4, dataset, isDemo: false })!;
    expect(out.version).toBe(SCHEMA_VERSION);
    expect(out.dataset.uatJourneys).toEqual([]);
  });

  it('gives a version 5 schedule empty gates and no readiness decisions', () => {
    const { gates, readinessReviews, ...dataset } = emptyDataset();
    void gates;
    void readinessReviews;
    const out = migrate({ version: 5, dataset, isDemo: false })!;
    expect(out.version).toBe(SCHEMA_VERSION);
    expect(out.dataset.gates).toEqual([]);
    expect(out.dataset.readinessReviews).toEqual([]);
  });

  it('moves a version 6 "feature flag" strategy to the feature-flag tick', () => {
    const dataset = {
      ...emptyDataset(),
      releases: [{ id: 'r', productId: 'p', title: 'T', environmentId: 'e', status: 'planned', changeClass: 'normal', startAt: '2026-10-07T10:00:00.000Z', endAt: '2026-10-07T11:00:00.000Z', strategy: 'feature-flag' }],
    };
    const out = migrate({ version: 6, dataset, isDemo: false })!;
    expect(out.version).toBe(SCHEMA_VERSION);
    expect(out.dataset.releases[0]).toMatchObject({ featureFlag: true });
    expect(out.dataset.releases[0]).not.toHaveProperty('strategy');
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
