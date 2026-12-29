import { describe, expect, it } from 'vitest';
import { emptyDataset, type Dataset, type Release } from '../domain/types';
import { evaluate } from '../engine/evaluate';
import { milestonePlans } from '../engine/milestones';
import { buildCabAgenda } from '../export/cabAgenda';
import { gateStatus, gateText, needsGates, needsReview, readinessReleases, releaseReadiness, reviewDueAt } from './readiness';
import { roundsOf } from './rounds';
import { generateSeed, GATE_GAP, UAT_GAP } from './seed/generate';

const release = (over: Partial<Release> = {}): Release => ({
  id: 'r1',
  productId: 'p',
  title: 'Orders API 2.4',
  environmentId: 'prod',
  status: 'approved',
  changeClass: 'normal',
  startAt: '2026-10-10T14:00:00.000Z',
  endAt: '2026-10-10T16:00:00.000Z',
  uatNotNeeded: true,
  strategy: 'blue-green',
  ...over,
});
const GATES = [
  { id: 'a11y', name: 'Accessibility', description: '' },
  { id: 'sec', name: 'Security scan', description: '' },
];
const data = (releases: Release[], gates = GATES): Dataset => ({
  ...emptyDataset(),
  teams: [{ id: 't', name: 'Team' }],
  products: [{ id: 'p', name: 'Product', teamId: 't' }],
  environments: [
    { id: 'stg', name: 'Staging/UAT', kind: 'staging-uat' },
    { id: 'prod', name: 'Production', kind: 'prod' },
  ],
  releases,
  changeRequests: releases.map((r) => ({ releaseId: r.id, description: 'd', impactRisk: 'Low', implementationPlan: 'i', rollbackPlan: 'r', testPlan: 't' })),
  gates,
});
const found = (ds: Dataset, rule: string) => evaluate(ds, { timeZone: 'UTC' }).filter((c) => c.rule === rule);

describe('release gates', () => {
  it('apply to Normal changes to Production that have not run, and only once gates are set up', () => {
    expect(needsGates(data([release()]), release())).toBe(true);
    expect(needsGates(data([release()], []), release())).toBe(false);
    expect(needsGates(data([release()]), release({ changeClass: 'standard' }))).toBe(false);
    expect(needsGates(data([release()]), release({ environmentId: 'stg' }))).toBe(false);
    expect(needsGates(data([release()]), release({ status: 'completed' }))).toBe(false);
    // "Does not need UAT" says nothing about gates.
    expect(needsGates(data([release()]), release({ uatNotNeeded: true }))).toBe(true);
  });

  it('are open until passed or waived, and say which', () => {
    const state = (gates?: Release['gates']) => {
      const s = gateStatus(data([release()]), release({ gates }));
      return [s.state, gateText(s)];
    };
    expect(state()).toEqual(['pending', 'Not yet passed: Accessibility, Security scan']);
    expect(state({ a11y: { status: 'passed', reference: 'RPT-1' } })).toEqual(['pending', 'Not yet passed: Security scan']);
    expect(state({ a11y: { status: 'passed' }, sec: { status: 'failed' } })).toEqual(['failed', 'Failed: Security scan']);
    expect(state({ a11y: { status: 'passed' }, sec: { status: 'waived' } })).toEqual(['passed', 'All 2 gates passed or waived']);
    expect(gateText(gateStatus(data([release()], []), release()))).toBe('No gates are set up');
  });

  it('raise a low warning while open, medium on a failure, and nothing once all are passed', () => {
    expect(found(data([release()]), 'release-gates')[0]).toMatchObject({
      severity: 'low',
      message: '"Orders API 2.4" has not yet passed 2 gates: Accessibility, Security scan. This is a warning; it does not stop the release.',
    });
    expect(found(data([release({ gates: { a11y: { status: 'passed' }, sec: { status: 'failed' } } })]), 'release-gates')[0]).toMatchObject({
      severity: 'medium',
      message: '"Orders API 2.4" has failed a gate: Security scan. This is a warning; it does not stop the release.',
    });
    expect(found(data([release({ gates: { a11y: { status: 'passed' }, sec: { status: 'waived' } } })]), 'release-gates')).toEqual([]);
    expect(found(data([release()], []), 'release-gates')).toEqual([]);
    expect(found(data([release({ changeClass: 'standard' })]), 'release-gates')).toEqual([]);
  });
});

describe('post-release review', () => {
  it('is expected once a Normal or Emergency change to Production has run', () => {
    const ds = data([release()]);
    expect(needsReview(ds, release({ status: 'completed' }))).toBe(true);
    expect(needsReview(ds, release({ status: 'completed', changeClass: 'emergency' }))).toBe(true);
    expect(needsReview(ds, release({ status: 'completed', changeClass: 'standard' }))).toBe(false);
    expect(needsReview(ds, release({ status: 'completed', environmentId: 'stg' }))).toBe(false);
    expect(needsReview(ds, release())).toBe(false);
  });

  it('is due 48 hours after the release finished', () => {
    expect(new Date(reviewDueAt(release(), 'UTC')).toISOString()).toBe('2026-10-12T16:00:00.000Z');
  });

  it('is flagged until it is recorded, more strongly when the release caused a failure', () => {
    expect(found(data([release({ status: 'completed' })]), 'post-release-review')[0]).toMatchObject({
      severity: 'low',
      message: '"Orders API 2.4" has run, and no post-release review is recorded. It is due by Mon 12 Oct, 16:00, 48 hours after it finished.',
    });
    expect(found(data([release({ status: 'completed', failed: true })]), 'post-release-review')[0]).toMatchObject({ severity: 'medium' });
    expect(found(data([release({ status: 'completed', failed: true })]), 'post-release-review')[0]!.message).toContain('has run and caused a failure');
    expect(found(data([release({ status: 'completed', reviewedOn: '2026-10-11' })]), 'post-release-review')).toEqual([]);
    expect(found(data([release()]), 'post-release-review')).toEqual([]);
  });
});

describe('readiness of a release', () => {
  const lights = (ds: Dataset, r: Release) => {
    const out = releaseReadiness(ds, r, evaluate(ds, { timeZone: 'UTC', withSuggestions: false }), milestonePlans(ds, { timeZone: 'UTC' }));
    return { light: out.light, ...Object.fromEntries(out.items.map((i) => [i.key, i.light])) };
  };
  const passed = { a11y: { status: 'passed' as const }, sec: { status: 'passed' as const } };

  it('is ready when nothing needs raising', () => {
    const r = release({ gates: passed });
    expect(lights(data([r]), r)).toEqual({ light: 'ok', conflicts: 'ok', request: 'ok', uat: 'ok', gates: 'ok', strategy: 'ok', path: 'ok' });
  });

  it('asks a question for an open gate, unsigned UAT or an unrecorded strategy', () => {
    const open = release({ gates: { a11y: { status: 'passed' } } });
    expect(lights(data([open]), open)).toMatchObject({ light: 'warn', gates: 'warn' });
    const noStrategy = release({ gates: passed, strategy: undefined });
    expect(lights(data([noStrategy]), noStrategy)).toMatchObject({ light: 'warn', strategy: 'warn' });
    const unsigned = release({ gates: passed, uatNotNeeded: false });
    const ds = { ...data([unsigned]), uatJourneys: [{ id: 'j', releaseId: 'r1', name: 'Place an order', tester: 'Sam', result: 'pass' as const }] };
    expect(lights(ds, unsigned)).toMatchObject({ light: 'warn', uat: 'warn' });
  });

  it('is not ready with a failed gate, failed or missing UAT, a missing plan, or a serious conflict', () => {
    const failed = release({ gates: { a11y: { status: 'failed' }, sec: { status: 'passed' } } });
    expect(lights(data([failed]), failed)).toMatchObject({ light: 'bad', gates: 'bad' });

    const noUat = release({ gates: passed, uatNotNeeded: false });
    expect(lights(data([noUat]), noUat)).toMatchObject({ light: 'bad', uat: 'bad' });

    const noPlan = release({ gates: passed });
    const ds = data([noPlan]);
    ds.changeRequests[0]!.rollbackPlan = '';
    expect(lights(ds, noPlan)).toMatchObject({ light: 'bad', request: 'bad' });

    // Two releases of the same product at once: a serious schedule conflict on both.
    const a = release({ gates: passed });
    const b = release({ id: 'r2', title: 'Orders API 2.5', gates: passed });
    expect(lights(data([a, b]), a)).toMatchObject({ light: 'bad', conflicts: 'bad' });
  });

  it('does not count UAT, gates or paperwork twice under "schedule"', () => {
    const r = release({ uatNotNeeded: false });
    const ds = data([r]);
    ds.changeRequests[0]!.testPlan = '';
    expect(lights(ds, r)).toMatchObject({ conflicts: 'ok', request: 'bad', uat: 'bad', gates: 'warn' });
  });

  it('covers releases still to go to Production, of any change class', () => {
    const ds = data([release(), release({ id: 'r2', changeClass: 'standard' }), release({ id: 'r3', environmentId: 'stg' }), release({ id: 'r4', status: 'completed' }), release({ id: 'r5', status: 'cancelled' })]);
    expect(readinessReleases(ds).map((r) => r.id)).toEqual(['r1', 'r2']);
  });
});

describe('readiness on the demo', () => {
  const ds = generateSeed({ anchor: new Date('2026-10-07T12:00:00Z') });
  const conflicts = evaluate(ds, { timeZone: 'UTC', withSuggestions: false });
  const plans = milestonePlans(ds, { timeZone: 'UTC' });
  const of = (id: string) => releaseReadiness(ds, ds.releases.find((r) => r.id === id)!, conflicts, plans);

  it('marks the release with failed UAT as not ready, and the one with an open gate too (it also breaks a guardrail)', () => {
    expect(of(UAT_GAP)).toMatchObject({ light: 'bad' });
    expect(of(UAT_GAP).items.find((i) => i.key === 'uat')).toMatchObject({ light: 'bad', text: '1 failed, 1 of 3 journeys passed' });
    expect(of(GATE_GAP).items.find((i) => i.key === 'gates')).toMatchObject({ light: 'warn', text: 'Not yet passed: Security scan' });
    expect(of(GATE_GAP).items.find((i) => i.key === 'conflicts')).toMatchObject({ light: 'bad' });
  });

  it('shows a release on the critical path of a tight milestone as something to check', () => {
    expect(of('rel-m1-cart-prod').items.find((i) => i.key === 'path')).toMatchObject({ light: 'warn', text: 'On the critical path of Checkout relaunch go-live, 2h to spare' });
  });

  it('can be batched by milestone: the Checkout relaunch has three production releases', () => {
    const rounds = roundsOf(ds, readinessReleases(ds), 'UTC', 'Every release still to go to Production');
    const checkout = rounds.find((r) => r.label.startsWith('For milestone: Checkout relaunch'))!;
    expect(checkout.releases.map((r) => r.id)).toEqual(['rel-m1-payments-prod', 'rel-m1-checkout-prod', 'rel-m1-cart-prod']);
    expect(rounds[0]!.label).toMatch(/^Every release still to go to Production \(\d+\)$/);
  });

  it('puts strategy and gates on the CAB agenda, and an open gate among the risks', () => {
    const week2 = Date.parse('2026-10-19T00:00:00Z');
    const agenda = buildCabAgenda(ds, conflicts, week2, 'UTC');
    const gap = agenda.changes.normal.find((c) => c.release.id === GATE_GAP)!;
    expect(gap.gates).toEqual({ text: 'Not yet passed: Security scan', ok: false });
    expect(gap.strategy).toBeTruthy();
    expect(agenda.risks.filter((r) => r.kind === 'gates')).toEqual([{ releaseId: GATE_GAP, title: gap.release.title, kind: 'gates', text: 'Release gates: Not yet passed: Security scan.' }]);
    expect(agenda.reviews).toEqual([]);
  });
});
