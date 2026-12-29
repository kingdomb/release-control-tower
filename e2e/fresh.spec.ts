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
const tile = (page: Page, name: string) => page.locator('[data-metric]').filter({ hasText: name });

// "Now" is fixed at Wed 7 Oct 2026, 08:00 in New York.
test('from an empty start: set up, schedule, record outcomes, and see them tracked', async ({ page }) => {
  await open(page);

  // Go live: every piece of demo data goes, including the invented DORA history.
  await page.getByRole('button', { name: 'Go live: clear demo data' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Synthetic demo data' })).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'No releases scheduled' })).toBeVisible();
  await axe(page, 'empty');
  await header(page, 'DORA metrics');
  await expect(page.getByRole('note')).toContainText('Live data. Worked out from 0 deployments');
  await expect(page.getByRole('heading', { name: 'Nothing to measure yet' })).toBeVisible();
  await expect(tile(page, 'Deployment Frequency')).toContainText('No data yet');
  await axe(page, 'dora-empty');
  await page.getByRole('button', { name: 'Back to calendar' }).click();

  // A maintenance window for Production.
  await page.getByRole('button', { name: 'Set up windows and teams' }).click();
  const setup = page.getByRole('dialog', { name: 'Set up' });
  await axe(page, 'setup-teams');
  await setup.getByRole('button', { name: 'Windows' }).click();
  await setup.getByLabel('Name').fill('Tuesday maintenance');
  await setup.getByLabel('From').fill('2026-10-06T09:00');
  await setup.getByLabel('Until').fill('2026-10-06T17:00');
  await setup.getByLabel('Applies to environment').selectOption({ label: 'Production' });
  await setup.getByRole('button', { name: 'Add window' }).click();
  await expect(setup.getByText('Maintenance window:')).toBeVisible();
  await expect(setup.getByText(/applies to Production/)).toBeVisible();
  await axe(page, 'setup-windows');
  await setup.getByRole('button', { name: 'Done' }).click();

  // The first release, creating its team and product on the way.
  await page.getByRole('button', { name: 'Add a release' }).click();
  const fresh = page.getByRole('dialog', { name: 'New release' });
  await axe(page, 'new-release');
  await fresh.getByLabel('Title').fill('Orders API 2.4 → Production');
  await fresh.getByLabel('New team name').fill('Orders');
  await fresh.getByLabel('New product name').fill('Orders API');
  await fresh.getByLabel('Begins').fill('2026-10-06T10:00');
  await fresh.getByLabel('Finishes').fill('2026-10-06T11:00');
  await fresh.getByRole('button', { name: 'Add release' }).click();

  // Its details open. It ran yesterday inside the window: record how it went.
  const drawer = page.getByRole('dialog', { name: 'Orders API 2.4 → Production' });
  await expect(drawer).toBeVisible();
  await expect(drawer.getByText(/Once it has run, set Status to Completed/)).toBeVisible();
  await drawer.getByLabel('Status').selectOption('completed');
  await drawer.getByLabel('Work began (first commit)').fill('2026-10-04T11:00');
  await drawer.getByLabel(/It caused a failure in production/).check();
  await drawer.getByLabel('Service restored').fill('2026-10-06T13:00');
  // It has run, so a post-release review is owed. It was held the same afternoon.
  await expect(drawer.getByRole('group', { name: 'Post-release review' }).getByRole('note')).toContainText('Not held yet.');
  await drawer.getByLabel('Review held on').fill('2026-10-06');
  await drawer.getByLabel('What we learned').fill('The health check passed before the cache had warmed.');
  await drawer.getByLabel(/Rollback plan/).fill('Redeploy 2.3.');
  await drawer.getByLabel(/Test plan/).fill('Smoke tests.');
  await axe(page, 'drawer-outcome');
  await drawer.getByRole('button', { name: 'Preview impact' }).click();
  await drawer.getByRole('button', { name: 'Save changes' }).click();

  const panel = page.getByRole('complementary', { name: 'Conflict panel' });
  await expect(panel.getByRole('heading', { name: /Conflicts \(0\)/ })).toBeVisible();
  await expect(page.locator('.fc-daygrid-event', { hasText: 'Orders API 2.4' })).toBeVisible();

  // DORA is worked out from that release: 2 days lead time, 2 hours to recover, 1 of 1 failed.
  await header(page, 'DORA metrics');
  await expect(page.getByRole('note')).toContainText('Worked out from 1 deployment');
  await expect(tile(page, 'Deployment Frequency')).toContainText('1.0 per week');
  await expect(tile(page, 'Lead Time for Changes')).toContainText('2d');
  await expect(tile(page, 'Mean Time to Recovery')).toContainText('2h');
  await expect(tile(page, 'Change Failure Rate')).toContainText('100%');
  await expect(tile(page, 'Change Failure Rate')).toContainText('Baseline: not set');

  // Enter the figures from before, and the tiles compare against them.
  await page.getByLabel('Deployments per week').fill('0.5');
  await page.getByLabel('Lead time, in days').fill('10');
  await page.getByLabel('Failure rate, %').fill('50');
  await page.getByLabel('Time to recovery, in hours').fill('8');
  await page.getByRole('button', { name: 'Save baseline settings' }).click();
  await expect(tile(page, 'Deployment Frequency')).toContainText('Better: up 100%');
  await expect(tile(page, 'Lead Time for Changes')).toContainText('Better: down 80%');
  await expect(tile(page, 'Mean Time to Recovery')).toContainText('Better: down 75%');
  await expect(tile(page, 'Change Failure Rate')).toContainText('Worse: up 100%');
  await expect(page.getByRole('img', { name: 'Deployment Frequency by week' })).toBeVisible();
  await expect(page.getByRole('img', { name: 'Deployment outcomes in the tracked period' })).toBeVisible();
  await expect(page.getByRole('listitem').filter({ hasText: 'Failed, restored within 4 hours: 1' })).toBeVisible();
  await axe(page, 'dora-live');
  await page.screenshot({ path: 'qa-output/fresh-dora.png', fullPage: true });

  // It is all still there after closing and reopening the page.
  await open(page);
  await expect(page.getByRole('status').filter({ hasText: 'Synthetic demo data' })).toHaveCount(0);
  await expect(page.locator('.fc-daygrid-event', { hasText: 'Orders API 2.4' })).toBeVisible();
  await header(page, 'DORA metrics');
  await expect(tile(page, 'Lead Time for Changes')).toContainText('Better: down 80%');
  await page.getByRole('button', { name: 'Back to calendar' }).click();

  // The rules work on what was entered: a staging release booked over a test cycle is flagged.
  await header(page, 'Set up');
  await setup.getByRole('button', { name: 'Bookings' }).click();
  await setup.getByLabel('What for').fill('Regression test cycle');
  await setup.getByLabel('Booked by').fill('QA');
  await setup.getByLabel('From').fill('2026-10-08T09:00');
  await setup.getByLabel('Until').fill('2026-10-08T17:00');
  await setup.getByRole('button', { name: 'Add booking' }).click();
  await expect(setup.getByText('Regression test cycle')).toBeVisible();
  await axe(page, 'setup-bookings');
  await setup.getByRole('button', { name: 'Done' }).click();

  await page.getByRole('button', { name: 'New release' }).click();
  await expect(fresh.getByLabel('Team', { exact: true })).toHaveValue('team-orders');
  await fresh.getByLabel('Title').fill('Orders API 2.5 → Staging');
  await fresh.getByLabel('Environment').selectOption({ label: 'Staging/UAT' });
  await fresh.getByLabel('Change class').selectOption('standard');
  await fresh.getByLabel('Begins').fill('2026-10-08T10:00');
  await fresh.getByLabel('Finishes').fill('2026-10-08T11:00');
  await fresh.getByRole('button', { name: 'Add release' }).click();
  const second = page.getByRole('dialog', { name: 'Orders API 2.5 → Staging' });
  await expect(second.getByText(/Environment double-booking/)).toBeVisible();
  await expect(panel.getByRole('heading', { name: /Conflicts \(1\)/ })).toBeVisible();

  // Deleting a release removes it and its conflict; undo brings it back.
  await second.getByRole('button', { name: 'Delete release' }).click();
  await expect(panel.getByRole('heading', { name: /Conflicts \(0\)/ })).toBeVisible();
  await page.getByRole('button', { name: 'Undo' }).first().click();
  await expect(panel.getByRole('heading', { name: /Conflicts \(1\)/ })).toBeVisible();
});

test('the backup file holds everything and restores it', async ({ page }) => {
  await open(page);
  await header(page, 'Set up');
  await page.getByRole('dialog', { name: 'Set up' }).getByRole('button', { name: 'Your data' }).click();
  await axe(page, 'setup-data');
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download all data (.json)' }).click();
  const file = await download;
  expect(file.suggestedFilename()).toMatch(/^release-control-tower-\d{4}-\d\d-\d\d\.json$/);
  const path = await file.path();
  const text = await (await import('node:fs/promises')).readFile(path, 'utf8');
  const data = JSON.parse(text);
  expect(data.releases).toHaveLength(80);
  expect(data.milestones).toHaveLength(3);
  expect(data.deployments.length).toBeGreaterThan(200);

  // Wipe from the same place, then load the backup again.
  await page.getByRole('dialog', { name: 'Set up' }).getByRole('button', { name: 'Go live: clear demo data' }).click();
  await page.getByRole('dialog', { name: 'Set up' }).getByRole('button', { name: 'Done' }).click();
  await page.getByRole('button', { name: 'Import a schedule' }).click();
  await page.getByRole('dialog').locator('input[type=file]').setInputFiles({ name: file.suggestedFilename(), mimeType: 'application/json', buffer: Buffer.from(text) });
  await page.getByRole('dialog').getByRole('button', { name: 'Import', exact: true }).click();
  await expect(page.getByRole('complementary', { name: 'Conflict panel' }).getByRole('heading', { name: /Conflicts \(10\)/ })).toBeVisible();
  await header(page, 'DORA metrics');
  await expect(page.getByRole('img', { name: 'Deployment outcomes in the baseline period' })).toBeVisible();
});
