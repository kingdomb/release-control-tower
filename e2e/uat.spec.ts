import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import ExcelJS from 'exceljs';
import { readFile } from 'node:fs/promises';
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
const GAP = 'Payments API 4.1 → Production';
const card = (page: Page) => page.locator('[data-uat-release="rel-m1-payments-prod"]');
const total = (page: Page, name: string) => page.locator(`[data-uat-total="${name}"]`);

/** Save what a download button produces and return its bytes. */
async function download(page: Page, button: string) {
  const wait = page.waitForEvent('download');
  await page.getByRole('button', { name: button }).click();
  const file = await wait;
  return { name: file.suggestedFilename(), data: await readFile(await file.path()) };
}

test('UAT: the gap is a warning; results are entered, the release signed off, and the warning clears', async ({ page }) => {
  await open(page);
  // One release in the demo has unfinished UAT. It is flagged, at the lowest severity, and says it does not stop the release.
  const warning = panel(page).locator('ol > li', { hasText: 'UAT not signed off' });
  await expect(warning).toHaveCount(1);
  await expect(warning).toContainText(GAP);
  await expect(warning).toContainText('has 1 failed UAT journey out of 3');
  await expect(warning).toContainText('This is a warning; it does not stop the release.');

  await header(page, 'UAT');
  await expect(page.getByRole('heading', { level: 1, name: 'User acceptance testing' })).toBeVisible();
  await expect(card(page)).toContainText('Failed');
  await expect(card(page)).toContainText('1 failed, 1 of 3 journeys passed');
  await expect(total(page, 'failed')).toContainText('1');
  await expect(total(page, 'open')).toContainText('0 blocked, 1 not run');
  await expect(page.locator('[data-uat-owed] tbody tr')).toHaveCount(2);
  await axe(page, 'uat');
  await page.screenshot({ path: 'qa-output/uat.png', fullPage: true });

  // Results that arrive by email are typed straight in.
  for (const select of await card(page).getByRole('combobox').all()) await select.selectOption('pass');
  await expect(card(page)).toContainText('Passed, not signed off');
  await expect(card(page)).toContainText('All 3 passed, waiting for sign-off');
  await expect(page.getByText('None. Every journey in this round has passed.')).toBeVisible();
  await expect(total(page, 'failed')).toContainText('0');

  // Passed but not signed off is still a warning. Sign it off in the release details.
  await card(page).getByRole('button', { name: `Open ${GAP}` }).click();
  await expect(panel(page).locator('ol > li', { hasText: 'UAT not signed off' })).toContainText('passed all 3 UAT journeys but is not signed off');
  const drawer = page.getByRole('dialog');
  const uat = drawer.getByRole('group', { name: 'User acceptance testing (UAT)' });
  await expect(uat.getByRole('list', { name: 'UAT journeys' }).getByRole('listitem')).toHaveCount(3);
  await uat.scrollIntoViewIfNeeded();
  await axe(page, 'drawer-uat');
  await uat.getByLabel('Signed off by').fill('Product owner');
  await uat.getByLabel('Signed off on').fill('2026-10-23');
  await drawer.getByRole('button', { name: 'Preview impact' }).click();
  await expect(drawer.getByText(/resolves/)).toContainText('1');
  await drawer.getByRole('button', { name: 'Save changes' }).click();
  await expect(panel(page).getByRole('heading', { name: /Conflicts \(8\)/ })).toBeVisible();
  await expect(panel(page).locator('ol > li', { hasText: 'UAT not signed off' })).toHaveCount(0);
});

test('UAT: a new Normal change to Production is flagged until it has journeys and a sign-off, or is marked as not needing UAT', async ({ page }) => {
  await open(page);
  await page.getByRole('button', { name: 'Go live: clear demo data' }).click();
  await page.getByRole('button', { name: 'Add a release' }).click();
  const fresh = page.getByRole('dialog', { name: 'New release' });
  await fresh.getByLabel('Title').fill('Orders API 2.4');
  await fresh.getByLabel('New team name').fill('Orders');
  await fresh.getByLabel('New product name').fill('Orders API');
  await fresh.getByLabel('Begins').fill('2026-10-24T10:00');
  await fresh.getByLabel('Finishes').fill('2026-10-24T11:00');
  await fresh.getByRole('button', { name: 'Add release' }).click();

  const drawer = page.getByRole('dialog');
  const uat = drawer.getByRole('group', { name: 'User acceptance testing (UAT)' });
  await expect(uat).toContainText('Nothing recorded');
  await expect(panel(page).locator('ol > li', { hasText: 'UAT not signed off' })).toContainText('has no UAT results recorded');
  await drawer.getByLabel(/Rollback plan/).fill('Redeploy 2.3.');
  await drawer.getByLabel(/Test plan/).fill('Smoke tests.');

  // Two journeys, one passed.
  await uat.getByRole('button', { name: 'Add a journey' }).click();
  await uat.getByLabel('Journey 1', { exact: true }).fill('Place an order');
  await uat.getByLabel('Tester').fill('Alex');
  await uat.getByLabel('Result').selectOption('pass');
  await uat.getByRole('button', { name: 'Add a journey' }).click();
  await uat.getByLabel('Journey 2', { exact: true }).fill('Refund an order');
  await expect(uat).toContainText('1 still to run, 1 of 2 journeys passed');
  await drawer.getByRole('button', { name: 'Preview impact' }).click();
  await drawer.getByRole('button', { name: 'Save changes' }).click();
  const warning = panel(page).locator('ol > li', { hasText: 'UAT not signed off' });
  await expect(warning).toContainText('has 1 of 2 UAT journeys still to run');
  await expect(panel(page).getByRole('heading', { name: /Conflicts \(1\)/ })).toBeVisible();

  // The round page lists it, and nothing stops the release from being kept on the calendar.
  await header(page, 'UAT');
  await expect(page.locator('[data-uat-release]')).toHaveCount(1);
  await expect(page.locator('[data-uat-owed] tbody tr')).toHaveCount(1);
  await expect(page.locator('[data-uat-owed] tbody tr')).toContainText('Nobody assigned');
  await page.getByRole('button', { name: 'Back to calendar' }).click();

  // Marking it as not needing UAT clears the warning without any results.
  await page.locator('.fc-daygrid-event', { hasText: 'Orders API 2.4' }).click();
  await uat.getByLabel('This release does not need UAT').check();
  await drawer.getByRole('button', { name: 'Preview impact' }).click();
  await drawer.getByRole('button', { name: 'Save changes' }).click();
  await expect(panel(page).getByRole('heading', { name: /Conflicts \(0\)/ })).toBeVisible();
});

test('UAT: a form goes out as Excel, comes back filled in, and a ServiceNow-style CSV is read too', async ({ page }) => {
  await open(page);
  await header(page, 'UAT');

  // The form for testers: every journey, with a drop-down for the result.
  const form = await download(page, 'Download form for testers');
  expect(form.name).toBe('uat-form-2026-10-07.xlsx');
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(form.data as unknown as ArrayBuffer);
  const ws = wb.worksheets[0]!;
  expect(ws.name).toBe('UAT results');
  const ids: string[] = [];
  ws.eachRow((row) => {
    const id = String(row.getCell(1).value ?? '');
    if (id.startsWith('uat-')) ids.push(id);
    // A tester fills in the two outstanding journeys.
    if (id === 'uat-rel-m1-payments-prod-2') {
      row.getCell(6).value = 'Pass';
      row.getCell(9).value = 'Retested after the fix';
    }
    if (id === 'uat-rel-m1-payments-prod-3') {
      row.getCell(5).value = 'Alex';
      row.getCell(6).value = 'Pass';
      row.getCell(7).value = '2026-10-22';
      row.getCell(8).value = 'TASK0042';
    }
  });
  expect(ids.length).toBeGreaterThanOrEqual(15);
  const filled = Buffer.from((await wb.xlsx.writeBuffer()) as ArrayBuffer);

  await page.getByLabel('Results file').setInputFiles({ name: 'uat-form-filled.xlsx', mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', buffer: filled });
  await expect(page.getByRole('status')).toContainText('2 results updated from “uat-form-filled.xlsx”.');
  await expect(card(page)).toContainText('All 3 passed, waiting for sign-off');
  await expect(card(page)).toContainText('TASK0042');
  await expect(card(page)).toContainText('Retested after the fix');

  // Results exported from another system as CSV, with its own column names and words. One row cannot be used.
  const csv = [
    'Number,Short description,State,Assigned to,Parent',
    `TASK0050,Check the receipt email,Closed Incomplete,Jo,${GAP}`,
    'TASK0051,Something unrelated,Closed Complete,Jo,Not a release',
  ].join('\n');
  await page.getByLabel('Results file').setInputFiles({ name: 'servicenow.csv', mimeType: 'text/csv', buffer: Buffer.from(csv) });
  await expect(page.getByRole('status')).toContainText('0 results updated, 1 new journey added from “servicenow.csv”. 1 row could not be used:');
  await expect(page.getByRole('status')).toContainText('Row 3: "Something unrelated" is not a listed journey and "Not a release" is not a release in the schedule.');
  await expect(card(page)).toContainText('Check the receipt email');
  await expect(card(page)).toContainText('1 failed, 3 of 4 journeys passed');

  // A file that is not a results table says so instead of doing nothing.
  await page.getByLabel('Results file').setInputFiles({ name: 'notes.csv', mimeType: 'text/csv', buffer: Buffer.from('Subject,Body\nHello,There\n') });
  await expect(page.getByRole('alert')).toContainText('No results table was found in “notes.csv”.');

  // The summary for the official record: status per release, every journey, and who to chase.
  const summary = await download(page, 'Export summary to Excel');
  expect(summary.name).toBe('uat-summary-2026-10-07.xlsx');
  const out = new ExcelJS.Workbook();
  await out.xlsx.load(summary.data as unknown as ArrayBuffer);
  expect(out.worksheets.map((w) => w.name)).toEqual(['Summary', 'Journeys', 'To chase']);
  const cells: string[] = [];
  out.getWorksheet('Summary')!.eachRow((row) => row.eachCell((c) => cells.push(String(c.value))));
  expect(cells).toContain(GAP);
  expect(cells).toContain('Failed');
  expect(cells).toContain('Signed off');
});

test('reports save as PDF: DORA with all four charts, and the UAT round', async ({ page }) => {
  await open(page);
  await page.getByRole('button', { name: 'DORA metrics' }).click();
  await expect(page.getByRole('button', { name: 'Save as PDF' })).toBeVisible();
  // What the browser does when it prints: tell the page, switch to print styles.
  await page.emulateMedia({ media: 'print' });
  await page.evaluate(() => window.dispatchEvent(new Event('beforeprint')));
  await expect(page.locator('[data-print-chart]')).toHaveCount(4);
  await expect(page.getByText('Report for Everything together, generated')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Save as PDF' })).toBeHidden();
  await expect(page.getByRole('row').filter({ hasText: 'Tracked' }).first()).toBeVisible(); // the weekly table is opened for the report
  const dora = await page.pdf({ format: 'A4', printBackground: true });
  expect(dora.subarray(0, 5).toString()).toBe('%PDF-');
  expect((dora.toString('latin1').match(/\/Type\s*\/Page\b/g) ?? []).length).toBeGreaterThanOrEqual(3);
  await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));
  await page.emulateMedia({ media: 'screen' });
  await expect(page.locator('[data-print-chart]')).toHaveCount(0);

  // Excel export from the same page.
  const xlsx = await download(page, 'Export to Excel');
  expect(xlsx.name).toBe('dora-metrics-everything-together-2026-10-07.xlsx');
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(xlsx.data as unknown as ArrayBuffer);
  expect(wb.worksheets.map((w) => w.name)).toEqual(['Summary', 'By team', 'By product', 'Week by week', 'Deployments']);

  await page.getByRole('button', { name: 'Back to calendar' }).click();
  await header(page, 'UAT');
  await page.emulateMedia({ media: 'print' });
  await expect(page.getByRole('button', { name: 'Import results' })).toBeHidden();
  await expect(card(page)).toContainText('Fail');
  const uat = await page.pdf({ format: 'A4', printBackground: true });
  expect(uat.subarray(0, 5).toString()).toBe('%PDF-');
});
