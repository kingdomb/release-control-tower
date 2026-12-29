import { describe, expect, it } from 'vitest';
import { isValidTimed } from '../../domain/time';
import { evaluate } from '../../engine/evaluate';
import { milestonePlans, usableFloat } from '../../engine/milestones';
import { rippleEffect } from '../../engine/ripple';
import { remainingTimedConflicts } from '../../engine/__tests__/fixtures';
import { uatStatus } from '../uat';
import { gateStatus } from '../readiness';
import { GATE_GAP, generateSeed, MILESTONES, mondayOf, PLANTED, UAT_GAP } from './generate';

const ANCHORS = ['2026-03-09', '2026-10-05', '2026-12-21', '2027-06-14'];
const ZONES = ['UTC', 'America/New_York', 'Europe/London', 'Asia/Kolkata', 'Pacific/Auckland'];

const signature = (c: { rule: string; releaseIds: string[] }) => `${c.rule}:${[...c.releaseIds].sort().join(',')}`;

/** Written out by hand here (not derived from the generator) so the check is not circular. */
const EXPECTED = [
  'completeness:rel-p8-data-stg',
  'dependency-order:rel-p7-identity-stg,rel-p7-partner-dev',
  'environment-double-booking:rel-p3-search-stg',
  'guardrail:rel-p4-vault-prod',
  'guardrail:rel-p5-ios-stg',
  'guardrail:rel-p6-payments-prod',
  'release-gates:rel-p6-payments-prod',
  'time-overlap:rel-p1-checkout-dev,rel-p1-checkout-stg',
  'time-overlap:rel-p2-billing-stg,rel-p2-portal-dev',
  'uat-signoff:rel-m1-payments-prod',
];

describe('seed data', () => {
  const ds = generateSeed({ anchor: new Date('2026-10-07T12:00:00Z') });

  it('has the documented shape', () => {
    expect(ds.teams).toHaveLength(15);
    expect(ds.environments.map((e) => e.kind)).toEqual(['dev', 'staging-uat', 'prod']);
    expect(ds.releases).toHaveLength(80);
    expect(new Set(ds.releases.map((r) => r.id)).size).toBe(80);
    expect(ds.windows.filter((w) => w.kind === 'blackout').length).toBeGreaterThanOrEqual(1);
    expect(ds.windows.filter((w) => w.kind === 'maintenance').length).toBeGreaterThanOrEqual(1);
    expect(ds.windows.filter((w) => w.kind === 'freeze').length).toBeGreaterThanOrEqual(1);
    expect(ds.dependencies.length).toBeGreaterThanOrEqual(5);
    for (const r of ds.releases) expect(isValidTimed(r)).toBe(true);
  });

  it('spans 8 weeks from the Monday of the anchor week', () => {
    const anchor = mondayOf(new Date('2026-10-07T12:00:00Z')).getTime();
    expect(new Date(anchor).toISOString()).toBe('2026-10-05T00:00:00.000Z');
    for (const r of ds.releases) {
      expect(Date.parse(r.startAt)).toBeGreaterThanOrEqual(anchor);
      expect(Date.parse(r.endAt)).toBeLessThanOrEqual(anchor + 8 * 7 * 86_400_000);
    }
  });

  it('is deterministic for a given anchor', () => {
    expect(generateSeed({ anchor: new Date('2026-10-07T12:00:00Z') })).toEqual(ds);
  });

  it.each(ANCHORS.flatMap((a) => ZONES.map((z) => [a, z] as const)))(
    'anchor %s, time zone %s: exactly the ten planted conflicts, each tied to its rule',
    (anchor, timeZone) => {
      const seeded = generateSeed({ anchor: new Date(`${anchor}T00:00:00Z`) });
      const conflicts = evaluate(seeded, { timeZone, withSuggestions: false });
      expect(conflicts.map(signature).sort()).toEqual(EXPECTED);
    },
  );

  it('documents the same ten conflicts it plants', () => {
    expect(PLANTED.map(signature).sort()).toEqual(EXPECTED);
  });

  it('a different PRNG seed moves the other releases but keeps exactly the planted conflicts', () => {
    const other = generateSeed({ anchor: new Date('2026-10-07T12:00:00Z'), seed: 7 });
    const organic = (d: typeof ds) => d.releases.filter((r) => !r.id.startsWith('rel-p')).map((r) => r.startAt);
    expect(organic(other)).not.toEqual(organic(ds));
    expect(evaluate(other, { timeZone: 'UTC', withSuggestions: false }).map(signature).sort()).toEqual(EXPECTED);
  });

  it('spreads releases across all 8 weeks', () => {
    const anchor = mondayOf(new Date('2026-10-07T12:00:00Z')).getTime();
    const perWeek = Array.from({ length: 8 }, () => 0);
    for (const r of ds.releases) perWeek[Math.floor((Date.parse(r.startAt) - anchor) / (7 * 86_400_000))]! += 1;
    for (const n of perWeek) expect(n).toBeGreaterThanOrEqual(3);
  });

  it('every team has at least one release', () => {
    const teamsWithReleases = new Set(ds.releases.map((r) => ds.products.find((p) => p.id === r.productId)!.teamId));
    expect(teamsWithReleases.size).toBe(15);
  });

  it('covers every rule at least once', () => {
    expect(new Set(PLANTED.map((p) => p.rule))).toEqual(
      new Set(['time-overlap', 'environment-double-booking', 'guardrail', 'dependency-order', 'completeness', 'uat-signoff', 'release-gates']),
    );
    expect(PLANTED).toHaveLength(10);
  });

  it('ties planted conflicts to the expected windows and bookings', () => {
    const conflicts = evaluate(ds, { timeZone: 'UTC', withSuggestions: false });
    for (const p of PLANTED.filter((x) => x.relatedIds)) {
      const c = conflicts.find((x) => signature(x) === signature(p))!;
      expect(c.relatedIds).toEqual(expect.arrayContaining(p.relatedIds!));
    }
  });

  it.each(['UTC', 'America/New_York'])(
    'in %s, every seed suggestion independently clears all time-based rules',
    async (timeZone) => {
      const conflicts = evaluate(ds, { timeZone });
      for (const c of conflicts) {
        expect(c.suggestions.length).toBeGreaterThanOrEqual(1);
        expect(c.suggestions.length).toBeLessThanOrEqual(3);
        // Missing paperwork and missing UAT sign-off are fixed by doing something, not by moving the release.
        if (!['completeness', 'uat-signoff', 'release-gates', 'post-release-review'].includes(c.rule)) expect(c.suggestions.some((s) => s.kind === 'reschedule')).toBe(true);
        for (const sug of c.suggestions) {
          if (sug.kind !== 'reschedule') continue;
          expect(await remainingTimedConflicts(ds, sug.releaseId, sug.startAt, sug.endAt, { timeZone })).toEqual([]);
        }
      }
    },
  );

  it('contains dependency chains with a visible ripple effect', () => {
    const roots = ds.dependencies.map((d) => d.dependsOnReleaseId).filter((id) => !ds.dependencies.some((d) => d.releaseId === id));
    const longest = Math.max(...roots.map((id) => Math.max(0, ...rippleEffect(ds, id, { timeZone: 'UTC' }).map((r) => r.depth))));
    expect(longest).toBeGreaterThanOrEqual(2);
  });

  it('has one milestone in each state, without adding a conflict', () => {
    for (const timeZone of ZONES) {
      const plans = milestonePlans(ds, { timeZone });
      expect(plans.map((p) => [p.milestone.id, p.status])).toEqual([
        ['ms-checkout-relaunch', 'tight'],
        ['ms-mobile-launch', 'on-track'],
        ['ms-partner-sso', 'late'],
      ]);
    }
    expect(MILESTONES.map((m) => m.name)).toEqual(ds.milestones.map((m) => m.name));
    const plans = milestonePlans(ds, { timeZone: 'UTC' });
    // Checkout: the three production releases are the critical path, two hours to spare.
    expect(plans[0]!.slackMs).toBe(2 * 3_600_000);
    expect(plans[0]!.steps.filter((s) => s.critical).map((s) => s.releaseId)).toEqual([
      'rel-m1-payments-prod',
      'rel-m1-checkout-prod',
      'rel-m1-cart-prod',
    ]);
    // Mobile: 5 days 1 hour on paper, but the freeze leaves 2 days 7 hours that can be used.
    const android = plans[1]!.steps.find((s) => s.releaseId === 'rel-m2-android-prod')!;
    expect(android.floatMs).toBe((5 * 24 + 1) * 3_600_000);
    const usable = usableFloat(ds, android.releaseId, android.floatMs, { timeZone: 'UTC' });
    expect(usable.usableMs).toBe((2 * 24 + 7) * 3_600_000);
    expect(usable.limitedBy).toContain('Mobile app-store submission freeze');
    // Partner: production is booked 22 hours after the due date.
    expect(plans[2]!.slackMs).toBe(-22 * 3_600_000);
  });

  it('gives every Normal change to Production signed-off UAT, except the one planted gap', () => {
    const prod = ds.releases.filter((r) => r.changeClass === 'normal' && r.environmentId === 'env-prod');
    expect(prod.length).toBeGreaterThanOrEqual(5);
    for (const r of prod) {
      const s = uatStatus(ds, r);
      expect(s.journeys).toHaveLength(3);
      expect(s.state, r.id).toBe(r.id === UAT_GAP ? 'failed' : 'signed-off');
    }
    expect(uatStatus(ds, ds.releases.find((r) => r.id === UAT_GAP)!).counts).toEqual({ pass: 1, fail: 1, blocked: 0, 'not-run': 1 });
    // Nothing else has journeys.
    expect(new Set(ds.uatJourneys.map((j) => j.releaseId)).size).toBe(prod.length);
  });

  it('records a strategy for every release, and passed gates for every Normal change to Production except the planted one', () => {
    expect(ds.releases.every((r) => !!r.strategy)).toBe(true);
    expect(ds.gates.map((g) => g.name)).toEqual(['Accessibility', 'Data privacy', 'Security scan']);
    const prod = ds.releases.filter((r) => r.changeClass === 'normal' && r.environmentId === 'env-prod');
    for (const r of prod) {
      const s = gateStatus(ds, r);
      expect(s.state, r.id).toBe(r.id === GATE_GAP ? 'pending' : 'passed');
    }
    expect(gateStatus(ds, ds.releases.find((r) => r.id === GATE_GAP)!).open.map((g) => g.name)).toEqual(['Security scan']);
    expect(ds.releases.filter((r) => r.gates).length).toBe(prod.length);
    expect(ds.readinessReviews).toHaveLength(1);
    expect(ds.readinessReviews[0]).toMatchObject({ decision: 'delay', decidedBy: 'Change Manager' });
    // Nothing in the demo has run yet, so no post-release review is owed.
    expect(ds.releases.some((r) => r.status === 'completed')).toBe(false);
  });

  it('includes an all-day release', () => {
    expect(ds.releases.filter((r) => r.allDay).map((r) => r.id)).toEqual(['rel-allday-observability']);
  });

  it('uses only this reviewed, invented vocabulary (no real employers, clients, or people)', () => {
    // Every name-like string in the seed must appear in this list. Adding a string to the seed
    // fails this test until someone reviews it and adds it here.
    const names = [
      ...ds.teams.map((x) => x.name),
      ...ds.products.map((x) => x.name),
      ...ds.environments.map((x) => x.name),
      ...ds.configItems.map((x) => x.name),
      ...ds.windows.map((x) => x.name),
      ...ds.bookings.flatMap((x) => [x.title, x.owner]),
      ...ds.milestones.map((x) => x.name),
      ...ds.uatJourneys.flatMap((x) => [x.name, x.tester, ...(x.notes ? [x.notes] : [])]),
      ...ds.releases.flatMap((x) => (x.uatSignedOffBy ? [x.uatSignedOffBy] : [])),
      ...ds.gates.flatMap((x) => [x.name, x.description]),
      ...ds.readinessReviews.flatMap((x) => [x.label, x.decidedBy, x.notes, ...x.criteria.map((c) => c.name)]),
    ];
    expect([...new Set(names)].sort()).toEqual(
      [
        // teams
        'Payments Core', 'Checkout', 'Identity', 'Mobile Apps', 'Search', 'Catalog', 'Billing', 'Customer Portal',
        'Data Platform', 'Notifications', 'Fulfillment', 'Analytics', 'Partner Integrations', 'Platform SRE', 'Messaging',
        // products
        'Payments API', 'Card Vault', 'Checkout Web', 'Cart Service', 'Identity Service', 'iOS App', 'Android App',
        'Search Indexer', 'Catalog Service', 'Pricing Engine', 'Billing API', 'Data Lake Pipelines', 'Notification Hub',
        'Fulfillment Router', 'Warehouse Sync', 'Insights Dashboard', 'Partner Gateway', 'Observability Stack', 'Edge Proxy',
        'Event Bus', 'Email Relay',
        // environments
        'Dev', 'Staging/UAT', 'Production',
        // configuration items not already listed
        'Orders Database', 'Customer Database', 'Event Bus Cluster', 'Search Cluster', 'Data Lake', 'Payments App',
        'Checkout App', 'Cart App', 'Mobile Backend-for-Frontend', 'Catalog App', 'Pricing App', 'Billing App', 'Portal App',
        'Notification App', 'Fulfillment App', 'Insights App',
        // windows and bookings
        'Saturday production maintenance', 'Mobile app-store submission freeze', 'Quarter-end financial close',
        'Seasonal sale launch', 'Regression test cycle', 'QA Guild', 'Load test', 'Business UAT sign-off', 'Product',
        // milestones
        'Checkout relaunch go-live', 'Mobile app marketing launch', 'Partner single sign-on launch',
        // user acceptance testing: journeys, testers (roles, not people), and one note
        'Sign in and view account', 'Place an order', 'Take a payment', 'Search and filter', 'Receive a notification', 'Refund an order',
        'Product owner', 'Support lead', 'Finance analyst', 'Card payment declined on the retry step.',
        // release gates and the recorded go/no-go decision
        'Accessibility', 'Data privacy', 'Security scan',
        'Screen-reader, contrast and keyboard checks passed (for example WCAG 2.2 AA).',
        'Reviewed for exposure of personal data and for the privacy laws that apply.',
        'Automated code and dependency scans are clean, or findings are accepted.',
        'For milestone: Checkout relaunch go-live', 'Change Manager', 'One UAT journey failed on Payments API. Decide again once it is retested.',
        'Support and customer-facing teams are briefed', 'Monitoring and on-call cover are in place',
        'The rollback has been rehearsed or is proven', 'Communications to users are ready',
      ].filter((v, i, a) => a.indexOf(v) === i).sort(),
    );

    const productNames = ds.products.map((p) => p.name);
    for (const r of ds.releases) expect(productNames.some((n) => r.title.startsWith(`${n} `))).toBe(true);

    const allowedCr = new Set([
      'Low: backwards-compatible change behind a feature flag.', 'Medium: schema change on a shared table.', 'Low: config-only change.',
      'Pipeline deploy, canary 10% then 100%.', 'Blue/green switch after health checks.', 'Rolling deploy, one node at a time.',
      'Redeploy the previous tag from the pipeline.', 'Switch traffic back to the blue stack.', 'Disable the feature flag, then redeploy.',
      'Automated smoke suite plus synthetic checkout.', 'Contract tests and a manual UAT pass.', 'Run regression pack; monitor error rate 30 min.',
      '',
    ]);
    for (const cr of ds.changeRequests) {
      const r = ds.releases.find((x) => x.id === cr.releaseId)!;
      expect(cr.description).toBe(`Deploy ${r.title}.`);
      for (const f of [cr.impactRisk, cr.implementationPlan, cr.rollbackPlan, cr.testPlan]) expect(allowedCr.has(f)).toBe(true);
    }
  });
});
