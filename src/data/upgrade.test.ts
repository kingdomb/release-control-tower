import { describe, expect, it } from 'vitest';
import { emptyDataset, type Dataset, type Release } from '../domain/types';
import { evaluate } from '../engine/evaluate';
import { milestonePlans } from '../engine/milestones';
import { buildCabAgenda } from '../export/cabAgenda';
import { validateDataset } from './import/parse';
import { deploymentText, isEphemeral, releaseReadiness } from './readiness';
import { generateSeed } from './seed/generate';
import { environmentLanes } from '../views/lanes';
import { upgradeDataset } from './upgrade';

const release = (over: Partial<Release> = {}): Release => ({
  id: 'r1',
  productId: 'p',
  title: 'Orders API 2.4',
  environmentId: 'prod',
  status: 'approved',
  changeClass: 'normal',
  startAt: '2026-10-10T14:00:00.000Z',
  endAt: '2026-10-10T16:00:00.000Z',
  ...over,
});
const data = (releases: Release[], over: Partial<Dataset> = {}): Dataset => ({
  ...emptyDataset(),
  teams: [{ id: 't', name: 'Team' }],
  products: [{ id: 'p', name: 'Product', teamId: 't' }],
  environments: [
    { id: 'stg', name: 'Staging/UAT', kind: 'staging-uat' },
    { id: 'prod', name: 'Production', kind: 'prod' },
  ],
  releases,
  ...over,
});

describe('upgrading earlier data', () => {
  it('turns the old "feature flag" strategy into the feature-flag tick, leaving the strategy to be chosen', () => {
    const old = release({ strategy: 'feature-flag' as never });
    const out = upgradeDataset(data([old, release({ id: 'r2', strategy: 'canary' })]));
    expect(out.releases[0]).toMatchObject({ featureFlag: true });
    expect(out.releases[0]).not.toHaveProperty('strategy');
    expect(out.releases[1]).toEqual(release({ id: 'r2', strategy: 'canary' }));
  });

  it('changes nothing in data that is already current', () => {
    const ds = generateSeed({ anchor: new Date('2026-10-07T12:00:00Z') });
    expect(upgradeDataset(ds)).toEqual(ds);
  });

  it('is applied to an imported backup, which then passes validation', () => {
    const backup = data([release({ strategy: 'feature-flag' as never })]);
    const checked = validateDataset(backup);
    expect(checked.kind).toBe('dataset');
    if (checked.kind === 'dataset') {
      expect(checked.errors).toEqual([]);
      expect(checked.dataset.releases[0]).toMatchObject({ featureFlag: true });
      expect(checked.dataset.releases[0]).not.toHaveProperty('strategy');
    }
  });

  it('fills in what an older file never had', () => {
    const { gates, readinessReviews, ...older } = data([release()]);
    void gates;
    void readinessReviews;
    const out = upgradeDataset(older);
    expect(out.gates).toEqual([]);
    expect(out.readinessReviews).toEqual([]);
  });
});

describe('feature flag', () => {
  it('is said alongside the strategy, with its name when given', () => {
    expect(deploymentText(release())).toBeNull();
    expect(deploymentText(release({ strategy: 'blue-green' }))).toBe('Blue/green');
    expect(deploymentText(release({ strategy: 'blue-green', featureFlag: true }))).toBe('Blue/green, behind a feature flag');
    expect(deploymentText(release({ strategy: 'canary', featureFlag: true, featureFlagName: ' new-checkout ' }))).toBe('Canary, behind a feature flag (new-checkout)');
    expect(deploymentText(release({ featureFlag: true }))).toBe('Behind a feature flag');
  });

  it('is optional: leaving it blank raises nothing, and it does not stand in for a strategy', () => {
    const lines = (r: Release) => {
      const ds = data([r]);
      const conflicts = evaluate(ds, { timeZone: 'UTC', withSuggestions: false });
      const item = releaseReadiness(ds, r, conflicts, milestonePlans(ds, { timeZone: 'UTC' })).items.find((i) => i.key === 'strategy')!;
      return [item.light, item.text];
    };
    expect(lines(release({ strategy: 'rolling' }))).toEqual(['ok', 'Rolling']);
    expect(lines(release({ strategy: 'rolling', featureFlag: true }))).toEqual(['ok', 'Rolling, behind a feature flag']);
    expect(lines(release({ featureFlag: true }))).toEqual(['warn', 'Behind a feature flag; strategy not recorded']);
    const flagged = data([release({ strategy: 'rolling' })]);
    const plain = evaluate(flagged, { timeZone: 'UTC', withSuggestions: false });
    const withFlag = evaluate(data([release({ strategy: 'rolling', featureFlag: true })]), { timeZone: 'UTC', withSuggestions: false });
    expect(withFlag.map((c) => c.rule)).toEqual(plain.map((c) => c.rule));
  });
});

describe('ephemeral environment', () => {
  it('comes from the environment or from the release, and never applies to Production', () => {
    const ds = data([]);
    const eph = { ...ds, environments: ds.environments.map((e) => ({ ...e, ephemeral: true })) };
    expect(isEphemeral(ds, release({ environmentId: 'stg' }))).toBe(false);
    expect(isEphemeral(ds, release({ environmentId: 'stg', ephemeral: true }))).toBe(true);
    expect(isEphemeral(eph, release({ environmentId: 'stg' }))).toBe(true);
    expect(isEphemeral(eph, release({ environmentId: 'prod', ephemeral: true }))).toBe(false);
  });

  it('keeps bookings drawn on an ephemeral environment: only the clash check leaves them out', () => {
    const booking = { id: 'b1', environmentId: 'stg', title: 'Regression', owner: 'QA', startAt: '2026-10-10T09:00:00.000Z', endAt: '2026-10-10T18:00:00.000Z' };
    const r = release({ environmentId: 'stg' });
    const shared = data([r], { bookings: [booking] });
    const eph = { ...shared, environments: shared.environments.map((e) => (e.id === 'stg' ? { ...e, ephemeral: true } : e)) };
    const drawn = (ds: Dataset) => environmentLanes(ds, ds.releases, [], 'UTC').items.filter((i) => i.booking).map((i) => i.id);
    const clashes = (ds: Dataset) => evaluate(ds, { timeZone: 'UTC', withSuggestions: false }).filter((c) => c.rule === 'environment-double-booking').length;
    expect([drawn(shared), clashes(shared)]).toEqual([['b1'], 1]);
    expect([drawn(eph), clashes(eph)]).toEqual([['b1'], 0]);
  });

  it('is named on the CAB agenda', () => {
    const r = release({ environmentId: 'stg', ephemeral: true, strategy: 'rolling', featureFlag: true });
    const ds = data([r]);
    const agenda = buildCabAgenda(ds, [], Date.parse('2026-10-05T00:00:00Z'), 'UTC');
    const row = [...agenda.changes.normal, ...agenda.changes.standard, ...agenda.changes.emergency].find((c) => c.release.id === 'r1')!;
    expect(row.environment).toBe('Staging/UAT (its own temporary copy)');
    expect(row.strategy).toBe('Rolling, behind a feature flag');
  });

  it('the demo has some of each, and none of them hides a planted conflict', () => {
    const ds = generateSeed({ anchor: new Date('2026-10-07T12:00:00Z') });
    expect(ds.releases.some((r) => r.featureFlag)).toBe(true);
    expect(ds.releases.some((r) => r.ephemeral)).toBe(true);
    expect(ds.releases.filter((r) => r.ephemeral).every((r) => r.environmentId === 'env-dev')).toBe(true);
    const stripped = { ...ds, releases: ds.releases.map(({ ephemeral: _e, ...r }) => (void _e, r as Release)) };
    const ids = (d: Dataset) => evaluate(d, { timeZone: 'UTC', withSuggestions: false }).map((c) => c.id).sort();
    expect(ids(stripped)).toEqual(ids(ds));
  });
});
