import { expect, test, type Page } from '@playwright/test';
import { open } from './helpers';

test.use({ viewport: { width: 1280, height: 900 } });

const milestones = (page: Page) => page.getByRole('dialog', { name: 'Milestones' });
const card = (page: Page, name: string) => milestones(page).getByRole('region', { name: new RegExp(name) });

test('the demo has one milestone in each state, with the critical path numbered', async ({ page }) => {
  await open(page);
  await page.getByRole('button', { name: 'Milestones', exact: true }).click();

  const checkout = card(page, 'Checkout relaunch go-live');
  await expect(checkout).toContainText('Tight');
  await expect(checkout).toContainText('only 2h before it is due');
  // Three production releases back to back are the critical path; staging has days of room.
  await expect(checkout.getByText(/Critical path, step \d/)).toHaveCount(3);
  await expect(checkout.locator('tbody tr', { hasText: 'Cart Service 2.0 → Production' })).toContainText('Critical path, step 3');
  await expect(checkout.locator('tbody tr', { hasText: 'Payments API 4.1 → Staging/UAT' })).toContainText('12d 1h');

  await expect(card(page, 'Mobile app marketing launch')).toContainText('On track');
  const partner = card(page, 'Partner single sign-on launch');
  await expect(partner).toContainText('Late by 22h');
  await page.screenshot({ path: 'qa-output/milestones-dialog.png' });
});

test('showing a path marks its releases in every view and can be switched off', async ({ page }) => {
  await open(page);
  await page.getByRole('button', { name: 'Milestones', exact: true }).click();
  await card(page, 'Checkout relaunch go-live').getByRole('button', { name: 'Show on calendar' }).click();
  await expect(milestones(page)).toHaveCount(0);

  const status = page.getByRole('status').filter({ hasText: 'Showing the path to' });
  await expect(status).toContainText('Checkout relaunch go-live: 6 releases');
  await expect(page.getByLabel('Show path to milestone')).toHaveValue('ms-checkout-relaunch');

  await page.getByRole('button', { name: 'Timeline by team' }).click();
  // The timeline shows two weeks: three staging releases with room, three production ones on the critical path.
  await expect(page.locator('.strip[data-chain]')).toHaveCount(6);
  await expect(page.locator('.strip[data-chain="critical"]')).toHaveCount(3);
  const last = page.getByRole('button', { name: /^Cart Service 2\.0 → Production,/ });
  await expect(last).toHaveAccessibleName(/Critical path to Checkout relaunch go-live, step 3, 2h to spare\./);
  // The milestone's flag sits on its due day and is pressed while its path is shown.
  const flag = page.getByRole('button', { name: /Milestone: Checkout relaunch go-live/ });
  await expect(flag).toHaveAttribute('aria-pressed', 'true');
  await page.screenshot({ path: 'qa-output/milestone-path-timeline.png' });

  await flag.click();
  await expect(status).toHaveCount(0);
  await expect(page.locator('.strip[data-chain]')).toHaveCount(0);
});

test('release details show spare time and how much of it a freeze leaves usable', async ({ page }) => {
  await open(page);
  await page.getByLabel('Show path to milestone').selectOption({ label: 'Mobile app marketing launch' });
  await page.getByRole('button', { name: 'Timeline by team' }).click();
  await page.getByRole('button', { name: /^Android App 7\.3 → Production,/ }).click();

  const section = page.getByRole('dialog').getByRole('region', { name: 'Milestones and spare time' });
  await expect(section).toContainText('Spare time: 5d 1h.');
  await expect(section).toContainText('on the critical path');
  await expect(section.getByRole('note')).toContainText('Usable: 2d 7h.');
  await expect(section.getByRole('note')).toContainText('Mobile app-store submission freeze');
  await section.scrollIntoViewIfNeeded();
  await page.screenshot({ path: 'qa-output/spare-time-usable.png' });
});

test('what-if shows what a move does to the milestone', async ({ page }) => {
  await open(page);
  await page.getByLabel('Show path to milestone').selectOption({ label: 'Checkout relaunch go-live' });
  await page.getByRole('button', { name: 'Timeline by team' }).click();
  await page.getByRole('button', { name: 'Next week' }).click();
  const strip = page.getByRole('button', { name: /^Cart Service 2\.0 → Production,/ });
  // Three hours later: one more than the two hours of spare time.
  await strip.focus();
  for (let i = 0; i < 6; i++) await page.keyboard.press('Alt+ArrowRight');

  const whatIf = page.getByRole('region', { name: /What-if/ });
  await expect(whatIf).toContainText('Checkout relaunch go-live: 2h to spare');
  await expect(whatIf).toContainText('late by 1h');
  await whatIf.screenshot({ path: 'qa-output/whatif-milestone.png' });
  await page.getByRole('button', { name: 'Discard' }).click();
  await expect(whatIf).toHaveCount(0);
});

test('a milestone can be added, given a release, edited, and removed with undo', async ({ page }) => {
  await open(page);
  await page.getByRole('button', { name: 'Milestones', exact: true }).click();
  const dialog = milestones(page);
  await dialog.getByLabel('Name').fill('Pricing refresh');
  await dialog.getByLabel('Due').fill('2026-12-01T18:00');
  await dialog.getByRole('button', { name: 'Add milestone' }).click();

  const added = card(page, 'Pricing refresh');
  await expect(added).toContainText('Nothing assigned');
  const options = added.getByLabel(/Assign a release/).locator('option');
  const pick = (await options.allInnerTexts()).find((t) => t.startsWith('Pricing Engine'))!;
  await added.getByLabel(/Assign a release/).selectOption({ label: pick });
  await expect(added).toContainText('On track');
  await expect(added.locator('tbody tr')).toHaveCount(1);

  await added.getByRole('button', { name: 'Edit Pricing refresh' }).click();
  await dialog.getByLabel('Name').first().fill('Pricing refresh v2');
  await dialog.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(card(page, 'Pricing refresh v2')).toBeVisible();

  await card(page, 'Pricing refresh v2').getByRole('button', { name: 'Delete Pricing refresh v2' }).click();
  await expect(dialog.getByRole('region')).toHaveCount(3);
  await dialog.getByRole('button', { name: 'Done' }).click();
  await page.getByRole('button', { name: 'Undo' }).first().click();
  await page.getByRole('button', { name: 'Milestones', exact: true }).click();
  await expect(card(page, 'Pricing refresh v2')).toBeVisible();
});

test('a circular dependency is reported once and fixed by removing a link', async ({ page }) => {
  await open(page);
  const panel = page.getByRole('complementary', { name: 'Conflict panel' });
  await page.getByLabel('Show path to milestone').selectOption({ label: 'Checkout relaunch go-live' });
  await page.getByRole('button', { name: 'Timeline by team' }).click();
  // Make the first release of the chain wait for the last one.
  await page.getByRole('button', { name: /^Payments API 4\.1 → Staging\/UAT,/ }).click();
  const dialog = page.getByRole('dialog');
  const options = dialog.getByLabel('Add a release this one waits for').locator('option');
  const last = (await options.allInnerTexts()).find((t) => t.startsWith('Cart Service 2.0 → Production'))!;
  await dialog.getByLabel('Add a release this one waits for').selectOption({ label: last });
  await dialog.getByRole('button', { name: 'Preview impact' }).click();
  await dialog.getByRole('button', { name: 'Save changes' }).click();

  const circle = panel.locator('ol > li', { hasText: 'Circular dependency' });
  await expect(circle).toHaveCount(1);
  await expect(circle).toContainText('No dates can satisfy a circle');
  await expect(circle).toContainText('remove a "Waits for" link');
  await expect(panel.getByRole('heading', { name: /Conflicts \(11\)/ })).toBeVisible();
  await expect(page.getByLabel('Show path to milestone')).toHaveValue('ms-checkout-relaunch');
  await page.getByRole('button', { name: 'Milestones', exact: true }).click();
  await expect(card(page, 'Checkout relaunch go-live')).toContainText('Cannot be planned');
  await milestones(page).getByRole('button', { name: 'Done' }).click();

  // Fix it where the guide says to: remove the link in the release details.
  await circle.getByRole('button', { name: /Payments API 4\.1 → Staging/ }).click();
  await dialog.getByRole('button', { name: /^Remove link to Cart Service 2\.0 → Production/ }).click();
  await dialog.getByRole('button', { name: 'Preview impact' }).click();
  await dialog.getByRole('button', { name: 'Save changes' }).click();
  await expect(panel.getByRole('heading', { name: /Conflicts \(10\)/ })).toBeVisible();
});

test('the user guide opens in the app, lists its limitations, and returns to the calendar', async ({ page }) => {
  await open(page);
  await page.getByRole('button', { name: 'User guide' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Release Control Tower: user guide' })).toBeVisible();
  await page.getByRole('navigation', { name: 'Guide contents' }).getByRole('link', { name: 'Limitations' }).click();
  await expect(page.getByRole('heading', { level: 2, name: 'Limitations' })).toBeInViewport();
  await expect(page.getByText('Working time knows nothing about public holidays or leave.')).toBeVisible();
  await page.screenshot({ path: 'qa-output/user-guide.png' });
  // The index at the top goes straight to a section.
  const index = page.getByRole('table').filter({ hasText: 'Looking for' });
  await index.getByRole('link', { name: 'Restoring a backup from the folder' }).first().click();
  await expect(page.getByRole('heading', { level: 3, name: 'Restoring a backup from the folder' })).toBeInViewport();
  await expect(page).toHaveURL(/#guide-restoring-a-backup-from-the-folder$/);
  await page.getByRole('button', { name: 'Back to calendar' }).click();
  await expect(page.getByRole('complementary', { name: 'Conflict panel' })).toBeVisible();
});
