import { expect, test } from '@playwright/test';
import { open } from './helpers';

test.use({ viewport: { width: 1280, height: 900 } });

test('DORA metrics: four tiles against baseline, a bar graph per metric, and two pie charts', async ({ page }) => {
  await open(page);
  await page.getByRole('button', { name: 'DORA metrics' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'DORA metrics' })).toBeVisible();
  await expect(page.getByRole('note').first()).toContainText('Demo data.');

  // All four metrics, each with a tracked figure, its baseline, and a verdict.
  const tiles = page.locator('[data-metric]');
  await expect(tiles).toHaveCount(4);
  for (const name of ['Deployment Frequency', 'Lead Time for Changes', 'Mean Time to Recovery (MTTR)', 'Change Failure Rate']) {
    const tile = tiles.filter({ hasText: name });
    await expect(tile).toContainText('Baseline:');
    await expect(tile).toContainText('Better');
  }
  await expect(tiles.filter({ hasText: 'Deployment Frequency' })).toContainText(/Better: up \d+%/);
  await expect(tiles.filter({ hasText: 'Change Failure Rate' })).toContainText(/Better: down \d+%/);

  // Bar graph: 24 weekly bars, switchable between the four metrics.
  const bars = page.getByRole('img', { name: /Deployment Frequency by week/ });
  await expect(bars).toBeVisible();
  await expect(bars.locator('path')).toHaveCount(24);
  await expect(bars).toContainText('Baseline average');
  await page.getByRole('group', { name: 'Metric to chart' }).getByRole('button', { name: 'Failure rate' }).click();
  await expect(page.getByRole('img', { name: /Change Failure Rate by week/ })).toBeVisible();
  await page.getByRole('group', { name: 'Metric to chart' }).getByRole('button', { name: 'Frequency' }).click();

  // Hovering a bar shows that week's figure.
  await bars.scrollIntoViewIfNeeded();
  const box = (await bars.boundingBox())!;
  await page.mouse.move(box.x + box.width * 0.9, box.y + box.height * 0.5);
  await expect(page.getByText(/Tracked · week of/)).toBeVisible();

  // Pie charts: outcomes for each period, with every share in the legend.
  await expect(page.getByRole('img', { name: 'Deployment outcomes in the baseline period' })).toBeVisible();
  await expect(page.getByRole('img', { name: 'Deployment outcomes in the tracked period' })).toBeVisible();
  await expect(page.getByRole('listitem').filter({ hasText: /Failed, restored within 4 hours: \d+/ })).toHaveCount(2);

  // The same figures as a table.
  await page.getByText('Weekly figures as a table').click();
  await expect(page.getByRole('row').filter({ hasText: 'Tracked' })).toHaveCount(12);
  await page.screenshot({ path: 'qa-output/dora.png', fullPage: true });

  await page.getByRole('button', { name: 'Back to calendar' }).click();
  await expect(page.getByRole('complementary', { name: 'Conflict panel' })).toBeVisible();
});

test('DORA metrics: collective by default, and by team or by product', async ({ page }) => {
  await open(page);
  await page.getByRole('button', { name: 'DORA metrics' }).click();
  const scope = page.getByLabel('Show the metrics for');
  await expect(scope).toHaveValue('');
  const tile = page.locator('[data-metric="frequency"]');
  const collective = await tile.innerText();

  // Compare by team: one row per team, each with its own figures.
  const byTeam = page.locator('table[data-compare="team"]');
  await expect(byTeam.locator('tbody tr')).toHaveCount(15);
  await expect(byTeam.locator('tbody tr').filter({ hasText: 'Checkout' })).toContainText(/per week/);
  await page.getByRole('group', { name: 'Compare by' }).getByRole('button', { name: 'By product' }).click();
  await expect(page.locator('table[data-compare="product"] tbody tr')).toHaveCount(22);
  await page.screenshot({ path: 'qa-output/dora-compare.png', fullPage: true });

  // Selecting a name narrows every tile and chart to it.
  await page.getByRole('group', { name: 'Compare by' }).getByRole('button', { name: 'By team' }).click();
  await byTeam.getByRole('button', { name: 'Checkout', exact: true }).click();
  await expect(scope).toHaveValue('t:team-checkout');
  await expect(page.getByRole('heading', { name: 'The four metrics: Checkout' })).toBeVisible();
  expect(await tile.innerText()).not.toBe(collective);
  await expect(tile).toContainText('Baseline:');
  await expect(page.getByRole('img', { name: /Deployment Frequency by week/ })).toBeVisible();
  await expect(page.getByText('Baseline settings', { exact: true })).toHaveCount(0);

  // One product, from the list.
  await scope.selectOption({ label: 'Payments API' });
  await expect(page.getByRole('heading', { name: 'The four metrics: Payments API' })).toBeVisible();

  // And back to everything together.
  await scope.selectOption({ label: 'Everything together (collective)' });
  expect(await tile.innerText()).toBe(collective);
  await expect(page.getByText('Baseline settings', { exact: true })).toBeVisible();
});
