// Regenerate README screenshots: `npm run build && npx vite preview --port 4173 &` then `node scripts/screenshots.mjs`.
import { chromium } from '@playwright/test';

const BASE = process.env.BASE ?? 'http://localhost:4173/release-control-tower/';
const NOW = new Date('2026-10-07T12:00:00Z');
const OUT = 'docs/screenshots';

const browser = await chromium.launch();
async function page(width, height = 900) {
  const ctx = await browser.newContext({ viewport: { width, height }, timezoneId: 'America/New_York', deviceScaleFactor: 1 });
  const p = await ctx.newPage();
  await p.clock.setFixedTime(NOW);
  await p.goto(BASE);
  await p.getByRole('heading', { name: 'Release Control Tower' }).waitFor();
  return p;
}

/** The focused label in a release's heading shows its explanation, which would cover part of the picture. */
const noTooltip = (p) => p.evaluate(() => document.activeElement?.blur());

let p = await page(1440);
await p.screenshot({ path: `${OUT}/integrated-month.png` });
await p.getByRole('button', { name: 'Timeline by team' }).click();
await p.screenshot({ path: `${OUT}/timeline-by-team.png` });
await p.getByRole('button', { name: 'Environments' }).click();
await p.screenshot({ path: `${OUT}/environments.png` });
await p.close();

p = await page(1440);
await p.getByRole('button', { name: 'Next month' }).click();
// A release to Production, because the blackout on 10 to 12 November applies to Production.
const strip = p.locator('.fc-daygrid-event:visible', { hasText: 'Partner Gateway 2.3 → Production' }).first();
const a = await strip.boundingBox();
const b = await p.locator('td.fc-daygrid-day[data-date="2026-11-11"] .fc-daygrid-day-frame').boundingBox();
await p.mouse.move(a.x + 30, a.y + a.height / 2);
await p.mouse.down();
await p.mouse.move(a.x + 40, a.y + 10, { steps: 3 });
await p.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 12 });
await p.mouse.up();
await p.getByRole('region', { name: /What-if/ }).getByText(/falls inside blackout window|falls inside.*blackout/).first().waitFor();
await p.screenshot({ path: `${OUT}/what-if-blackout.png` });
await p.close();

// Milestones: the path on the timeline, the dialog, and spare time in the release details.
p = await page(1440);
await p.getByLabel('Show path to milestone').selectOption({ label: 'Checkout relaunch go-live' });
await p.getByRole('button', { name: 'Timeline by team' }).click();
await p.waitForTimeout(300);
await p.screenshot({ path: `${OUT}/milestone-path.png` });
await p.getByRole('button', { name: 'Milestones', exact: true }).click();
await p.getByRole('dialog', { name: 'Milestones' }).waitFor();
await p.screenshot({ path: `${OUT}/milestones.png` });
await p.close();

p = await page(1440);
await p.getByLabel('Show path to milestone').selectOption({ label: 'Mobile app marketing launch' });
await p.getByRole('button', { name: 'Timeline by team' }).click();
await p.getByRole('button', { name: /^Android App 7\.3 → Production,/ }).click();
await p.getByRole('region', { name: 'Milestones and spare time' }).scrollIntoViewIfNeeded();
await noTooltip(p);
await p.screenshot({ path: `${OUT}/spare-time.png` });
await p.close();

p = await page(1280);
await p.getByRole('button', { name: 'CAB agenda' }).click();
await p.getByRole('button', { name: 'Next week' }).click();
await p.emulateMedia({ media: 'print' });
await p.screenshot({ path: `${OUT}/cab-agenda.png`, fullPage: true });
await p.close();

p = await page(1280, 1500);
await p.getByRole('button', { name: 'DORA metrics' }).click();
await p.getByRole('heading', { level: 1, name: 'DORA metrics' }).waitFor();
await p.screenshot({ path: `${OUT}/dora.png` });
await p.close();

p = await page(1280, 1300);
await p.getByRole('navigation', { name: 'Data actions' }).getByRole('button', { name: 'UAT', exact: true }).click();
await p.getByRole('heading', { level: 1, name: 'User acceptance testing' }).waitFor();
const rounds = await p.getByLabel('Round', { exact: true }).locator('option').allInnerTexts();
await p.getByLabel('Round', { exact: true }).selectOption({ label: rounds.find((t) => t.startsWith('For milestone: Checkout relaunch')) });
await p.screenshot({ path: `${OUT}/uat.png` });
await p.close();

p = await page(1280, 1300);
await p.getByRole('navigation', { name: 'Data actions' }).getByRole('button', { name: 'Readiness', exact: true }).click();
await p.getByRole('heading', { level: 1, name: 'Readiness review' }).waitFor();
const reviewing = await p.getByLabel('Reviewing').locator('option').allInnerTexts();
await p.getByLabel('Reviewing').selectOption({ label: reviewing.find((t) => t.startsWith('For milestone: Checkout relaunch')) });
await p.screenshot({ path: `${OUT}/readiness.png` });
await p.close();

// ---------- added features ----------
const header = (p, name) => p.getByRole('navigation', { name: 'Data actions' }).getByRole('button', { name, exact: true }).click();
/** Bring part of a dialog to the top of its scrolling area. */
const toTop = (locator) => locator.evaluate((el) => el.scrollIntoView({ block: 'start' }));
const setup = async (p, tab) => {
  await header(p, 'Set up');
  const d = p.getByRole('dialog', { name: 'Set up' });
  await d.getByRole('group', { name: 'What to set up' }).getByRole('button', { name: tab, exact: true }).click();
  return d;
};

p = await page(1280, 800);
await p.getByRole('region', { name: 'Needs attention' }).locator('summary').click();
await p.screenshot({ path: `${OUT}/needs-attention.png` });
await p.close();

// A release's strategy, feature flag and temporary environment; then its gates.
p = await page(1280, 1000);
await p.getByRole('complementary', { name: 'Conflict panel' }).locator('ol > li', { hasText: 'Environment double-booking' }).getByRole('button', { name: /Search Indexer 2\.0/ }).first().click();
let d = p.getByRole('dialog');
await d.getByLabel('How it is deployed').selectOption({ label: 'Canary' });
await d.getByLabel('It is behind a feature flag').check();
await d.getByLabel('Flag name (optional)').fill('new-search');
await d.getByLabel('It uses its own temporary (ephemeral) environment').check();
await toTop(d.getByRole('group', { name: 'Schedule' }));
await p.screenshot({ path: `${OUT}/deployment-and-flag.png` });
await p.close();

p = await page(1280, 900);
await p.getByRole('complementary', { name: 'Conflict panel' }).locator('ol > li', { hasText: 'Release gate not passed' }).getByRole('button', { name: /Payments API 4\.0/ }).first().click();
await toTop(p.getByRole('dialog').getByRole('group', { name: 'Release gates' }));
await noTooltip(p);
await p.mouse.move(300, 850);
await p.screenshot({ path: `${OUT}/release-gates.png` });
await p.close();

p = await page(1280, 900);
await header(p, 'UAT');
await p.getByRole('button', { name: 'Open iOS App 4.9 → Production' }).click();
d = p.getByRole('dialog');
await d.getByLabel('Status').selectOption('completed');
await d.getByLabel('Work began (first commit)').fill('2026-10-05T09:00');
await d.getByLabel('Review held on').fill('2026-10-11');
await d.getByLabel('What we learned').fill('The store review took a day longer than planned.');
await d.getByLabel('What we will change').fill('Submit two days earlier. Name the previous build in the rollback plan.');
await toTop(d.getByRole('group', { name: 'How it went' }));
await p.mouse.move(300, 850);
await p.screenshot({ path: `${OUT}/post-release-review.png` });
await p.close();

p = await page(1280, 900);
await setup(p, 'Environments');
await p.screenshot({ path: `${OUT}/setup-environments.png` });
await p.close();

p = await page(1280, 900);
await setup(p, 'Windows');
await p.screenshot({ path: `${OUT}/setup-windows.png` });
await p.close();

p = await page(1280, 900);
await setup(p, 'Gates');
await p.screenshot({ path: `${OUT}/setup-gates.png` });
await p.close();

p = await page(1280, 900);
await header(p, 'Import');
d = p.getByRole('dialog', { name: 'Import a schedule' });
await d.locator('input[type=file]').setInputFiles({
  name: 'team-schedule.csv',
  mimeType: 'text/csv',
  buffer: Buffer.from('title,team,product,environment,start,end\nPartner Portal 1.0 → Staging,Partners,Partner Portal,staging,2026-10-20 10:00,2026-10-20 12:00\nPartner Portal 1.0 → Production,Partners,Partner Portal,prod,2026-10-27 12:00,2026-10-27 10:00'),
});
await d.getByRole('heading', { name: '3. Review' }).scrollIntoViewIfNeeded();
await d.getByText('Rejected rows').scrollIntoViewIfNeeded();
await p.screenshot({ path: `${OUT}/import-review.png` });
await p.close();

p = await page(1280, 1000);
await header(p, 'DORA metrics');
await p.getByRole('heading', { name: 'Compare' }).evaluate((el) => window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 80));
await p.screenshot({ path: `${OUT}/dora-by-team.png` });
await p.close();

// Data kept in a folder. The folder picker is the browser's own window, so it is answered with a private folder.
p = await page(1280, 700);
await p.evaluate(() => {
  window.showDirectoryPicker = async () => (await navigator.storage.getDirectory()).getDirectoryHandle('release-calendar', { create: true });
});
await setup(p, 'Your data');
await p.getByRole('button', { name: 'Keep my data in a folder…' }).click();
await p.getByText('Saved in folder “release-calendar”').first().waitFor();
await p.evaluate(async () => {
  const root = await (await navigator.storage.getDirectory()).getDirectoryHandle('release-calendar');
  for (let i = 0; ; i++) {
    try {
      await root.getFileHandle('manifest.json');
      break;
    } catch (e) {
      if (i > 100) throw e;
      await new Promise((r) => setTimeout(r, 100));
    }
  }
  const file = await (await root.getDirectoryHandle('schedule')).getFileHandle('releases.json');
  const text = await (await file.getFile()).text();
  const w = await file.createWritable();
  await w.write(text.replace('Checkout Web', 'Edited by hand'));
  await w.close();
});
await p.goto(BASE);
await p.getByRole('heading', { name: 'This folder was changed outside the app' }).waitFor();
await p.screenshot({ path: `${OUT}/folder-protection.png` });
await p.close();

p = await page(1280, 1000);
await header(p, 'User guide');
await p.getByRole('heading', { level: 2, name: 'Index' }).evaluate((el) => window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 80));
await p.screenshot({ path: `${OUT}/guide-index.png` });
await p.close();

p = await page(390, 844);
await p.screenshot({ path: `${OUT}/phone.png` });
await p.close();

await browser.close();
console.log('screenshots written to', OUT);
