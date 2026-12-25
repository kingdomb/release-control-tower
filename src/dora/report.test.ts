import { describe, expect, it } from 'vitest';
import { generateSeed } from '../data/seed/generate';
import { emptyDataset, type Dataset, type Release } from '../domain/types';
import { deploymentsFromReleases, doraBreakdown, doraReport } from './report';

const NOW = Date.parse('2026-10-07T12:00:00Z'); // a Wednesday; its week began Mon 5 Oct

const live = (releases: Partial<Release>[], over: Partial<Dataset> = {}): Dataset => ({
  ...emptyDataset(),
  teams: [{ id: 't', name: 'Team' }],
  products: [{ id: 'p', name: 'Product', teamId: 't' }],
  environments: [
    { id: 'stg', name: 'Staging/UAT', kind: 'staging-uat' },
    { id: 'prod', name: 'Production', kind: 'prod' },
  ],
  releases: releases.map((r, i) => ({
    id: `r${i + 1}`,
    productId: 'p',
    title: `Release ${i + 1}`,
    environmentId: 'prod',
    status: 'completed',
    changeClass: 'normal',
    startAt: '2026-10-05T14:00:00.000Z',
    endAt: '2026-10-05T16:00:00.000Z',
    ...r,
  })),
  ...over,
});

describe('deployments from releases', () => {
  it('counts only completed Production releases', () => {
    const ds = live([{}, { status: 'approved' }, { environmentId: 'stg' }, { status: 'cancelled' }]);
    expect(deploymentsFromReleases(ds, 'UTC').map((d) => d.id)).toEqual(['r1']);
  });

  it('measures lead time to the end of the release and recovery from it', () => {
    const [d] = deploymentsFromReleases(
      live([{ workStartedAt: '2026-10-03T16:00:00.000Z', failed: true, restoredAt: '2026-10-05T19:30:00.000Z' }]),
      'UTC',
    );
    expect(d).toEqual({ id: 'r1', at: '2026-10-05T16:00:00.000Z', leadTimeHours: 48, failed: true, productId: 'p', restoreHours: 3.5 });
  });

  it('leaves out what was not recorded, or makes no sense', () => {
    const ds = live([{}, { failed: true }, { workStartedAt: '2026-10-06T00:00:00.000Z', restoredAt: '2026-10-05T19:00:00.000Z' }]);
    expect(deploymentsFromReleases(ds, 'UTC')).toEqual([
      { id: 'r1', at: '2026-10-05T16:00:00.000Z', leadTimeHours: null, failed: false, productId: 'p' },
      { id: 'r2', at: '2026-10-05T16:00:00.000Z', leadTimeHours: null, failed: true, productId: 'p' }, // failure still open
      { id: 'r3', at: '2026-10-05T16:00:00.000Z', leadTimeHours: null, failed: false, productId: 'p' }, // work "began" after it finished
    ]);
  });
});

describe('DORA report on a fresh install', () => {
  it('has nothing to show for an empty schedule', () => {
    expect(doraReport(emptyDataset(), 'UTC', NOW)).toEqual({ deployments: [], trackingStart: null, tracked: null, baseline: null, weeks: [] });
  });

  it('tracks from the first recorded deployment, with no baseline until one is set', () => {
    const r = doraReport(live([{ workStartedAt: '2026-10-04T16:00:00.000Z' }]), 'UTC', NOW);
    expect(r.baseline).toBeNull();
    expect(new Date(r.trackingStart!).toISOString()).toBe('2026-10-05T00:00:00.000Z');
    expect(r.tracked).toMatchObject({ weeks: 1, summary: { deployments: 1, frequency: 1, leadTime: 24, failureRate: 0, mttr: null } });
    // The current week is shown because it has a deployment in it.
    expect(r.weeks.map((w) => [new Date(w.start).toISOString().slice(0, 10), w.period, w.deployments])).toEqual([['2026-10-05', 'tracked', 1]]);
  });

  it('ignores a release that has not happened yet, and one not yet completed', () => {
    const r = doraReport(live([{ startAt: '2026-10-09T14:00:00.000Z', endAt: '2026-10-09T16:00:00.000Z' }, { status: 'approved' }]), 'UTC', NOW);
    expect(r.deployments).toEqual([]);
    expect(r.tracked).toBeNull();
  });

  it('compares with entered baseline figures', () => {
    const ds = live([{ failed: true, restoredAt: '2026-10-05T18:00:00.000Z' }, { startAt: '2026-10-06T14:00:00.000Z', endAt: '2026-10-06T15:00:00.000Z' }], {
      dora: { trackingStart: '2026-09-21T00:00:00.000Z', baseline: { frequency: 0.5, leadTimeHours: 240, failureRate: 0.4, mttrHours: 30 } },
    });
    const r = doraReport(ds, 'UTC', NOW);
    expect(r.baseline).toEqual({ source: 'entered', summary: { deployments: 0, failed: 0, frequency: 0.5, leadTime: 240, failureRate: 0.4, mttr: 30 } });
    // Tracking began three weeks ago (two full weeks plus this one, which has data).
    expect(r.tracked).toMatchObject({ weeks: 3, summary: { deployments: 2, failed: 1, failureRate: 0.5, mttr: 2 } });
    expect(r.tracked!.summary.frequency).toBeCloseTo(2 / 3);
    expect(r.weeks.map((w) => w.deployments)).toEqual([0, 0, 2]);
    expect(r.weeks.every((w) => w.period === 'tracked')).toBe(true);
  });

  it('uses history from before the tracking date as the baseline, unless figures were entered', () => {
    const ds = live(
      [{}],
      {
        deployments: [
          { id: 'old-1', at: '2026-09-15T14:00:00.000Z', leadTimeHours: 100, failed: true, restoreHours: 10 },
          { id: 'old-2', at: '2026-09-22T14:00:00.000Z', leadTimeHours: 200, failed: false },
        ],
        dora: { trackingStart: '2026-09-28T00:00:00.000Z', baseline: null },
      },
    );
    const r = doraReport(ds, 'UTC', NOW);
    expect(r.baseline).toMatchObject({ source: 'history', weeks: 2, summary: { deployments: 2, frequency: 1, leadTime: 150, failureRate: 0.5, mttr: 10 } });
    expect(r.weeks.map((w) => w.period)).toEqual(['baseline', 'baseline', 'tracked', 'tracked']);
    const entered = doraReport({ ...ds, dora: { ...ds.dora, baseline: { frequency: 9, leadTimeHours: 1, failureRate: 0, mttrHours: 1 } } }, 'UTC', NOW);
    expect(entered.baseline!.source).toBe('entered');
    expect(entered.weeks.every((w) => w.period === 'tracked')).toBe(true);
  });
});

describe('DORA report on the demo', () => {
  const ds = generateSeed({ anchor: new Date(NOW) });
  const r = doraReport(ds, 'UTC', NOW);

  it('shows 12 baseline weeks of history, then 12 tracked weeks, every metric better', () => {
    expect(r.baseline).toMatchObject({ source: 'history', weeks: 12 });
    expect(r.tracked).toMatchObject({ weeks: 12 });
    expect(r.weeks.map((w) => w.period).join(',')).toBe([...Array(12).fill('baseline'), ...Array(12).fill('tracked')].join(','));
    expect(r.tracked!.summary.frequency).toBeGreaterThan(r.baseline!.summary.frequency);
    expect(r.tracked!.summary.failureRate!).toBeLessThan(r.baseline!.summary.failureRate!);
  });

  it('clearing the demo leaves no mock history behind', () => {
    expect(doraReport(emptyDataset(), 'UTC', NOW).deployments).toEqual([]);
  });
});

describe('DORA by team and by product', () => {
  const two = (): Dataset => ({
    ...live([
      { productId: 'p', workStartedAt: '2026-10-04T16:00:00.000Z' },
      { productId: 'p', failed: true, restoredAt: '2026-10-05T18:00:00.000Z' },
      { productId: 'q', startAt: '2026-10-06T14:00:00.000Z', endAt: '2026-10-06T15:00:00.000Z' },
    ]),
    teams: [
      { id: 't', name: 'Team' },
      { id: 'u', name: 'Other' },
      { id: 'v', name: 'Idle' },
    ],
    products: [
      { id: 'p', name: 'Product', teamId: 't' },
      { id: 'q', name: 'Second', teamId: 'u' },
      { id: 'x', name: 'Unused', teamId: 'v' },
    ],
  });

  it('narrows every figure to one product or one team, over the same periods', () => {
    const ds = two();
    const all = doraReport(ds, 'UTC', NOW);
    const p = doraReport(ds, 'UTC', NOW, { teamId: null, productId: 'p' });
    const u = doraReport(ds, 'UTC', NOW, { teamId: 'u', productId: null });
    expect(all.tracked!.summary).toMatchObject({ deployments: 3, failed: 1 });
    expect(p.tracked!.summary).toMatchObject({ deployments: 2, failed: 1, failureRate: 0.5, leadTime: 24, mttr: 2 });
    expect(u.tracked!.summary).toMatchObject({ deployments: 1, failed: 0, failureRate: 0, mttr: null });
    expect([p.trackingStart, u.trackingStart]).toEqual([all.trackingStart, all.trackingStart]);
    expect(doraReport(ds, 'UTC', NOW, { teamId: 'v', productId: null }).tracked).toBeNull();
  });

  it('does not apply an entered baseline to one team: those figures describe everything', () => {
    const ds = { ...two(), dora: { trackingStart: null, baseline: { frequency: 1, leadTimeHours: 10, failureRate: 0.1, mttrHours: 1 } } };
    expect(doraReport(ds, 'UTC', NOW).baseline?.source).toBe('entered');
    expect(doraReport(ds, 'UTC', NOW, { teamId: 't', productId: null }).baseline).toBeNull();
  });

  it('lists a row for each team or product that has deployments, busiest first', () => {
    const ds = two();
    expect(doraBreakdown(ds, 'UTC', NOW, 'team').map((r) => [r.name, r.tracked?.deployments])).toEqual([
      ['Team', 2],
      ['Other', 1],
    ]);
    expect(doraBreakdown(ds, 'UTC', NOW, 'product').map((r) => [r.id, r.tracked?.deployments])).toEqual([
      ['p', 2],
      ['q', 1],
    ]);
  });

  it('keeps deployments that name no product in a row of their own', () => {
    const ds = { ...two(), deployments: [{ id: 'old', at: '2026-10-06T10:00:00.000Z', leadTimeHours: 5, failed: false }] };
    const rows = doraBreakdown(ds, 'UTC', NOW, 'team');
    expect(rows.at(-1)).toMatchObject({ id: null, name: 'No product recorded', tracked: { deployments: 1 } });
    expect(rows.reduce((n, r) => n + (r.tracked?.deployments ?? 0), 0)).toBe(doraReport(ds, 'UTC', NOW).tracked!.summary.deployments);
  });

  it('the demo splits across its teams, and each has its own before and after', () => {
    const demo = generateSeed({ anchor: new Date(NOW) });
    const rows = doraBreakdown(demo, 'UTC', NOW, 'team');
    expect(rows.length).toBe(15);
    expect(rows.every((r) => r.id !== null && r.baseline !== null && r.tracked !== null)).toBe(true);
    expect(rows.reduce((n, r) => n + r.tracked!.deployments, 0)).toBe(doraReport(demo, 'UTC', NOW).tracked!.summary.deployments);
  });
});
