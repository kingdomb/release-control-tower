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
const setupTab = async (page: Page, tab: string) => {
  await header(page, 'Set up');
  await page.getByRole('dialog', { name: 'Set up' }).getByRole('group', { name: 'What to set up' }).getByRole('button', { name: tab }).click();
  return page.getByRole('dialog', { name: 'Set up' });
};
const panel = (page: Page) => page.getByRole('complementary', { name: 'Conflict panel' });

// "Now" is Wed 7 Oct 2026, 08:00 in New York.
test('repeating windows: one form makes a weekly series that can be changed or removed together', async ({ page }) => {
  await open(page);
  await page.getByRole('button', { name: 'Go live: clear demo data' }).click();

  // A Normal change to Production on the third Saturday. With no maintenance window set up at all, that rule is off.
  await page.getByRole('button', { name: 'Add a release' }).click();
  const fresh = page.getByRole('dialog', { name: 'New release' });
  await fresh.getByLabel('Title').fill('Orders API 2.4');
  await fresh.getByLabel('New team name').fill('Orders');
  await fresh.getByLabel('New product name').fill('Orders API');
  await fresh.getByLabel('Begins').fill('2026-10-24T10:00');
  await fresh.getByLabel('Finishes').fill('2026-10-24T11:00');
  await fresh.getByRole('button', { name: 'Add release' }).click();
  const drawer = page.getByRole('dialog');
  await drawer.getByLabel(/Rollback plan/).fill('Redeploy 2.3.');
  await drawer.getByLabel(/Test plan/).fill('Smoke tests.');
  // This test is about windows; UAT has its own.
  await drawer.getByLabel('This release does not need UAT').check();
  await drawer.getByRole('button', { name: 'Preview impact' }).click();
  await drawer.getByRole('button', { name: 'Save changes' }).click();
  await expect(panel(page).getByRole('heading', { name: /Conflicts \(0\)/ })).toBeVisible();

  // One form: every Saturday 09:00-17:00 for four weeks.
  const setup = await setupTab(page, 'Windows');
  await setup.getByLabel('Name').fill('Saturday maintenance');
  await setup.getByLabel('From').fill('2026-10-10T09:00');
  await setup.getByLabel('Until').fill('2026-10-10T17:00');
  await setup.getByLabel('Applies to environment').selectOption({ label: 'Production' });
  await setup.getByLabel('Repeat every week').check();
  await setup.getByLabel(/For how many weeks/).fill('4');
  await axe(page, 'windows-repeat');
  await setup.getByRole('button', { name: 'Add 4 windows' }).click();
  const list = setup.getByRole('list', { name: 'Windows' });
  await expect(list.getByRole('listitem')).toHaveCount(4);
  await expect(list.getByRole('listitem').nth(2)).toContainText('Sat 24 Oct, 09:00 – 17:00');
  await expect(list.getByRole('listitem').nth(2)).toContainText('one of 4 weekly');
  // The release is inside the third Saturday's window, so there is still nothing to flag.
  await expect(panel(page).getByRole('heading', { name: /Conflicts \(0\)/ })).toBeVisible();

  // Change one, applying it to the whole series: start at 12:00 instead. The release at 10:00 is outside again.
  await list.getByRole('button', { name: /^Change Saturday maintenance, Sat 10 Oct/ }).click();
  await expect(setup.getByRole('heading', { name: 'Change “Saturday maintenance”' })).toBeVisible();
  await expect(setup.getByLabel(/Change all 4 windows/)).toBeChecked();
  await setup.getByLabel('From').fill('2026-10-10T12:00');
  await setup.getByLabel('Name').fill('Weekend maintenance');
  await setup.getByRole('button', { name: 'Save changes' }).click();
  await expect(list.getByRole('listitem').filter({ hasText: 'Weekend maintenance' })).toHaveCount(4);
  await expect(list.getByRole('listitem').nth(2)).toContainText('Sat 24 Oct, 12:00 – 17:00');
  await expect(panel(page).locator('ol > li')).toContainText('Guardrail violation');

  // Change only one back; the others keep 12:00.
  await list.getByRole('button', { name: /^Change Weekend maintenance, Sat 24 Oct/ }).click();
  await setup.getByLabel(/Change all 4 windows/).uncheck();
  await setup.getByLabel('From').fill('2026-10-24T09:00');
  await setup.getByRole('button', { name: 'Save changes' }).click();
  await expect(list.getByRole('listitem').nth(2)).toContainText('Sat 24 Oct, 09:00 – 17:00');
  await expect(list.getByRole('listitem').nth(1)).toContainText('Sat 17 Oct, 12:00 – 17:00');
  await expect(panel(page).getByRole('heading', { name: /Conflicts \(0\)/ })).toBeVisible();

  // Remove one, then the rest together.
  await list.getByRole('button', { name: /^Remove Weekend maintenance, Sat 10 Oct/ }).click();
  await expect(list.getByRole('listitem')).toHaveCount(3);
  await list.getByRole('button', { name: 'Remove all 3 Weekend maintenance windows' }).first().click();
  await expect(setup.getByText('No windows yet.')).toBeVisible();
});

test('bookings can be changed; teams and products renamed and moved', async ({ page }) => {
  await open(page);
  const setup = await setupTab(page, 'Bookings');
  const bookings = setup.getByRole('list', { name: 'Bookings' });
  await expect(bookings.getByRole('listitem')).toHaveCount(4);
  await bookings.getByRole('button', { name: /^Change Load test/ }).click();
  await setup.getByLabel('What for').fill('Soak test');
  await setup.getByLabel('Booked by').fill('Performance');
  await axe(page, 'bookings-edit');
  await setup.getByRole('button', { name: 'Save changes' }).click();
  await expect(bookings.getByText('Soak test')).toBeVisible();
  await expect(bookings.getByText('Load test')).toHaveCount(0);
  await expect(bookings.getByRole('listitem')).toHaveCount(4);

  await setup.getByRole('group', { name: 'What to set up' }).getByRole('button', { name: 'Teams and products' }).click();
  await setup.getByRole('button', { name: 'Rename team Checkout' }).click();
  await setup.getByLabel('Team name').fill('Checkout and Cart');
  await axe(page, 'teams-rename');
  await setup.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(setup.locator('strong', { hasText: 'Checkout and Cart' })).toBeVisible();

  // Move a product to another team, renaming it on the way.
  await setup.getByRole('button', { name: 'Change product Card Vault' }).click();
  await setup.getByLabel('Product name').fill('Card Vault Service');
  await setup.getByLabel('Team', { exact: true }).selectOption({ label: 'Identity' });
  await setup.getByRole('button', { name: 'Save', exact: true }).click();
  await setup.getByRole('button', { name: 'Done' }).click();

  // The new names are used everywhere, and nothing lost its releases or conflicts.
  await expect(page.getByLabel('Team', { exact: true }).locator('option', { hasText: 'Checkout and Cart' })).toHaveCount(1);
  await expect(panel(page).getByRole('heading', { name: /Conflicts \(10\)/ })).toBeVisible();
  await page.getByRole('button', { name: 'Regular calendar' }).click();
  await page.getByLabel('Team', { exact: true }).selectOption({ label: 'Identity' });
  await expect(page.getByLabel('Product')).toContainText('Card Vault Service');
});

test('systems: set up on screen, chosen in release details, and a shared system is flagged', async ({ page }) => {
  await open(page);
  await page.getByRole('button', { name: 'Go live: clear demo data' }).click();
  let setup = await setupTab(page, 'Systems');
  await expect(setup.getByText('No systems yet.')).toBeVisible();
  await setup.getByLabel('New system').fill('Orders Database');
  await setup.getByRole('button', { name: 'Add system' }).click();
  await setup.getByLabel('New system').fill('Orders App');
  await setup.getByLabel('Depends on').selectOption({ label: 'Orders Database' });
  await setup.getByRole('button', { name: 'Add system' }).click();
  const systems = setup.getByRole('list', { name: 'Systems' });
  await expect(systems.getByRole('listitem').filter({ hasText: 'Orders App' })).toContainText('Depends on Orders Database');
  // A system cannot be made to depend on something that depends on it.
  await systems.getByRole('button', { name: 'Change system Orders Database' }).click();
  await expect(setup.getByLabel('Depends on').locator('option')).toHaveText(['Nothing']);
  await axe(page, 'systems');
  await setup.getByRole('button', { name: 'Cancel' }).click();
  await setup.getByRole('button', { name: 'Done' }).click();

  // Two releases for different products, overlapping in time, both touching the database.
  const add = async (title: string, product: string, env: string, begins: string, finishes: string) => {
    await page.getByRole('button', { name: /^(Add a release|New release)$/ }).first().click();
    const fresh = page.getByRole('dialog', { name: 'New release' });
    await fresh.getByLabel('Title').fill(title);
    if (await fresh.getByLabel('New team name').count()) await fresh.getByLabel('New team name').fill('Orders');
    else await fresh.getByLabel('Product', { exact: true }).selectOption({ label: 'New product…' });
    await fresh.getByLabel('New product name').fill(product);
    await fresh.getByLabel('Environment').selectOption({ label: env });
    await fresh.getByLabel('Change class').selectOption('standard');
    await fresh.getByLabel('Begins').fill(begins);
    await fresh.getByLabel('Finishes').fill(finishes);
    await fresh.getByRole('button', { name: 'Add release' }).click();
    const drawer = page.getByRole('dialog');
    await expect(drawer.getByRole('group', { name: 'Systems it touches' })).toBeVisible();
    await drawer.getByLabel('Orders Database').check();
    await drawer.getByRole('button', { name: 'Preview impact' }).click();
    await drawer.getByRole('button', { name: 'Save changes' }).click();
  };
  await add('Orders API 2.4', 'Orders API', 'Dev', '2026-10-08T10:00', '2026-10-08T12:00');
  await expect(panel(page).getByRole('heading', { name: /Conflicts \(0\)/ })).toBeVisible();
  await add('Billing sync 1.1', 'Billing sync', 'Staging/UAT', '2026-10-08T11:00', '2026-10-08T13:00');
  await expect(panel(page).locator('ol > li')).toContainText('Time overlap');
  await expect(panel(page).locator('ol > li')).toContainText('Orders Database');

  // In use now, so it cannot be removed.
  setup = await setupTab(page, 'Systems');
  await expect(setup.getByRole('list', { name: 'Systems' }).getByRole('listitem').filter({ has: page.locator('strong', { hasText: 'Orders Database' }) })).toContainText('touched by 2 releases');
  await expect(setup.getByRole('button', { name: 'Remove system Orders Database' })).toBeDisabled();
});

test('working time: spare time switches from clock hours to working hours everywhere', async ({ page }) => {
  await open(page);
  // The demo's Mobile launch: 5 days 1 hour on the clock.
  await header(page, 'Milestones');
  const mobile = page.getByRole('dialog', { name: 'Milestones' }).getByRole('region', { name: /Mobile app marketing launch/ });
  await expect(mobile).toContainText('5d 1h before it is due');
  await expect(mobile.getByRole('columnheader', { name: 'Spare time', exact: true })).toBeVisible();
  await page.getByRole('dialog', { name: 'Milestones' }).getByRole('button', { name: 'Done' }).click();

  const setup = await setupTab(page, 'Working time');
  await expect(setup.getByLabel('Mon')).toBeDisabled();
  await setup.getByLabel('Count spare time in working hours only').check();
  await expect(setup.getByLabel('Mon')).toBeChecked();
  await expect(setup.getByLabel('Sat')).not.toBeChecked();
  await expect(setup.getByLabel('Work begins at')).toHaveValue('9');
  await axe(page, 'working-time');
  await setup.getByRole('button', { name: 'Save working time' }).click();
  await expect(setup.getByText(/^Saved\./)).toBeVisible();
  await setup.getByRole('button', { name: 'Done' }).click();

  // Android production finishes Fri 23 Oct 13:00 New York; due Wed 28 Oct 14:00.
  // Working hours 9-17, Mon-Fri: Fri 4h + Mon 8h + Tue 8h + Wed 5h = 25h = 3 working days 1h.
  await header(page, 'Milestones');
  await expect(mobile).toContainText('3 working days 1h before it is due');
  await expect(mobile.getByRole('columnheader', { name: 'Spare time (working hours)' })).toBeVisible();
  // The Checkout relaunch finishes on a Saturday afternoon with the milestone that evening: no working hours at all.
  const checkout = page.getByRole('dialog', { name: 'Milestones' }).getByRole('region', { name: /Checkout relaunch go-live/ });
  await expect(checkout).toContainText('only 0h before it is due');
  await page.screenshot({ path: 'qa-output/working-time-milestones.png' });
  await page.getByRole('dialog', { name: 'Milestones' }).getByRole('button', { name: 'Done' }).click();

  // Release details use the same clock, for spare time and for the usable part of it.
  await page.getByLabel('Show path to milestone').selectOption({ label: 'Mobile app marketing launch' });
  await page.getByRole('button', { name: 'Timeline by team' }).click();
  await page.getByRole('button', { name: /^Android App 7\.3 → Production,/ }).click();
  const section = page.getByRole('dialog').getByRole('region', { name: 'Milestones and spare time' });
  await expect(section).toContainText('Spare time: 3 working days 1h (working hours).');
  // Usable until the freeze begins Sun 20:00: only Friday afternoon's four working hours.
  await expect(section.getByRole('note')).toContainText('Usable: 4h.');
});
