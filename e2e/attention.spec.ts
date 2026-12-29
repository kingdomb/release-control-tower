import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { open } from './helpers';

test.use({ viewport: { width: 1280, height: 900 } });

test('needs attention: a count above the calendar, a list that opens what it names, and it updates as things are dealt with', async ({ page }) => {
  await open(page);
  const bar = page.getByRole('region', { name: 'Needs attention' });
  // Closed, it is one line: a count and how it splits.
  await expect(bar.locator('[data-attention-total]')).toHaveText('4');
  await expect(bar).toContainText('1 overdue · 3 in the next 7 days');
  await expect(bar.getByRole('list')).toBeHidden();

  await bar.locator('summary').click();
  const items = bar.getByRole('list', { name: 'Things that need attention' }).getByRole('listitem');
  await expect(items).toHaveCount(4);
  // Overdue first.
  await expect(items.nth(0)).toContainText('Overdue');
  await expect(items.nth(0)).toContainText('Identity Service 2.3 → Staging/UAT');
  await expect(items.nth(0)).toContainText(/Was due to finish Tue 06 Oct, \d\d:\d\d and is still marked planned\. Mark it Completed or Cancelled\./);
  await expect(items.nth(1)).toContainText(/Begins Tue 13 Oct, \d\d:\d\d\. 1 conflict to settle first\./);
  await expect(items.nth(3)).toContainText('Late');
  await expect(items.nth(3)).toContainText('Partner single sign-on launch');
  const res = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
  expect(res.violations.map((v) => `${v.id}: ${v.nodes[0]?.target.join(' ')}`)).toEqual([]);
  await page.screenshot({ path: 'qa-output/attention.png' });

  // A milestone line goes to the milestones.
  await items.nth(3).getByRole('button', { name: 'Open milestones for Partner single sign-on launch' }).click();
  await expect(page.getByRole('dialog', { name: 'Milestones' })).toBeVisible();
  await page.keyboard.press('Escape');

  // A release line opens the release. Say what happened to it, and the line goes.
  await items.nth(0).getByRole('button', { name: 'Open release for Identity Service 2.3 → Staging/UAT' }).click();
  const d = page.getByRole('dialog');
  await d.getByLabel('Status').selectOption('cancelled');
  await d.getByRole('button', { name: 'Preview impact' }).click();
  await d.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(bar.locator('[data-attention-total]')).toHaveText('3');
  await expect(bar).toContainText('0 overdue · 3 in the next 7 days');
});

test('needs attention says so when there is nothing, and is absent on an empty schedule', async ({ page }) => {
  await open(page);
  await page.getByRole('button', { name: 'Go live: clear demo data' }).click();
  await expect(page.getByRole('region', { name: 'Needs attention' })).toHaveCount(0);

  await page.getByRole('button', { name: 'Add a release' }).click();
  const fresh = page.getByRole('dialog', { name: 'New release' });
  await fresh.getByLabel('Title').fill('Orders API 2.4');
  await fresh.getByLabel('New team name').fill('Orders');
  await fresh.getByLabel('New product name').fill('Orders API');
  await fresh.getByLabel('Begins').fill('2026-11-24T10:00');
  await fresh.getByLabel('Finishes').fill('2026-11-24T11:00');
  await fresh.getByRole('button', { name: 'Add release' }).click();
  await page.keyboard.press('Escape');
  // Seven weeks away: nothing to look at yet.
  await expect(page.getByRole('region', { name: 'Needs attention' })).toContainText('nothing overdue, and nothing in the next 7 days that is not ready.');
});
