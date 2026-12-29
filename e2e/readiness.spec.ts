import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { open } from './helpers';

test.use({ viewport: { width: 1280, height: 900 } });

const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
async function axe(page: Page, label: string) {
  const res = await new AxeBuilder({ page }).withTags(TAGS).analyze();
  const summary = res.violations.map((v) => `${label}: ${v.id} (${v.impact}) x${v.nodes.length}: ${v.nodes[0]?.target.join(' ')}`);
  expect(summary, summary.join('\n')).toEqual([]);
}
const header = (page: Page, name: string) => page.getByRole('navigation', { name: 'Data actions' }).getByRole('button', { name, exact: true }).click();
const panel = (page: Page) => page.getByRole('complementary', { name: 'Conflict panel' });
const save = async (page: Page) => {
  const d = page.getByRole('dialog');
  await d.getByRole('button', { name: 'Preview impact' }).click();
  await d.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
};
const row = (page: Page, id: string) => page.locator(`[data-ready-release="${id}"]`);
const item = (page: Page, id: string, key: string) => row(page, id).locator(`[data-ready-item="${key}"]`);

test('readiness review: where each release stands, what is in the way, and a recorded decision', async ({ page }) => {
  await open(page);
  await header(page, 'Readiness');
  await expect(page.getByRole('heading', { level: 1, name: 'Readiness review' })).toBeVisible();

  // One milestone's releases, reviewed together.
  const options = await page.getByLabel('Reviewing').locator('option').allInnerTexts();
  await page.getByLabel('Reviewing').selectOption({ label: options.find((t) => t.startsWith('For milestone: Checkout relaunch'))! });
  await expect(page.locator('[data-ready-release]')).toHaveCount(3);

  // The release with failed UAT is not ready, and says why. The others only need a look: the milestone is tight.
  await expect(row(page, 'rel-m1-payments-prod')).toContainText('Not ready');
  await expect(item(page, 'rel-m1-payments-prod', 'uat')).toHaveAttribute('data-light', 'bad');
  await expect(item(page, 'rel-m1-payments-prod', 'uat')).toContainText('1 failed, 1 of 3 journeys passed');
  await expect(item(page, 'rel-m1-payments-prod', 'gates')).toContainText('All 3 gates passed or waived');
  await expect(item(page, 'rel-m1-cart-prod', 'path')).toHaveAttribute('data-light', 'warn');
  await expect(item(page, 'rel-m1-cart-prod', 'path')).toContainText('On the critical path of Checkout relaunch go-live, 2h to spare');
  await expect(item(page, 'rel-m1-cart-prod', 'strategy')).toHaveAttribute('data-light', 'ok');
  await expect(page.locator('[data-ready-total="bad"]')).toContainText('1 of 3');
  await expect(page.locator('[data-ready-total="warn"]')).toContainText('2 of 3');
  await expect(page.locator('[data-ready-blockers] li')).toHaveText(['Payments API 4.1 → Production, uat: 1 failed, 1 of 3 journeys passed']);
  await axe(page, 'readiness');
  await page.screenshot({ path: 'qa-output/readiness.png', fullPage: true });

  // The demo already holds one decision: a delay.
  const history = page.getByRole('list', { name: 'Decisions on record' });
  await expect(history.getByRole('listitem')).toHaveCount(1);
  await expect(history).toContainText('Delay');
  await expect(history).toContainText('Not yet true: Communications to users are ready.');

  // Record a Go anyway. Nothing stops it, but the page says what is being overridden.
  await expect(page.getByRole('button', { name: 'Record decision' })).toBeDisabled();
  await page.getByLabel('Support and customer-facing teams are briefed').check();
  await page.getByLabel('Monitoring and on-call cover are in place').check();
  await page.getByLabel('Go', { exact: true }).check();
  await expect(page.getByRole('note').filter({ hasText: 'You are recording a Go' })).toContainText('1 release marked “Not ready” and 2 questions unticked');
  await page.getByLabel('Decided by').fill('Release manager');
  await page.getByLabel('Why, and any conditions').fill('Payments fix verified in staging; comms go out at 08:00.');
  await page.getByRole('button', { name: 'Record decision' }).click();
  await expect(history.getByRole('listitem')).toHaveCount(2);
  const newest = history.getByRole('listitem').first();
  await expect(newest).toContainText('Go');
  await expect(newest).toContainText('decided by Release manager · 0 of 3 ready, 2 to check, 1 not ready');
  await expect(newest).toContainText('Payments fix verified in staging');

  // Printable, without the form.
  await page.emulateMedia({ media: 'print' });
  await expect(page.getByRole('button', { name: 'Record decision' })).toBeHidden();
  const pdf = await page.pdf({ format: 'A4', printBackground: true });
  expect(pdf.subarray(0, 5).toString()).toBe('%PDF-');
  await page.emulateMedia({ media: 'screen' });

  // From the page straight to the release that is in the way.
  await row(page, 'rel-m1-payments-prod').getByRole('button', { name: 'Open Payments API 4.1 → Production' }).click();
  await expect(page.getByRole('dialog', { name: 'Payments API 4.1 → Production' })).toBeVisible();
});

test('release gates: an open gate is a warning until its result and evidence are recorded', async ({ page }) => {
  await open(page);
  const warning = panel(page).locator('ol > li', { hasText: 'Release gate not passed' });
  await expect(warning).toHaveCount(1);
  await expect(warning).toContainText('"Payments API 4.0 → Production" has not yet passed a gate: Security scan. This is a warning; it does not stop the release.');

  await warning.getByRole('button', { name: /Payments API 4\.0 → Production/ }).click();
  const gates = page.getByRole('dialog').getByRole('group', { name: 'Release gates' });
  await expect(gates).toContainText('Not yet passed: Security scan.');
  await expect(gates.getByLabel('Accessibility: result')).toHaveValue('passed');
  await gates.scrollIntoViewIfNeeded();
  await axe(page, 'drawer-gates');
  await gates.getByLabel('Security scan: result').selectOption('passed');
  await gates.getByLabel('Security scan: evidence').fill('SCAN-4471');
  await expect(gates).toContainText('All 3 gates passed or waived.');
  await save(page);
  await expect(panel(page).locator('ol > li', { hasText: 'Release gate not passed' })).toHaveCount(0);
  await expect(panel(page).getByRole('heading', { name: /Conflicts \(9\)/ })).toBeVisible();
});

test('release gates start empty on a live schedule, and the three common ones are one click', async ({ page }) => {
  await open(page);
  await page.getByRole('button', { name: 'Go live: clear demo data' }).click();
  await header(page, 'Set up');
  const setup = page.getByRole('dialog', { name: 'Set up' });
  await setup.getByRole('group', { name: 'What to set up' }).getByRole('button', { name: 'Gates' }).click();
  await expect(setup.getByText('No gates yet, so no release is asked for any.')).toBeVisible();
  await setup.getByRole('button', { name: 'Add these three' }).click();
  await expect(setup.getByRole('list', { name: 'Gates' }).getByRole('listitem')).toHaveCount(3);
  // One of your own, then changed.
  await setup.getByLabel('Gate name').fill('Performance test');
  await setup.getByLabel('What passing means').fill('Response time under 300 ms at twice peak load');
  await setup.getByRole('button', { name: 'Add gate' }).click();
  await setup.getByRole('button', { name: 'Change gate Performance test' }).click();
  await setup.getByLabel('Gate name').fill('Load test');
  await axe(page, 'setup-gates');
  await setup.getByRole('button', { name: 'Save changes' }).click();
  await expect(setup.getByRole('list', { name: 'Gates' })).toContainText('Load test');
  await setup.getByRole('button', { name: 'Remove gate Data privacy' }).click();
  await expect(setup.getByRole('list', { name: 'Gates' }).getByRole('listitem')).toHaveCount(3);
  await setup.getByRole('button', { name: 'Done' }).click();

  // A new Normal change to Production is now asked for those three.
  await page.getByRole('button', { name: 'Add a release' }).click();
  const fresh = page.getByRole('dialog', { name: 'New release' });
  await fresh.getByLabel('Title').fill('Orders API 2.4');
  await fresh.getByLabel('New team name').fill('Orders');
  await fresh.getByLabel('New product name').fill('Orders API');
  await fresh.getByLabel('Begins').fill('2026-10-24T10:00');
  await fresh.getByLabel('Finishes').fill('2026-10-24T11:00');
  await fresh.getByRole('button', { name: 'Add release' }).click();
  await expect(panel(page).locator('ol > li', { hasText: 'Release gate not passed' })).toContainText('has not yet passed 3 gates: Accessibility, Security scan, Load test.');
  // Waiving counts as dealt with; failing raises it.
  const gates = page.getByRole('dialog').getByRole('group', { name: 'Release gates' });
  await gates.getByLabel('Accessibility: result').selectOption('waived');
  await gates.getByLabel('Security scan: result').selectOption('passed');
  await gates.getByLabel('Load test: result').selectOption('failed');
  await page.getByRole('dialog').getByLabel('This release does not need UAT').check();
  await page.getByRole('dialog').getByLabel(/Rollback plan/).fill('Redeploy 2.3.');
  await page.getByRole('dialog').getByLabel(/Test plan/).fill('Smoke tests.');
  await save(page);
  await expect(panel(page).locator('ol > li', { hasText: 'Release gate not passed' })).toContainText('has failed a gate: Load test.');
  await expect(panel(page).getByRole('heading', { name: /Conflicts \(1\)/ })).toBeVisible();
});

test('deployment strategy is recorded on the release and shown to the CAB', async ({ page }) => {
  await open(page);
  await header(page, 'UAT');
  await page.getByRole('button', { name: 'Open Payments API 4.1 → Production' }).click();
  const d = page.getByRole('dialog');
  const strategy = d.getByLabel('How it is deployed');
  await strategy.scrollIntoViewIfNeeded();
  await strategy.selectOption('canary');
  await expect(d.getByText('A small share of users gets the new version first.')).toBeVisible();
  // A feature flag is its own optional tick, so it can go with any strategy.
  await expect(strategy.locator('option')).toHaveText(['Not recorded', 'All at once', 'Rolling', 'Blue/green', 'Canary']);
  const flag = d.getByLabel('It is behind a feature flag');
  await flag.uncheck();
  await expect(d.getByLabel('Flag name (optional)')).toHaveCount(0);
  await flag.check();
  await expect(d.getByText('This tool only notes that a flag is used; it does not switch it.')).toBeVisible();
  await d.getByLabel('Flag name (optional)').fill('new-checkout');
  await flag.scrollIntoViewIfNeeded();
  await axe(page, 'drawer-flag');
  await save(page);

  await header(page, 'CAB agenda');
  await page.getByRole('button', { name: 'Next week' }).click();
  await page.getByRole('button', { name: 'Next week' }).click();
  const change = page.getByRole('row').filter({ hasText: 'Payments API 4.1 → Production' });
  await expect(change).toContainText('Deployment: Canary, behind a feature flag (new-checkout)');
  await expect(change).toContainText('Gates: All 3 gates passed or waived');
  await expect(change).toContainText('UAT: 1 failed, 1 of 3 journeys passed');
});

test('post-release review: owed once a release has run, cleared when it is recorded', async ({ page }) => {
  await open(page);
  // "Now" is 7 Oct; this release runs on 10 Oct, so its review is not overdue yet, only owed.
  await header(page, 'UAT');
  await page.getByRole('button', { name: 'Open iOS App 4.9 → Production' }).click();
  const d = page.getByRole('dialog');
  await expect(d.getByRole('group', { name: 'Post-release review' })).toHaveCount(0);
  await d.getByLabel('Status').selectOption('completed');
  const review = d.getByRole('group', { name: 'Post-release review' });
  await expect(review).toContainText('It is due within 48 hours of the release finishing, by Mon 12 Oct, 17:00.');
  await expect(review.getByRole('note')).toContainText('Not held yet.');
  await review.scrollIntoViewIfNeeded();
  await axe(page, 'drawer-review');
  await save(page);

  const owed = panel(page).locator('ol > li', { hasText: 'Post-release review due' });
  await expect(owed).toContainText('"iOS App 4.9 → Production" has run, and no post-release review is recorded. It is due by Mon 12 Oct, 17:00, 48 hours after it finished.');
  await expect(owed).toContainText('Hold the review and record what was learned');

  // Hold it and write it down.
  await owed.getByRole('button', { name: /iOS App 4\.9 → Production/ }).click();
  await review.getByLabel('Review held on').fill('2026-10-11');
  await review.getByLabel('What we learned').fill('The store review took a day longer than planned.');
  await review.getByLabel('What we will change').fill('Submit two days earlier; rollback plan now names the previous build number.');
  await expect(review.getByRole('note')).toHaveCount(0);
  await save(page);
  await expect(panel(page).locator('ol > li', { hasText: 'Post-release review due' })).toHaveCount(0);

  // The CAB sees what was learned.
  await header(page, 'CAB agenda');
  const reviews = page.locator('section', { has: page.getByRole('heading', { name: 'Post-release reviews' }) });
  await expect(reviews).toContainText('iOS App 4.9 → Production: held 2026-10-11. Learned: The store review took a day longer than planned.');
  await expect(reviews).toContainText('Changing: Submit two days earlier');
});

test('ephemeral environments: a release with its own temporary copy does not double-book the shared one', async ({ page }) => {
  await open(page);
  // Planted in the demo: Search Indexer needs Staging while QA has it booked.
  const clash = panel(page).locator('ol > li', { hasText: 'Environment double-booking' });
  await expect(clash).toHaveCount(1);
  await expect(panel(page).getByRole('heading', { name: /Conflicts \(10\)/ })).toBeVisible();

  // One release at a time: tick it on the release.
  await clash.getByRole('button', { name: /Search Indexer 2\.0/ }).first().click();
  const d = page.getByRole('dialog');
  const own = d.getByLabel('It uses its own temporary (ephemeral) environment');
  await own.scrollIntoViewIfNeeded();
  await own.check();
  await axe(page, 'drawer-ephemeral');
  await save(page);
  await expect(clash).toHaveCount(0);
  await expect(panel(page).getByRole('heading', { name: /Conflicts \(9\)/ })).toBeVisible();
  await header(page, 'Undo');
  await expect(clash).toHaveCount(1);

  // Or the whole environment: every change gets its own copy, so nothing there can clash.
  await header(page, 'Set up');
  const setup = page.getByRole('dialog', { name: 'Set up' });
  await setup.getByRole('group', { name: 'What to set up' }).getByRole('button', { name: 'Environments' }).click();
  const envs = setup.getByRole('list', { name: 'Environments' });
  await expect(envs.getByRole('listitem')).toHaveCount(3);
  await expect(envs.getByRole('listitem').filter({ hasText: 'Production' })).toContainText('Always shared. There is one Production.');
  await expect(envs.getByRole('listitem').filter({ hasText: 'Production' }).getByRole('checkbox')).toHaveCount(0);
  await axe(page, 'setup-environments');
  const staging = envs.getByRole('listitem').filter({ hasText: 'Staging' });
  await staging.getByRole('checkbox').check();
  await expect(staging).toContainText('Releases and bookings here are not checked for double-booking. Bookings still show on the Environments view.');
  await setup.getByRole('button', { name: 'Done' }).click();
  await expect(clash).toHaveCount(0);
  // The booking is still drawn on the Environments view; it is only left out of the clash check.
  await page.getByRole('button', { name: 'Environments' }).click();
  await expect(page.getByText('Regression test cycle').first()).toBeVisible();
  await page.getByRole('button', { name: 'Month', exact: true }).click();

  // The release says so instead of offering the tick.
  await page.locator('.fc-daygrid-event', { hasText: 'Search Indexer 2.0' }).first().click();
  const note = page.getByRole('dialog').getByRole('note').filter({ hasText: 'is set up as ephemeral' });
  await expect(note).toContainText('this release gets a temporary copy of its own, so it cannot double-book the environment.');
  await expect(page.getByRole('dialog').getByLabel('It uses its own temporary (ephemeral) environment')).toHaveCount(0);
});
