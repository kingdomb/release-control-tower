// Builds the walkthrough: a guide with screenshots (docs/WALKTHROUGH.md and docs/walkthrough/index.html)
// and a captioned screen recording (docs/walkthrough/walkthrough.mp4).
//
//   npm run build && npx vite preview --port 4173 &
//   node scripts/walkthrough.mjs            (BASE=http://localhost:4174/release-control-tower/ to use another port)
//
// The tour below is the single source for all three: each step says what to do, runs it in a
// real browser against the demo data, takes the picture, and carries the words that go with it.
import { chromium } from '@playwright/test';
import ExcelJS from 'exceljs';
import { spawnSync } from 'node:child_process';
import { mkdirSync, readdirSync, renameSync, rmSync, unlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const BASE = process.env.BASE ?? 'http://localhost:4173/release-control-tower/';
// A fixed "today" so the demo data, and therefore every picture, is the same on every run.
const NOW = new Date('2026-10-07T12:00:00Z');
const OUT = 'docs/walkthrough';
const VIDEO = process.env.VIDEO !== '0';
const SIZE = { width: 1280, height: 800 };

rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch();
const context = await browser.newContext({
  viewport: SIZE,
  timezoneId: 'America/New_York',
  deviceScaleFactor: 1,
  ...(VIDEO ? { recordVideo: { dir: OUT, size: SIZE } } : {}),
});
const page = await context.newPage();
// The recording starts with the page, so times measured from here are times in the video.
const T0 = Date.now();
await page.clock.setFixedTime(NOW);

// ---------- helpers ----------
const pause = (ms) => (VIDEO ? page.waitForTimeout(ms) : Promise.resolve());

/** A caption bar for the video. It is taken off the screen for the still pictures. */
async function caption(title, text) {
  await page.evaluate(
    ({ title, text }) => {
      let bar = document.getElementById('tour-caption');
      if (!bar) {
        bar = document.createElement('div');
        bar.id = 'tour-caption';
        bar.style.cssText =
          'position:fixed;left:50%;bottom:18px;transform:translateX(-50%);z-index:99999;max-width:880px;width:calc(100% - 80px);' +
          'background:#18222F;color:#fff;border-radius:8px;padding:12px 18px;font:15px/1.4 Barlow,system-ui,sans-serif;box-shadow:0 6px 24px rgba(0,0,0,.35);pointer-events:none';
        document.body.append(bar);
      }
      bar.innerHTML = '';
      const b = document.createElement('strong');
      b.textContent = title;
      b.style.cssText = 'display:block;font-size:17px;margin-bottom:2px';
      const span = document.createElement('span');
      span.textContent = text;
      bar.append(b, span);
      bar.style.display = text || title ? 'block' : 'none';
    },
    { title, text },
  );
}
const hideCaption = () => page.evaluate(() => document.getElementById('tour-caption')?.style.setProperty('display', 'none'));
const showCaption = () => page.evaluate(() => document.getElementById('tour-caption')?.style.setProperty('display', 'block'));

/** Ring the thing about to be used, so the video shows where the action is. */
async function point(locator) {
  if (!VIDEO) return;
  const box = await locator.first().boundingBox().catch(() => null);
  if (!box) return;
  await page.evaluate((b) => {
    const ring = document.createElement('div');
    ring.style.cssText = `position:fixed;left:${b.x - 6}px;top:${b.y - 6}px;width:${b.width + 12}px;height:${b.height + 12}px;border:3px solid #F2A900;border-radius:8px;z-index:99998;pointer-events:none;box-shadow:0 0 0 4px rgba(242,169,0,.25)`;
    document.body.append(ring);
    setTimeout(() => ring.remove(), 900);
  }, box);
  await page.waitForTimeout(650);
}
const click = async (locator) => {
  await locator.first().scrollIntoViewIfNeeded().catch(() => {});
  await point(locator);
  await locator.first().click();
  await pause(450);
};
const fill = async (locator, value) => {
  await point(locator);
  await locator.fill(value);
  await pause(250);
};
const pick = async (locator, option) => {
  await point(locator);
  await locator.selectOption(option);
  await pause(350);
};
const header = (name) => page.getByRole('navigation', { name: 'Data actions' }).getByRole('button', { name, exact: true });
const panel = () => page.getByRole('complementary', { name: 'Conflict panel' });
const strip = (title) => page.getByRole('button', { name: new RegExp(`^${title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')},`) });

// ---------- the tour ----------
// part: a chapter heading. step: one screen. `run` does it; the rest is the words.
const tour = [
  {
    part: 'Part 1. The calendar',
    intro: 'Everything starts from one shared calendar. This part shows what is on the screen and the four ways of looking at it.',
    steps: [
      {
        id: 'open',
        title: 'Open the app and read the screen',
        doThis: ['Open the app. The first time, it loads a demo for a made-up online shop.', 'Read the yellow banner: it tells you this is invented data.', 'Look at the month, then at the right-hand column.'],
        see: ['**Header:** the main actions (Import, CAB agenda, Milestones, DORA metrics, UAT, Readiness, Set up, User guide).', '**Toolbar:** New release, the four views, the team filter, the milestone path.', '**Calendar:** every team’s releases. Each strip is one release.', '**Right-hand column:** every problem the app found. Ten in the demo, planted on purpose.'],
        why: 'A release manager’s first job is visibility: one place where every team’s changes can be seen together. Without it, teams collide without knowing.',
        say: 'I give every team one integrated release calendar, so collisions are seen before they happen rather than during the deployment.',
        run: async () => {
          await page.goto(BASE);
          await page.getByRole('heading', { name: 'Release Control Tower' }).waitFor();
          await pause(600);
        },
      },
      {
        id: 'timeline',
        title: 'See it by team',
        doThis: ['Select **Timeline by team**.', 'Each row is a team. Time runs left to right across two weeks.', 'Shaded bands are windows: times with a special rule.'],
        see: ['A **green bar** on a strip is a Standard change, a **hollow blue bar** is Normal, **red stripes** are Emergency.', 'A **red border with a number** means that release has that many problems.', 'The pale green band on Saturdays is the production maintenance window.'],
        why: 'The three bars are the three ITIL change types. Standard changes are low-risk and pre-approved. Normal changes need assessment and approval. Emergency changes are urgent fixes documented straight after.',
        say: 'I classify every change as Standard, Normal or Emergency, so low-risk work flows fast and only the changes that need scrutiny wait for it.',
        run: async () => {
          await click(page.getByRole('button', { name: 'Timeline by team' }));
          await page.getByRole('button', { name: 'Next week' }).click();
          await pause(500);
        },
      },
      {
        id: 'environments',
        title: 'See who has each environment',
        doThis: ['Select **Environments**.', 'There is one row each for Dev, Staging/UAT and Production.', 'Grey dashed boxes are bookings that are not releases, such as a test cycle.', 'If a team tests in a temporary environment of its own, open the release and tick **It uses its own temporary (ephemeral) environment**. To say it for everyone, use **Set up → Environments**.'],
        see: ['Every release in the environment it goes to.', 'A booking called “Regression test cycle” by the QA Guild on Staging.', 'Where a release sits on top of a booking, the release turns red.', 'A release with an ephemeral environment is left out of that check: it has a copy to itself, so it cannot clash.'],
        why: 'Fifteen teams share a handful of test environments. If two teams deploy to staging at once, neither can trust its test results. There are two cures: book the shared environment, or give each change a short-lived environment of its own. The calendar handles the first and records the second.',
        say: 'I treat shared environments as a bookable resource, so a regression cycle is never invalidated by someone deploying on top of it, and I push for ephemeral environments where teams keep queuing.',
        run: async () => {
          await click(page.getByRole('button', { name: 'Environments' }));
          await pause(400);
        },
      },
      {
        id: 'regular',
        title: 'Narrow it to one team',
        doThis: ['Select **Month**, then **Regular calendar**.', 'Choose **Checkout** in the Team list.', 'Select **Regular calendar** again to go back to everything.'],
        see: ['Only Checkout’s releases, and only the problems that involve them.', 'The conflict count drops to the team’s own.'],
        why: 'A team wants its own calendar. Giving them the same data, filtered, means the team view and the organisation view can never disagree.',
        say: 'Each team gets its own view of the same calendar, so there is one source of truth and no reconciling spreadsheets.',
        run: async () => {
          await click(page.getByRole('button', { name: 'Month', exact: true }));
          await click(page.getByRole('button', { name: 'Regular calendar' }));
          await pick(page.getByLabel('Team', { exact: true }), { label: 'Checkout' });
          await pause(500);
        },
        after: async () => {
          await page.getByRole('button', { name: 'Regular calendar' }).click();
        },
      },
    ],
  },
  {
    part: 'Part 2. Finding and fixing problems',
    intro: 'The app checks eight things. It never blocks you: it flags the problem and suggests a way out.',
    steps: [
      {
        id: 'attention',
        title: 'Start the day with what needs attention',
        doThis: ['Look at the **Needs attention** line above the calendar.', 'Read the count: how many are overdue, and how many fall in the next 7 days.', 'Select **Show** to list them.', 'Select **Open release** or **Open milestones** on a line to go straight to it.'],
        see: ['**Overdue:** a release whose time has passed without being marked Completed or Cancelled, or a post-release review more than 48 hours late.', '**Not ready** or **Check:** a release in the next 7 days with a readiness line that is not green, or with conflicts.', '**Late** or **Tight:** a milestone at risk.', 'It adds no new rules. It picks out what the app already knows and is close in time.'],
        why: 'A calendar with sixty releases does not tell you where to start. A release manager needs a short list each morning: what has slipped, and what is about to go out without being ready.',
        say: 'I start each day from an exceptions list, not the whole calendar: what is overdue, and what ships this week that is not ready.',
        run: async () => {
          await page.getByRole('button', { name: 'Month', exact: true }).click();
          await click(page.getByRole('region', { name: 'Needs attention' }).locator('summary'));
          await pause(700);
        },
      },
      {
        id: 'attention-fix',
        title: 'Deal with a line, and watch it clear',
        doThis: ['On the **Overdue** line for “Identity Service 2.3 → Staging/UAT”, select **Open release**.', 'The line says its finish time has passed and it is still marked Planned.', 'Set **Status** to **Completed** if it ran, or **Cancelled** if it did not.', 'Select **Preview impact**, then **Save changes**.', 'Look at the line again: the count has dropped by one and “overdue” reads 0.'],
        see: ['The release details open straight from the line. You do not have to find the release on the calendar.', 'Each kind of line is cleared by doing the thing it names: record the outcome, record the review, fix what is not ready, or re-plan the milestone.', 'A **Late** or **Tight** line has **Open milestones** instead, which opens the milestone list.', 'When nothing is left, the line reads “nothing overdue, and nothing in the next 7 days that is not ready”.'],
        why: 'An exceptions list is only useful if clearing an item is one click away and the list updates by itself. Otherwise people stop trusting it and go back to scanning the whole calendar.',
        say: 'My morning routine is to clear the overdue list first: every release that ran gets its outcome recorded the same day, so the metrics and the reviews are never built on stale data.',
        run: async () => {
          await click(page.getByRole('button', { name: 'Open release for Identity Service 2.3 → Staging/UAT' }));
          const d = page.getByRole('dialog');
          await d.getByLabel('Status').scrollIntoViewIfNeeded();
          await pick(d.getByLabel('Status'), 'completed');
          await page.mouse.move(700, 760);
          await pause(600);
        },
        after: async () => {
          const d = page.getByRole('dialog');
          await click(d.getByRole('button', { name: 'Preview impact' }));
          await click(d.getByRole('button', { name: 'Save changes' }));
          await page.getByRole('dialog').waitFor({ state: 'detached' });
          await page.getByRole('region', { name: 'Needs attention' }).locator('summary').click();
        },
      },
      {
        id: 'conflicts',
        title: 'Read a conflict',
        doThis: ['Look at the top entry in the right-hand column.', 'Read its label (which check), its severity, and the sentence explaining it.', 'Select **Show on calendar** to jump to the releases involved.'],
        see: ['**Guardrail violation, Critical:** a release falls inside a freeze.', 'Under **Suggested**, up to three **Move to…** buttons: slots that clear every time-based check.', 'The eight checks are: time overlap, environment double-booking, guardrail, dependency order, incomplete change request, UAT not signed off, release gate not passed, post-release review due.'],
        why: 'Blackouts and freezes exist to protect the business at risky moments, such as a financial close or an app-store review. A release inside one is the most serious thing the calendar can show.',
        say: 'Guardrails like freezes and blackouts are on the calendar itself, so a risky date is flagged the moment someone picks it.',
        run: async () => {
          await page.getByRole('button', { name: 'Month', exact: true }).click();
          await point(panel().locator('ol > li').first());
          await pause(500);
        },
      },
      {
        id: 'whatif',
        title: 'Try a fix before you keep it',
        doThis: ['Find the **Time overlap** conflict for Checkout Web.', 'Select its first **Move to…** suggestion.', 'Read the **What-if** box that appears above the calendar.', 'Select **Keep change** to save, or **Discard** to throw it away.'],
        see: ['**New conflicts** the move would cause, and conflicts it would **resolve**.', '**Ripple effect:** other releases affected further down the line.', 'Nothing is saved until you choose **Keep change**. **Undo** reverses it afterwards.'],
        why: 'Moving one release can break three others. Seeing the effect first is the difference between fixing a problem and moving it.',
        say: 'Before I move any release I look at the ripple effect, so I never fix one team’s problem by creating another’s.',
        run: async () => {
          const entry = panel().locator('ol > li', { hasText: 'Checkout Web 5.2' }).first();
          await entry.scrollIntoViewIfNeeded();
          await click(entry.getByRole('button', { name: /^Move to / }));
          await page.getByRole('region', { name: /What-if/ }).waitFor();
          await page.evaluate(() => window.scrollTo(0, 0));
          await pause(700);
        },
        after: async () => {
          await click(page.getByRole('button', { name: 'Keep change' }));
        },
      },
    ],
  },
  {
    part: 'Part 3. One release, in detail',
    intro: 'Select any strip to open its details. This is where a release is planned and, later, where you record how it went.',
    steps: [
      {
        id: 'new-release',
        title: 'Add a release',
        doThis: ['Select **New release** in the toolbar.', 'Type a title. Choose a team and product, or choose **New team…** and type names.', 'Choose the environment, the change class, and when it begins and finishes.', 'Select **Add release**.'],
        see: ['A short form. Teams, products and environments that do not exist yet are created for you.', 'The release appears on the calendar and its details open.'],
        why: 'A change calendar is only as good as how easy it is to get a change onto it. If adding one takes a minute, teams will do it.',
        say: 'I keep the process lightweight: one short form puts a change on the calendar, so teams adopt it instead of working around it.',
        run: async () => {
          await click(page.getByRole('button', { name: 'New release' }));
          const d = page.getByRole('dialog', { name: 'New release' });
          await fill(d.getByLabel('Title'), 'Loyalty API 1.0 → Production');
          await pick(d.getByLabel('Team', { exact: true }), { label: 'New team…' });
          await fill(d.getByLabel('New team name'), 'Loyalty');
          await fill(d.getByLabel('New product name'), 'Loyalty API');
          await fill(d.getByLabel('Begins'), '2026-10-17T10:00');
          await fill(d.getByLabel('Finishes'), '2026-10-17T12:00');
          await pause(500);
        },
        after: async () => {
          await click(page.getByRole('dialog', { name: 'New release' }).getByRole('button', { name: 'Add release' }));
          await page.getByRole('dialog', { name: 'Loyalty API 1.0 → Production' }).waitFor();
        },
      },
      {
        id: 'rfc',
        title: 'Fill in the change request',
        doThis: ['In the release details, scroll to **Change request**.', 'Fill in the five fields.', 'A Normal or Emergency change is flagged until it has a **rollback plan** and a **test plan**.'],
        see: ['Description, Impact and risk, Implementation plan, Rollback plan, Test plan.', 'A yellow note and “(required)” while a plan is missing.', 'At the top, the list of this release’s current problems.'],
        why: 'These five fields are the minimum a Change Advisory Board needs to approve a change. The rollback plan matters most: it is what you do when the change fails.',
        say: 'My request-for-change template has five fields: description, impact and risk, implementation plan, rollback plan and test plan. No rollback plan, no approval.',
        run: async () => {
          const d = page.getByRole('dialog');
          await d.getByRole('group', { name: 'Change request' }).scrollIntoViewIfNeeded();
          await fill(d.getByLabel('Description', { exact: true }), 'First release of the loyalty points service.');
          await fill(d.getByLabel('Impact and risk'), 'Medium: new customer-facing service.');
          await fill(d.getByLabel('Implementation plan'), 'Blue/green switch after health checks.');
          await fill(d.getByLabel(/Rollback plan/), 'Switch traffic back to the blue stack.');
          await pause(600);
        },
        after: async () => {
          await page.getByRole('dialog').getByLabel(/Test plan/).fill('Contract tests and a manual UAT pass.');
        },
      },
      {
        id: 'uat-release',
        title: 'Record user acceptance testing',
        doThis: ['Scroll to **User acceptance testing (UAT)**.', 'Select **Add a journey** and type what the user does, such as “Earn points on an order”.', 'Fill in the tester and the result. Add more journeys the same way.', 'When the results are in, fill in **Signed off by**.'],
        see: ['A status box: Nothing recorded, Still to run, Failed, Passed not signed off, or Signed off.', 'One block per journey: tester, result, date, reference, notes.', 'A tick box for a release that does not need UAT.'],
        why: 'UAT must test what real users do, not what developers unit-tested. A Normal change to Production without signed-off UAT carries a warning. It is a warning, not a block.',
        say: 'I work with product owners so UAT scripts follow real user journeys, and I make sign-off a visible gate with clear go/no-go criteria.',
        run: async () => {
          const d = page.getByRole('dialog');
          const uat = d.getByRole('group', { name: 'User acceptance testing (UAT)' });
          await uat.scrollIntoViewIfNeeded();
          await click(uat.getByRole('button', { name: 'Add a journey' }));
          await fill(uat.getByLabel('Journey 1', { exact: true }), 'Earn points on an order');
          await fill(uat.getByLabel('Tester'), 'Product owner');
          await pick(uat.getByLabel('Result'), 'pass');
          await click(uat.getByRole('button', { name: 'Add a journey' }));
          await fill(uat.getByLabel('Journey 2', { exact: true }), 'Spend points at checkout');
          await uat.scrollIntoViewIfNeeded();
          await pause(600);
        },
      },
      {
        id: 'strategy',
        title: 'Choose how it is deployed, and note a feature flag',
        doThis: ['Under **Schedule**, choose **How it is deployed**. Read the line under it: it says what the choice means.', 'If the change has one, tick **It is behind a feature flag**. You can type the flag’s name.', 'Leave the tick blank if there is no flag. Nothing is flagged for that.'],
        see: ['Four strategies: all at once, rolling, blue/green, canary.', 'A feature flag is a separate tick, because it goes with any strategy.', 'The app notes that a flag is used. It does not switch the flag on or off.', 'Both appear on the CAB agenda and the readiness review, for example “Blue/green, behind a feature flag (loyalty-points)”.'],
        why: 'Blue/green, canary and feature flags make a failure small and quick to undo, which is safer than relying on a rollback. A flag separates deploying the code from releasing the feature, so the risky moment can be chosen.',
        say: 'I reduce risk at the deployment level with feature flags, blue/green and canary releases, so a bad change is switched off in seconds instead of rolled back.',
        run: async () => {
          const d = page.getByRole('dialog');
          await d.getByLabel('How it is deployed').scrollIntoViewIfNeeded();
          await pick(d.getByLabel('How it is deployed'), 'blue-green');
          await click(d.getByLabel('It is behind a feature flag'));
          await fill(d.getByLabel('Flag name (optional)'), 'loyalty-points');
          await d.getByLabel('How it is deployed').scrollIntoViewIfNeeded();
          await pause(600);
        },
      },
      {
        id: 'gates',
        title: 'Pass the release gates',
        doThis: ['Scroll to **Release gates**.', 'For each gate choose the result, and type where the evidence is.'],
        see: ['Three gates in the demo: Accessibility, Data privacy, Security scan. Gates are defined once under **Set up → Gates**.', 'A gate that is not passed or waived shows as a warning. It never stops the release.'],
        why: 'Gates turn legal and security obligations into evidence you can point to, instead of something everyone assumes someone else checked.',
        say: 'I make accessibility, privacy and security scans required evidence before any go/no-go.',
        run: async () => {
          const d = page.getByRole('dialog');
          const gates = d.getByRole('group', { name: 'Release gates' });
          await gates.scrollIntoViewIfNeeded();
          await pick(gates.getByLabel('Accessibility: result'), 'passed');
          await fill(gates.getByLabel('Accessibility: evidence'), 'A11Y-REPORT-118');
          await pick(gates.getByLabel('Data privacy: result'), 'passed');
          await gates.scrollIntoViewIfNeeded();
          await pause(600);
        },
      },
      {
        id: 'dependencies',
        title: 'Say what it waits for, and what it touches',
        doThis: ['Scroll to **Dependencies**.', 'Use **Add a release this one waits for** to choose a release that must finish first.', 'Under **Systems it touches**, tick the systems this release changes.', 'Select **Preview impact**, then **Save changes**.'],
        see: ['“Waits for” links, each with a Remove button.', 'A tick list of systems, such as Orders Database.', 'Saving is two steps on purpose: you always see the effect before it is stored.'],
        why: 'Dependencies are how one late release delays another. Shared systems are how two unrelated teams break each other: both changing the same database at once.',
        say: 'I map dependencies between releases and the systems they share, because most deployment collisions come from two teams touching the same thing.',
        run: async () => {
          const d = page.getByRole('dialog');
          await d.getByRole('group', { name: 'Dependencies' }).scrollIntoViewIfNeeded();
          const options = await d.getByLabel('Add a release this one waits for').locator('option').allInnerTexts();
          await pick(d.getByLabel('Add a release this one waits for'), { label: options.find((t) => t.startsWith('Checkout Web 5.3 → Staging')) });
          await click(d.getByLabel('Orders Database'));
          await d.getByRole('group', { name: 'Dependencies' }).scrollIntoViewIfNeeded();
          await pause(600);
        },
        after: async () => {
          const d = page.getByRole('dialog');
          await click(d.getByRole('button', { name: 'Preview impact' }));
          await click(d.getByRole('button', { name: 'Save changes' }));
          await page.getByRole('dialog').waitFor({ state: 'detached' });
        },
      },
      {
        id: 'flag-shown',
        title: 'See the strategy and the feature flag where decisions are made',
        doThis: ['Select **Readiness** in the header.', 'Find “Loyalty API 1.0 → Production”, the release you just saved.', 'Read its **Deployment** line.', 'Select **Back to calendar**.'],
        see: ['**Deployment: Blue/green, behind a feature flag (loyalty-points)**, marked Ready.', 'A release with a flag ticked but no strategy reads “Behind a feature flag; strategy not recorded” and is marked Check.', 'A release with neither reads “Strategy not recorded”.', 'The same words appear on the **CAB agenda**, on the line that begins “Deployment:”.', 'On the calendar, the strip’s spoken description adds “behind a feature flag”.'],
        why: 'The people approving a change need to know how it can be undone. “Behind a flag” tells them the feature can be switched off in seconds without another deployment, which changes how much risk they are accepting.',
        say: 'On every change I can tell the CAB how it will be deployed and how it will be undone: switched back, rolled back, or flagged off.',
        run: async () => {
          await click(header('Readiness'));
          await page.getByRole('heading', { level: 1, name: 'Readiness review' }).waitFor();
          const row = page.locator('[data-ready-release]').filter({ hasText: 'Loyalty API 1.0' });
          await row.scrollIntoViewIfNeeded();
          await point(row.locator('[data-ready-item="strategy"]'));
          await pause(700);
        },
      },
      {
        id: 'delete',
        title: 'Delete a release',
        doThis: ['Open the release. Here, select **Open release** beside “Loyalty API 1.0 → Production”. From the calendar you would select its strip.', 'Scroll to the very bottom of the release details.', 'Select **Delete release**, the red button on the right.', 'There is no second question. The details close and the release is gone from every view.'],
        see: ['The red **Delete release** button, apart from the others so it is not hit by accident.', 'Deleting takes with it the change request, the UAT journeys, and its links to other releases.', 'Any milestone it was on is worked out again without it.', 'For a release that was called off, set **Status** to **Cancelled** instead: it stays on record and stops being checked.', 'For a release that ran, never delete it: set **Status** to **Completed**, or it drops out of the DORA metrics.'],
        why: 'A calendar fills up with entries made by mistake or duplicated in an import. Removing them keeps the conflict list about real work. But deleting a real release erases history, so cancelled and completed are statuses, not deletions.',
        say: 'I delete only what was entered in error. Anything that was really planned is cancelled or completed, so the record of what happened stays intact.',
        run: async () => {
          await click(page.locator('[data-ready-release]').filter({ hasText: 'Loyalty API 1.0' }).getByRole('button', { name: 'Open Loyalty API 1.0 → Production' }));
          const d = page.getByRole('dialog');
          const del = d.getByRole('button', { name: 'Delete release' });
          await del.scrollIntoViewIfNeeded();
          await point(del);
          await page.evaluate(() => document.activeElement?.blur());
          await page.mouse.move(300, 300);
          await pause(700);
        },
        after: async () => {
          await page.getByRole('dialog').getByRole('button', { name: 'Delete release' }).click();
          await page.getByRole('dialog').waitFor({ state: 'detached' });
        },
      },
      {
        id: 'delete-undo',
        title: 'Undo the deletion',
        doThis: ['Read the **Last change** line above the calendar. It names the release that was deleted.', 'Select **Undo**, on that line or in the header.', 'The release is back, with its change request, UAT journeys and links.'],
        see: ['“Last change: Delete …” with an **Undo** button.', 'The conflict count has changed, because the deleted release is no longer checked.', 'Undo steps back through every change made since the page was loaded, newest first.', 'After the page is reloaded there is nothing to undo. Take a backup with **Download all data** before a big clean-up.'],
        why: 'A delete button with no undo makes people afraid to tidy up. One step back is what makes it safe.',
        say: 'Every destructive action in my process has a way back, whether that is an undo, a rollback plan or a restore.',
        run: async () => {
          await point(header('Undo'));
          await pause(800);
        },
        after: async () => {
          await click(header('Undo'));
        },
      },
    ],
  },
  {
    part: 'Part 4. Milestones and the critical path',
    intro: 'A milestone is a promise with a date, such as a go-live. The app works out which releases it depends on and which of them have no room to slip.',
    steps: [
      {
        id: 'milestones',
        title: 'Open the milestones',
        doThis: ['Select **Milestones** in the header.', 'Read the first one: its status, its due date, and the table of releases.', 'Numbered rows are the **critical path**.'],
        see: ['**Tight:** it finishes on time with less than a day to spare.', 'Three production releases numbered 1, 2, 3 with 2 hours of spare time each.', 'Earlier staging releases with 12 days of spare time: they have room.'],
        why: 'The critical path is the chain where any delay moves the finish date. It tells you where to spend your attention, and where you can relax.',
        say: 'For every go-live I know the critical path: the few releases with no slack, which are the only ones that can make us late.',
        run: async () => {
          await click(header('Milestones'));
          await page.getByRole('dialog', { name: 'Milestones' }).waitFor();
          await pause(700);
        },
      },
      {
        id: 'milestone-add',
        title: 'Add a milestone of your own',
        doThis: ['Still in **Milestones**, scroll to **Add a milestone**.', 'Type a **Name** and choose when it is **Due**.', 'Select **Add milestone**.', 'To tie a release to it, open the release and choose it under **Milestone this must be finished for**.', 'Use **Edit** to change its name or date, and **Delete** to remove it.'],
        see: ['A new milestone reads **Nothing assigned** until a release is tied to it.', 'Once releases are tied to it, the app adds everything they wait for and works out the critical path.', 'If its releases wait for each other in a circle, it reads **Cannot be planned** and names the circle.'],
        why: 'A go-live date is a promise to the business. Writing it down as a milestone is what lets the calendar tell you, weeks ahead, whether the promise is still safe.',
        say: 'Every business commitment gets a milestone with a date, and the releases it needs are tied to it, so I can show at any moment whether we are on track, tight or late.',
        run: async () => {
          const m = page.getByRole('dialog', { name: 'Milestones' });
          await m.locator('#ms-new-name').scrollIntoViewIfNeeded();
          await fill(m.locator('#ms-new-name'), 'Loyalty programme launch');
          await fill(m.locator('#ms-new-due'), '2026-11-06T17:00');
          await pause(600);
        },
        after: async () => {
          await click(page.getByRole('dialog', { name: 'Milestones' }).getByRole('button', { name: 'Add milestone' }));
        },
      },
      {
        id: 'path',
        title: 'Show the path on the calendar',
        doThis: ['In the milestone’s box, select **Show on calendar**.', 'Select **Timeline by team**.', 'Releases on the path have a heavy border. Critical ones carry their number.'],
        see: ['A dark flag with a diamond at the milestone’s due date.', 'A dashed line down the timeline at that moment.', 'Strips numbered 1, 2, 3 stacked against the deadline.'],
        why: 'A list of dates does not show risk. Seeing three back-to-back production releases pressed against a deadline does.',
        say: 'I show leadership the path to a go-live on the calendar, so the risk is obvious without reading a status report.',
        run: async () => {
          await click(page.getByRole('dialog', { name: 'Milestones' }).getByRole('region', { name: /Checkout relaunch go-live/ }).getByRole('button', { name: 'Show on calendar' }));
          await click(page.getByRole('button', { name: 'Timeline by team' }));
          await pause(800);
        },
      },
      {
        id: 'spare',
        title: 'See how much spare time is really usable',
        doThis: ['In the toolbar, set **Show path to milestone** to “Mobile app marketing launch”.', 'Select the strip “Android App 7.3 → Production”.', 'Scroll to **Milestones and spare time**.'],
        see: ['**Spare time: 5d 1h.** How much later it could finish before the milestone is missed.', '**Usable: 2d 7h.** A freeze for the mobile team takes the rest away.', 'The yellow note names the rule that is in the way.'],
        why: 'Spare time on paper is not the same as spare time you can use. A freeze, a blackout or a booked environment can swallow most of it.',
        say: 'I separate theoretical slack from usable slack, because a freeze window can turn five days of float into two.',
        run: async () => {
          await pick(page.getByLabel('Show path to milestone'), { label: 'Mobile app marketing launch' });
          await click(strip('Android App 7.3 → Production'));
          const section = page.getByRole('dialog').getByRole('region', { name: 'Milestones and spare time' });
          await section.scrollIntoViewIfNeeded();
          await pause(800);
        },
        after: async () => {
          await page.keyboard.press('Escape');
          await page.getByLabel('Show path to milestone').selectOption('');
        },
      },
    ],
  },
  {
    part: 'Part 5. Setting up the rules',
    intro: 'Set up holds everything around the releases: who owns what, how each environment is used, the windows, the bookings, the systems, the gates, and how spare time is counted.',
    steps: [
      {
        id: 'teams',
        title: 'Add a team and a product',
        doThis: ['Select **Set up** in the header. It opens on **Teams and products**.', 'Scroll to the bottom. Type a name under **New team** and select **Add team**.', 'Type a name under **New product**.', 'Choose the team under **Owned by**.', 'Select **Add product**.'],
        see: ['Every team as a box, with its products listed inside.', 'The new team “Partnerships” with “Partner Portal” under it.', 'You can also create a team and product while adding a release: choose **New team…** there.', 'A name already in use is refused with “Another team already has that name.”'],
        why: 'The calendar is only as good as its list of who owns what. Teams and products are how every view is grouped and filtered, and how the DORA metrics are split.',
        say: 'I keep one agreed list of teams and the products they own, because every report and every escalation depends on knowing who owns a change.',
        run: async () => {
          await click(header('Set up'));
          const s = page.getByRole('dialog', { name: 'Set up' });
          await fill(s.getByLabel('New team', { exact: true }), 'Partnerships');
          await click(s.getByRole('button', { name: 'Add team' }));
          await fill(s.getByLabel('New product', { exact: true }), 'Partner Portal');
          await pick(s.getByLabel('Owned by'), { label: 'Partnerships' });
          await click(s.getByRole('button', { name: 'Add product' }));
          await s.getByRole('button', { name: 'Rename team Partnerships' }).scrollIntoViewIfNeeded();
          await pause(700);
        },
      },
      {
        id: 'teams-rename',
        title: 'Rename, move or remove a team or product',
        doThis: ['Select **Rename** next to a team. Type the new name and select **Save**.', 'Select **Change** next to a product to rename it or move it to another team.', 'Select **Remove** to delete a product that has no releases, or a team that has no products.'],
        see: ['The name changes everywhere at once: calendar, timeline, conflicts, CAB agenda and metrics.', 'Every release, milestone and metric stays attached. Nothing is lost by renaming or moving.', '**Remove** is greyed out while something still depends on it. Hover over it and it says why: “Remove or move its products first” or “It still has releases”.', '**Undo** in the header takes back a rename or a removal.'],
        why: 'Teams get reorganised and products get renamed. If that means re-entering the schedule, the calendar dies at the first reorganisation.',
        say: 'When teams are reorganised I move products between them in one place and the history follows, so the metrics stay comparable before and after.',
        run: async () => {
          const s = page.getByRole('dialog', { name: 'Set up' });
          await click(s.getByRole('button', { name: 'Rename team Partnerships' }));
          await fill(s.getByLabel('Team name'), 'Partner Programmes');
          await pause(700);
        },
        after: async () => {
          await click(page.getByRole('dialog', { name: 'Set up' }).getByRole('button', { name: 'Save', exact: true }));
        },
      },
      {
        id: 'env-setup',
        title: 'Say which environments are shared and which are ephemeral',
        doThis: ['Still in **Set up**, select **Environments**.', 'Read the three boxes: Dev, Staging/UAT and Production.', 'Leave the box unticked if every team shares that environment. This is how it starts.', 'Tick **Ephemeral** if every change gets its own temporary copy of it.', 'Untick it to go back to shared. Select **Done**.'],
        see: ['Each environment with how many releases go there, and how many of those already use a temporary copy of their own.', '**Shared (unticked):** the app flags two releases, or a release and a booking, that want it at the same time.', '**Ephemeral (ticked):** a note appears: releases and bookings there are not checked for double-booking, and bookings still show on the Environments view.', '**Production** has no tick box. It is always shared, because there is one Production.', 'This is a record of how you work. The app does not create or delete environments.'],
        why: 'Teams queuing for one staging environment is a classic bottleneck. Short-lived environments, one per change, remove the queue. The calendar should check for clashes only where an environment really is shared.',
        say: 'Where teams keep colliding in a shared test environment I look at ephemeral environments, one per change, and I keep the calendar honest about which is which.',
        run: async () => {
          const s = page.getByRole('dialog', { name: 'Set up' });
          await click(s.getByRole('group', { name: 'What to set up' }).getByRole('button', { name: 'Environments' }));
          await click(s.getByRole('list', { name: 'Environments' }).getByRole('listitem').filter({ hasText: 'Dev' }).getByRole('checkbox'));
          await pause(700);
        },
        after: async () => {
          // Put back, so the rest of the tour shows the demo as it comes.
          const s = page.getByRole('dialog', { name: 'Set up' });
          await s.getByRole('list', { name: 'Environments' }).getByRole('listitem').filter({ hasText: 'Dev' }).getByRole('checkbox').uncheck();
          await click(s.getByRole('button', { name: 'Done' }));
        },
      },
      {
        id: 'env-release',
        title: 'Mark one release as using its own temporary environment',
        doThis: ['Use this when only some teams have ephemeral environments.', 'In the conflict column, find **Environment double-booking** for “Search Indexer 2.0 → Staging/UAT” and select the release’s name.', 'Under **Schedule**, tick **It uses its own temporary (ephemeral) environment**.', 'Select **Preview impact**, then **Save changes**.'],
        see: ['The conflict said Staging/UAT was double-booked: this release overlapped the QA Guild’s regression test cycle.', 'The tick is offered only for Dev and Staging/UAT releases, and only while that environment is shared.', 'After saving, the double-booking conflict is gone and the count drops by one.', 'Every other check still applies to this release: time overlap, blackouts and freezes, dependency order, the change request.', 'If the whole environment is set to ephemeral, the tick is replaced by a note saying so.'],
        why: 'A clash warning is only worth reading if it is true. A team testing in its own short-lived copy is not in anyone’s way, so warning about it trains people to ignore warnings.',
        say: 'I keep the conflict list honest: if a team has its own ephemeral environment I record that, so the only double-booking warnings left are real ones.',
        run: async () => {
          await click(panel().locator('ol > li', { hasText: 'Environment double-booking' }).filter({ hasText: 'Search Indexer 2.0' }).first().getByRole('button', { name: /Search Indexer 2\.0/ }));
          const d = page.getByRole('dialog');
          const own = d.getByLabel('It uses its own temporary (ephemeral) environment');
          await own.scrollIntoViewIfNeeded();
          await click(own);
          await pause(700);
        },
        after: async () => {
          const d = page.getByRole('dialog');
          await click(d.getByRole('button', { name: 'Preview impact' }));
          await click(d.getByRole('button', { name: 'Save changes' }));
          await page.getByRole('dialog').waitFor({ state: 'detached' });
        },
      },
      {
        id: 'env-view',
        title: 'Check the Environments view afterwards',
        doThis: ['Select **Environments**.', 'Look at the Staging/UAT row around 15 October.', 'The grey dashed box is the QA Guild’s booking. It is still there.', 'The Search Indexer strip sits on top of it and is no longer red.'],
        see: ['Bookings are always drawn on this view, on shared and ephemeral environments alike.', 'Only the clash check changes: a release with its own copy is left out of it.', 'An environment set to ephemeral in Set up shows the word **Ephemeral** under its name on the left.', 'Bookings appear on this view only. Month, Week and Timeline by team show releases and windows.'],
        why: 'Hiding information to silence a warning is how things get missed. The booking stays visible so everyone can still see the test cycle is running; the tool just stops calling it a clash.',
        say: 'I separate what is shown from what is flagged: people can always see who has an environment, and they are only warned when there is a real collision.',
        run: async () => {
          await click(page.getByRole('button', { name: 'Environments' }));
          await page.getByRole('button', { name: 'Today' }).click().catch(() => {});
          await page.locator('main').getByText(/Regression test cycle/).first().scrollIntoViewIfNeeded().catch(() => {});
          await pause(800);
        },
        after: async () => {
          await page.getByRole('button', { name: 'Month', exact: true }).click();
        },
      },
      {
        id: 'windows',
        title: 'Add a repeating maintenance window',
        doThis: ['Select **Set up**, then **Windows**.', 'Choose the kind, type a name, and set from and until.', 'Tick **Repeat every week** and say for how many weeks.', 'Select **Add … windows**.'],
        see: ['**Maintenance window:** the only time a Normal change to Production is allowed.', '**Blackout** and **Freeze:** times when no release may run.', 'Each window in the list has **Change** and **Remove**. A series can be changed or removed together.'],
        why: 'Maintenance windows tell teams when they may change production. Blackouts tell them when they must not. Putting both on the calendar removes the need to ask.',
        say: 'I publish maintenance windows and blackout periods on the change calendar, so teams self-serve instead of asking permission for every date.',
        run: async () => {
          await click(header('Set up'));
          const s = page.getByRole('dialog', { name: 'Set up' });
          await click(s.getByRole('group', { name: 'What to set up' }).getByRole('button', { name: 'Windows' }));
          await fill(s.getByLabel('Name'), 'Sunday patching');
          await fill(s.getByLabel('From'), '2026-10-11T06:00');
          await fill(s.getByLabel('Until'), '2026-10-11T10:00');
          await pick(s.getByLabel('Applies to environment'), { label: 'Production' });
          await click(s.getByLabel('Repeat every week'));
          await fill(s.getByLabel(/For how many weeks/), '6');
          await s.getByRole('form', { name: 'Add a window' }).scrollIntoViewIfNeeded().catch(() => {});
          await pause(600);
        },
        after: async () => {
          await click(page.getByRole('dialog', { name: 'Set up' }).getByRole('button', { name: 'Add 6 windows' }));
        },
      },
      {
        id: 'bookings',
        title: 'Book a shared environment',
        doThis: ['Still in **Set up**, select **Bookings**.', 'Under **Add a booking**, type what it is for in **What for** and who it is for in **Booked by**.', 'Choose the **Environment**.', 'Set **From** and **Until**.', 'Select **Add booking**.', 'To alter one later, select **Change** next to it, edit, and select **Save changes**. **Remove** deletes it.'],
        see: ['The list of every booking: what for, who, which environment, and when.', 'The new “Performance test” booking for Site Reliability on Staging/UAT.', '“It must end after it begins.” if the times are the wrong way round.', 'Whole-day bookings (brought in by import) cannot be changed here; **Change** is greyed out and says so.', 'A booking is not a release: it has no change request, no UAT and no gates. It only holds the environment.'],
        why: 'A test cycle needs the environment to stay still. Booking it makes that visible to every team before they schedule on top of it.',
        say: 'I make test cycles first-class bookings on the calendar, so nobody deploys over a regression run by accident.',
        run: async () => {
          const s = page.getByRole('dialog', { name: 'Set up' });
          await click(s.getByRole('group', { name: 'What to set up' }).getByRole('button', { name: 'Bookings' }));
          await fill(s.getByLabel('What for'), 'Performance test');
          await fill(s.getByLabel('Booked by'), 'Site Reliability');
          await pick(s.getByLabel('Environment'), { label: 'Staging/UAT' });
          await fill(s.getByLabel('From'), '2026-10-13T09:00');
          await fill(s.getByLabel('Until'), '2026-10-13T17:00');
          await click(s.getByRole('button', { name: 'Add booking' }));
          await s.getByRole('list', { name: 'Bookings' }).getByRole('listitem').filter({ hasText: 'Performance test' }).scrollIntoViewIfNeeded();
          await pause(700);
        },
      },
      {
        id: 'systems',
        title: 'List the systems releases touch',
        doThis: ['Still in **Set up**, select **Systems**.', 'Type a name under **New system**, for example a database or a service.', 'If it relies on another system, choose that under **Depends on**. Otherwise leave it at Nothing.', 'Select **Add system**.', 'Then, in a release’s details, tick it under **Systems it touches**.', '**Change** renames a system or changes what it depends on. **Remove** deletes it.'],
        see: ['Every system, and what each depends on.', 'The new “Loyalty Database”.', 'Two releases that touch the same system at the same time are flagged as a **Time overlap**, even when they are different products from different teams.', 'So are two releases that touch systems where one depends on the other.', 'When you try out a move, the ripple effect lists releases to systems that depend on the one you moved.', '**Remove** is greyed out while a release touches the system or another system depends on it.'],
        why: 'Two teams can break each other without touching the same product, for example by both changing a shared database. Listing systems is how the calendar sees that.',
        say: 'I map releases to the systems they touch, so collisions on shared components show up even across teams that never talk.',
        run: async () => {
          const s = page.getByRole('dialog', { name: 'Set up' });
          await click(s.getByRole('group', { name: 'What to set up' }).getByRole('button', { name: 'Systems' }));
          await fill(s.getByLabel('New system'), 'Loyalty Database');
          const options = await s.getByLabel('Depends on').locator('option').allInnerTexts();
          const parent = options.find((t) => t.startsWith('Customer Database')) ?? options[1];
          if (parent) await pick(s.getByLabel('Depends on'), { label: parent });
          await click(s.getByRole('button', { name: 'Add system' }));
          await s.getByRole('list', { name: 'Systems' }).getByRole('listitem').filter({ hasText: 'Loyalty Database' }).scrollIntoViewIfNeeded();
          await pause(700);
        },
      },
      {
        id: 'gates-setup',
        title: 'Decide the release gates',
        doThis: ['Still in **Set up**, select **Gates**.', 'On a new schedule the list is empty. Select **Add these three** for Accessibility, Data privacy and Security scan.', 'To add your own, type a **Gate name** and, under **What passing means**, one line saying what counts as a pass.', 'Select **Add gate**.', '**Change** edits a gate. **Remove** deletes it.', 'Then record results on each release, under **Release gates** in the release details.'],
        see: ['The gates every Normal change to Production is asked for, each with how many releases have a result recorded.', 'A fourth gate, “Performance test”, just added.', 'Adding a gate means every Normal change to Production that has not run yet now shows **Release gate not passed** until that gate is passed or waived. It is a warning and never stops a release.', 'With no gates set up, no release is asked for any.', 'Removing a gate removes the results recorded against it. **Undo** brings them back.', 'Standard changes, and releases to Dev or Staging/UAT, are not asked for gates.'],
        why: 'Gates only work if they are the same for everyone and written down. Deciding them once, in one place, stops each team inventing its own bar.',
        say: 'I agree the release gates once with security, privacy and accessibility leads, then every production change is held to the same evidence.',
        run: async () => {
          const s = page.getByRole('dialog', { name: 'Set up' });
          await click(s.getByRole('group', { name: 'What to set up' }).getByRole('button', { name: 'Gates' }));
          await fill(s.getByLabel('Gate name'), 'Performance test');
          await fill(s.getByLabel('What passing means'), 'Response time under 300 ms at twice peak load');
          await click(s.getByRole('button', { name: 'Add gate' }));
          await s.getByRole('list', { name: 'Gates' }).scrollIntoViewIfNeeded();
          await pause(700);
        },
        after: async () => {
          // Taken out again so the rest of the tour shows the demo's own three gates.
          await page.getByRole('dialog', { name: 'Set up' }).getByRole('button', { name: 'Remove gate Performance test' }).click();
        },
      },
      {
        id: 'working-time',
        title: 'Count spare time in working hours',
        doThis: ['Still in **Set up**, select **Working time**.', 'Tick **Count spare time in working hours only**.', 'Choose the working days and hours, then **Save working time**.'],
        see: ['Days of the week and a begin and finish time.', 'After saving, every spare-time figure reads like “2 working days 3h”.'],
        why: 'A release that finishes Friday evening with a milestone on Monday morning has 65 hours on the clock but about one hour that anyone is at work.',
        say: 'I measure slack in working hours, not clock hours, because a weekend is not time a team can use.',
        run: async () => {
          const s = page.getByRole('dialog', { name: 'Set up' });
          await click(s.getByRole('group', { name: 'What to set up' }).getByRole('button', { name: 'Working time' }));
          await click(s.getByLabel('Count spare time in working hours only'));
          await pause(600);
        },
        after: async () => {
          // Left unsaved: the rest of the tour uses clock hours, like the demo.
          await click(page.getByRole('dialog', { name: 'Set up' }).getByRole('button', { name: 'Done' }));
        },
      },
      {
        id: 'bookings-view',
        title: 'See the booking, and what it now clashes with',
        doThis: ['Select **Done** to close Set up, then select **Environments**.', 'Find the Staging/UAT row on 13 October.', 'The new grey dashed box is the “Performance test” booking.', 'Read the conflict column: any release that overlaps it on that shared environment is now listed as **Environment double-booking**.', 'Move the release with a **Move to…** suggestion, or change the booking’s times in Set up.'],
        see: ['The booking drawn across the hours it holds the environment.', 'Releases that overlap it turn red.', 'Each conflict names both sides: the release and the booking, with who booked it.', 'Two bookings that overlap each other are flagged too, with the advice to move one of them.', 'A release marked as using its own temporary environment is not flagged.'],
        why: 'This is the collision the calendar exists to prevent: a deployment landing in the middle of someone else’s test run and invalidating a day of results.',
        say: 'When a booking and a release collide I see it the moment either is entered, and I resolve it before the day, not during it.',
        run: async () => {
          await click(page.getByRole('button', { name: 'Environments' }));
          await page.getByRole('button', { name: 'Today' }).click().catch(() => {});
          await page.getByText(/^Performance test/).first().scrollIntoViewIfNeeded().catch(() => {});
          await pause(800);
        },
        after: async () => {
          await page.getByRole('button', { name: 'Month', exact: true }).click();
        },
      },
    ],
  },
  {
    part: 'Part 6. Before the release: UAT, readiness and the CAB',
    intro: 'Three things happen before a change goes to production: users test it, the people responsible decide whether it is ready, and the Change Advisory Board reviews it.',
    steps: [
      {
        id: 'uat',
        title: 'Run a UAT round',
        doThis: ['Select **UAT** in the header.', 'Choose a round at the top: every release, one week, or one milestone.', 'Change a result straight from the list when one arrives by email.', 'Look at **Results still owed** at the bottom to see who to chase.'],
        see: ['Four totals: releases signed off, journeys passed, failed, still to run.', 'Each release with its journeys and a status box.', '**Download form for testers** makes an Excel form. **Import results** reads it back. **Export summary to Excel** is for the official record.'],
        why: 'Collecting UAT results is chasing. One page that batches the releases going out together and lists who still owes a result turns that into a checklist.',
        say: 'I batch UAT by release train and track every user journey to sign-off, so the go/no-go decision is based on evidence, not on who replied to an email.',
        run: async () => {
          await click(header('UAT'));
          await page.getByRole('heading', { level: 1, name: 'User acceptance testing' }).waitFor();
          const options = await page.getByLabel('Round', { exact: true }).locator('option').allInnerTexts();
          await pick(page.getByLabel('Round', { exact: true }), { label: options.find((t) => t.startsWith('For milestone: Checkout relaunch')) });
          await pause(800);
        },
      },
      {
        id: 'uat-typed',
        title: 'UAT results, way 1: type one in',
        doThis: ['Use this when a result reaches you by email or in conversation.', 'On the **UAT** page, find the release’s box and the journey’s row.', 'Choose the result in the **Result** drop-down on that row: Pass, Fail, Blocked or Not run.', 'It is saved at once. There is no save button.', 'For the tester, date, reference or notes, select **Open release** on that box and fill them in under **User acceptance testing (UAT)**.'],
        see: ['One box per release in the round, with its journeys listed.', 'A drop-down on every row.', 'The totals at the top change as soon as you choose.', 'The release’s status line changes too, for example from “1 failed” to “waiting for sign-off”.'],
        why: 'Most results arrive as a one-line email. If recording one takes more than a click, it does not get recorded, and the release manager is back to keeping a private list.',
        say: 'I record every UAT result the moment I hear it, in one place, so the status I report is the status that is true.',
        run: async () => {
          const box = page.locator('[data-uat-release="rel-m1-payments-prod"]');
          await box.scrollIntoViewIfNeeded();
          const sel = box.getByRole('combobox').nth(1);
          await pick(sel, 'pass');
          await box.scrollIntoViewIfNeeded();
          await pause(700);
        },
      },
      {
        id: 'uat-form',
        title: 'UAT results, way 2: send testers an Excel form',
        doThis: ['Use this when several testers fill in a spreadsheet.', 'On the **UAT** page, select **Download form for testers**. You get a file named `uat-form-<date>.xlsx`.', 'Send it to the testers or put it on a shared drive.', 'They fill in **Tester**, **Result** (a drop-down), **Tested on**, **Reference** and **Notes**. They leave **Journey ID** alone.', 'When it comes back, select **Import results** and choose the file.', 'Read the green line that appears.'],
        see: ['“2 results updated from “uat-form-filled.xlsx”.”', 'Only rows that changed are counted, so importing the same file twice changes nothing.', 'The journeys now show the tester, the date and the reference from the file.', 'The form has one row per journey in the round you chose, so choose the round first.', '**Undo** takes back an import.'],
        why: 'Business testers will not log in to a release tool, but they will fill in a spreadsheet. A form that goes out and comes back in without retyping removes the slowest, most error-prone part of UAT.',
        say: 'I give testers a form they already know how to use, and read it back in, so results are captured without anyone retyping them.',
        run: async () => {
          const wait = page.waitForEvent('download');
          await click(page.getByRole('button', { name: 'Download form for testers' }));
          const file = join(OUT, 'uat-form.tmp.xlsx');
          await (await wait).saveAs(file);
          // What two testers would send back.
          const wb = new ExcelJS.Workbook();
          await wb.xlsx.readFile(file);
          let n = 0;
          wb.worksheets[0].eachRow((row) => {
            const id = String(row.getCell(1).value ?? '');
            if (!id.startsWith('uat-') || n >= 2) return;
            n += 1;
            row.getCell(5).value = n === 1 ? 'Alex' : 'Priya';
            row.getCell(6).value = 'Pass';
            row.getCell(7).value = '2026-10-22';
            row.getCell(8).value = `TASK004${n}`;
            row.getCell(9).value = 'Tested on the staging build';
          });
          const filled = Buffer.from(await wb.xlsx.writeBuffer());
          unlinkSync(file);
          await point(page.getByRole('button', { name: 'Import results' }));
          await page.getByLabel('Results file').setInputFiles({ name: 'uat-form-filled.xlsx', mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', buffer: filled });
          await page.getByRole('status').filter({ hasText: 'uat-form-filled.xlsx' }).scrollIntoViewIfNeeded();
          await pause(900);
        },
      },
      {
        id: 'uat-system',
        title: 'UAT results, way 3: import from ServiceNow or another system',
        doThis: ['Use this when testing is tracked as tasks in your organisation’s system.', 'In that system, export the test tasks as CSV or Excel. Include the number, short description, state, who it is assigned to, and the parent (the release).', 'On the **UAT** page, select **Import results** and choose the file.', 'Read the line that appears. It counts what was updated and added, and lists any row it could not use.'],
        see: ['“0 results updated, 1 new journey added from “servicenow.csv”. 1 row could not be used:” followed by the row number and the reason.', '**Number** is read as the reference, **Short description** as the journey, **State** as the result, **Assigned to** as the tester, **Parent** as the release.', '**Closed Complete** is a pass, **Closed Incomplete** a fail, **Work in progress** not run.', 'A row naming a release in your schedule and a journey you had not listed adds that journey.', 'A row that matches no release is listed and skipped. The rest are still imported.', 'These column names are common ServiceNow defaults and are a best guess. If yours differ, rename the columns in the file first.'],
        why: 'When the organisation already tracks testing in a system of record, the release calendar should read from it, not ask people to enter results twice.',
        say: 'Where UAT lives in ServiceNow I import the task export, so the calendar reflects the system of record and I can still see at a glance what is unsigned.',
        run: async () => {
          const csv = [
            'Number,Short description,State,Assigned to,Parent',
            'TASK0050,Check the receipt email,Closed Incomplete,Jo,Payments API 4.1 → Production',
            'TASK0051,Something unrelated,Closed Complete,Jo,Not a release',
          ].join('\n');
          await point(page.getByRole('button', { name: 'Import results' }));
          await page.getByLabel('Results file').setInputFiles({ name: 'servicenow.csv', mimeType: 'text/csv', buffer: Buffer.from(csv) });
          await page.getByRole('status').filter({ hasText: 'servicenow.csv' }).scrollIntoViewIfNeeded();
          await pause(900);
        },
        after: async () => {
          await click(page.getByRole('button', { name: 'Back to calendar' }));
        },
      },
      {
        id: 'readiness',
        title: 'Hold the readiness review',
        doThis: ['Select **Readiness** in the header.', 'Choose what you are reviewing: every release, one week, or one milestone.', 'Read each release: six lines, each Ready, Check or Not ready.', 'Tick what is true under **Asked in the room**, choose Go, No-go or Delay, and select **Record decision**.'],
        see: ['Three totals: Ready, Check, Not ready.', 'For each release: schedule, change request, UAT, gates, deployment, milestone.', '**What stands in the way:** every “Not ready” line in the batch.', '**Decisions on record:** each decision with its date, who took it and why.'],
        why: 'A go-live decision should be taken with every fact on one page, by named people, and written down. If the standards are not met, the right decision is to delay, and the record shows it was a decision and not an accident.',
        say: 'A week before go-live I convene a readiness review: one page showing every release against schedule, paperwork, UAT, gates and the critical path. We record go, no-go or delay, and we delay if the standards are not met.',
        run: async () => {
          await click(header('Readiness'));
          await page.getByRole('heading', { level: 1, name: 'Readiness review' }).waitFor();
          const options = await page.getByLabel('Reviewing').locator('option').allInnerTexts();
          await pick(page.getByLabel('Reviewing'), { label: options.find((t) => t.startsWith('For milestone: Checkout relaunch')) });
          await pause(900);
        },
        after: async () => {
          await click(page.getByRole('button', { name: 'Back to calendar' }));
        },
      },
      {
        id: 'cab',
        title: 'Print the CAB agenda',
        doThis: ['Select **CAB agenda** in the header.', 'Use the arrows to choose the week.', 'Select **Print agenda**.'],
        see: ['The four roles that must attend: Change Manager, Operations, Development, Business / Product.', 'Normal changes to approve, Emergency changes to review, Standard changes for information.', 'For each change: risk, how it is deployed, whether its request is complete, its UAT and gates, and any milestone it is critical to.', 'Milestones, conflicts to resolve, and open risks.'],
        why: 'A Change Advisory Board does not need to be a heavy committee. Four roles and a one-page agenda built from the calendar is enough to make good decisions quickly.',
        say: 'I start with a minimum viable CAB: a change manager plus operations, development and product, working from an agenda generated straight from the calendar.',
        run: async () => {
          await click(header('CAB agenda'));
          await page.getByRole('heading', { name: 'Change Advisory Board agenda' }).waitFor();
          await click(page.getByRole('button', { name: 'Next week' }));
          await click(page.getByRole('button', { name: 'Next week' }));
          await pause(800);
        },
        after: async () => {
          await click(page.getByRole('button', { name: 'Back to calendar' }));
        },
      },
    ],
  },
  {
    part: 'Part 7. After the release: measuring it',
    intro: 'Once a release has run, you record how it went and hold a review. Those records become the four DORA metrics.',
    steps: [
      {
        id: 'outcome',
        title: 'Record how a release went',
        doThis: ['Open a Production release that has run.', 'Set **Status** to **Completed**.', 'Under **How it went**, fill in when work began.', 'If it caused a failure, tick the box and fill in when service was restored.', 'Preview and save.'],
        see: ['**Work began** gives the lead time.', '**It caused a failure in production** gives the failure rate.', '**Service restored** gives the time to recovery.'],
        why: 'You cannot improve what you do not measure. Three facts per release, recorded honestly, are enough to produce all four metrics.',
        say: 'After every production release I record three facts: when work started, whether it failed, and when service was restored. That is all DORA needs.',
        run: async () => {
          // Reached from the UAT page, which lists it by name wherever the calendar happens to be.
          await header('UAT').click();
          await page.getByRole('button', { name: 'Open Loyalty API 1.0 → Production' }).click();
          const d = page.getByRole('dialog');
          await d.getByRole('group', { name: 'Schedule' }).scrollIntoViewIfNeeded();
          await pick(d.getByLabel('Status'), 'completed');
          await fill(d.getByLabel('Work began (first commit)'), '2026-10-12T09:00');
          await click(d.getByLabel(/It caused a failure in production/));
          await fill(d.getByLabel('Service restored'), '2026-10-17T13:30');
          await d.getByRole('group', { name: 'How it went' }).scrollIntoViewIfNeeded();
          await pause(700);
        },
      },
      {
        id: 'review',
        title: 'Hold the post-release review',
        doThis: ['Still in the release details, scroll to **Post-release review**. It appears once the release is Completed.', 'Fill in when the review was held.', 'Write what was learned, and what will change, including any improvement to the rollback plan.', 'Preview and save.'],
        see: ['When the review is due: 48 hours after the release finished.', 'A note saying it is not held yet, or overdue.', 'Until it is recorded, the release shows **Post-release review due** in the conflict column.'],
        why: 'The review is where a failure becomes an improvement. Holding it within two days, without blame, and writing down what will change is what stops the same incident happening twice.',
        say: 'Within 48 hours of every production release I run a blameless post-mortem, record the lessons, and update the rollback plan for the next cycle.',
        run: async () => {
          const d = page.getByRole('dialog');
          const review = d.getByRole('group', { name: 'Post-release review' });
          await review.scrollIntoViewIfNeeded();
          await fill(review.getByLabel('Review held on'), '2026-10-18');
          await fill(review.getByLabel('What we learned'), 'The health check passed before the cache had warmed.');
          await fill(review.getByLabel('What we will change'), 'Add a cache warm-up step; the rollback plan now names the previous image tag.');
          await review.scrollIntoViewIfNeeded();
          await pause(700);
        },
        after: async () => {
          await page.keyboard.press('Escape');
        },
      },
      {
        id: 'dora',
        title: 'Read the DORA metrics',
        doThis: ['Select **DORA metrics** in the header.', 'Read the four tiles: the current figure, the baseline, and better or worse.', 'Use the buttons above the bar graph to switch metric.', 'Grey bars are the baseline weeks, blue bars are the weeks since.'],
        see: ['**Deployment Frequency:** how often changes reach production. Higher is better.', '**Lead Time for Changes:** how long a change waits to reach production. Lower is better.', '**Mean Time to Recovery:** how long service takes to come back. Lower is better.', '**Change Failure Rate:** how many deployments cause a failure. Lower is better.'],
        why: 'Two of the four measure speed and two measure stability. Watching them together stops you buying speed with outages, or stability with stagnation.',
        say: 'I measure the release process with the four DORA metrics, against a baseline, so I can show leadership both velocity and stability improving.',
        run: async () => {
          await click(header('DORA metrics'));
          await page.getByRole('heading', { level: 1, name: 'DORA metrics' }).waitFor();
          await pause(900);
        },
      },
      {
        id: 'dora-teams',
        title: 'Compare teams, and export the report',
        doThis: ['Scroll to **Compare** and choose **By team** or **By product**.', 'Select a team’s name to see its own tiles and charts.', 'Select **Save as PDF** for a report, or **Export to Excel** for a formatted workbook.'],
        see: ['One row per team with the four metrics and an arrow against that team’s own history.', 'The PDF has all four charts. The workbook has five sheets with colour-coded verdicts.'],
        why: 'An average hides the team that is struggling. Comparing teams shows where to help, and a report you can hand over makes the improvement visible to people who never open the tool.',
        say: 'I break the metrics down by team to find where coaching is needed, and I report them to leadership monthly in a format they can read in two minutes.',
        run: async () => {
          await page.getByRole('heading', { name: 'Compare' }).scrollIntoViewIfNeeded();
          await pause(800);
        },
      },
      {
        id: 'dora-baseline',
        title: 'Set the DORA baseline',
        doThis: ['On the **DORA metrics** page, scroll to **Baseline settings** and select **Show**.', '**Tracking began on:** choose the date from which deployments count as tracked.', 'Type the four starting figures: **Deployments per week**, **Lead time, in days**, **Failure rate, %**, **Time to recovery, in hours**.', 'Fill in all four or none.', 'Select **Save baseline settings**.'],
        see: ['The tiles now compare your tracked figures with these numbers and say **Better** or **Worse**.', 'On the bar graph, grey bars are baseline weeks and blue bars are tracked weeks.', 'If you leave the four figures blank, deployments from before the tracking date are used as the baseline instead.', 'To get starting figures: count last quarter’s production deployments and divide by the weeks; take change-caused incidents as a share of them; ask teams for a typical commit-to-production time and a typical time to restore.', 'Rough figures are fine. They only set the starting line.'],
        why: 'A metric with nothing to compare against is just a number. The baseline is what turns “we deploy 4.5 times a week” into “we deploy 60% more often than before”.',
        say: 'Before changing a process I fix the baseline, so that months later I can show the improvement in numbers, not opinion.',
        run: async () => {
          const box = page.locator('details').filter({ has: page.getByText('Baseline settings', { exact: true }) }).last();
          await box.scrollIntoViewIfNeeded();
          if (!(await box.evaluate((el) => el.open))) await click(box.locator('summary'));
          await fill(page.getByLabel('Deployments per week'), '2.5');
          await fill(page.getByLabel('Lead time, in days'), '6');
          await fill(page.getByLabel('Failure rate, %'), '30');
          await fill(page.getByLabel('Time to recovery, in hours'), '8');
          await page.getByRole('button', { name: 'Save baseline settings' }).scrollIntoViewIfNeeded();
          await pause(700);
        },
        after: async () => {
          await click(page.getByRole('button', { name: 'Save baseline settings' }));
          await click(page.getByRole('button', { name: 'Back to calendar' }));
        },
      },
      {
        id: 'dora-hotfix',
        title: 'Record a deployment that was not on the calendar',
        doThis: ['There is no separate form for a deployment. A deployment is a Production release marked Completed, so add it as one.', 'Select **New release**. Type a title, choose the team and product, and **Production**.', 'Choose the change class. An urgent fix is **Emergency**.', 'Set **Begins** and **Finishes** to when it really ran, even though that is in the past. Select **Add release**.', 'In its details, set **Status** to **Completed**.', 'Under **How it went**, fill in **Work began**. If it caused a failure, tick the box and fill in **Service restored**.', 'Select **Preview impact**, then **Save changes**.'],
        see: ['The hotfix, dated two days ago, marked Completed.', 'The DORA page counts it straight away: one more deployment, and its lead time.', 'It appears under **Needs attention** as owing a post-release review, as every Normal and Emergency change to Production does.', 'To load many past deployments at once, use **Import** with a JSON file that has a `deployments` list. **Download JSON template** shows the shape.'],
        why: 'Hotfixes and out-of-hours changes are exactly the deployments that fail most and get recorded least. If they are left out, the failure rate looks better than it is.',
        say: 'Unplanned changes go on the record after the fact, because metrics that leave out the emergencies are flattering and useless.',
        run: async () => {
          await click(page.getByRole('button', { name: 'New release' }));
          const d = page.getByRole('dialog', { name: 'New release' });
          await fill(d.getByLabel('Title'), 'Payments hotfix 4.0.1 → Production');
          await pick(d.getByLabel('Team', { exact: true }), { label: 'Payments Core' });
          await pick(d.getByLabel('Product', { exact: true }), { label: 'Payments API' });
          await pick(d.getByLabel('Environment'), { label: 'Production' });
          await pick(d.getByLabel('Change class'), 'emergency');
          await fill(d.getByLabel('Begins'), '2026-10-05T22:00');
          await fill(d.getByLabel('Finishes'), '2026-10-05T23:00');
          await click(d.getByRole('button', { name: 'Add release' }));
          const r = page.getByRole('dialog', { name: 'Payments hotfix 4.0.1 → Production' });
          await r.waitFor();
          await pick(r.getByLabel('Status'), 'completed');
          await fill(r.getByLabel('Work began (first commit)'), '2026-10-05T19:30');
          await r.getByRole('group', { name: 'How it went' }).scrollIntoViewIfNeeded();
          await page.mouse.move(700, 300);
          await pause(700);
        },
        after: async () => {
          const d = page.getByRole('dialog');
          await click(d.getByRole('button', { name: 'Preview impact' }));
          await click(d.getByRole('button', { name: 'Save changes' }));
          await page.getByRole('dialog').waitFor({ state: 'detached' });
        },
      },
    ],
  },
  {
    part: 'Part 8. Using it for real',
    intro: 'The demo is for learning. For your own work, you clear it and keep your data somewhere safe.',
    steps: [
      {
        id: 'import',
        title: 'Import a schedule: choose the file and match the columns',
        doThis: ['Select **Import** in the header.', 'If you are starting from nothing, select **Download CSV template**, open it in Excel, and fill in one row per release.', 'The columns you must have are: title, team, product, environment, start, end.', 'Select **Choose file** and pick your CSV.', 'Under **2. Match your columns**, check each field shows the right column from your file. Change any that are wrong.'],
        see: ['“Selected:” and your file’s name.', 'How many rows were found.', 'One drop-down per field. Under each, an example value from your file, so you can see it matched the right column.', 'Fields marked **(required)**. Until each has a column, a red line says which are missing.', 'Optional fields left at **Not in file** are simply skipped.', 'Times with no time zone are read in the zone shown under the app’s title.'],
        why: 'Nobody starts from nothing. The schedule already exists in a spreadsheet or a ticket export, and re-typing it is where errors come from.',
        say: 'I bring the existing schedule in from wherever it lives, so day one starts with real data instead of a blank calendar.',
        run: async () => {
          await click(page.getByRole('button', { name: 'Month', exact: true }));
          await click(header('Import'));
          const d = page.getByRole('dialog', { name: 'Import a schedule' });
          const csv = [
            'title,team,product,environment,start,end,change_class',
            'Partner Portal 1.0 → Staging/UAT,Partner Programmes,Partner Portal,staging,2026-10-20 10:00,2026-10-20 12:00,normal',
            'Partner Portal 1.0 → Production,Partner Programmes,Partner Portal,prod,2026-10-27 10:00,2026-10-27 12:00,normal',
            'Partner Portal 1.1 → Production,Partner Programmes,Partner Portal,prod,2026-11-03 12:00,2026-11-03 10:00,normal',
          ].join('\n');
          await point(d.getByText('Choose file'));
          await d.locator('input[type=file]').setInputFiles({ name: 'partner-schedule.csv', mimeType: 'text/csv', buffer: Buffer.from(csv) });
          await d.getByRole('heading', { name: '2. Match your columns' }).scrollIntoViewIfNeeded();
          await pause(900);
        },
      },
      {
        id: 'import-review',
        title: 'Import a schedule: review, then import',
        doThis: ['Scroll to **3. Review**.', 'Choose **Add to current data** to keep what you have, or **Replace current data** to start again from this file.', 'Read how many rows are ready and how many are rejected.', 'Read the reason beside each rejected row. Fix those in your file later and import it again.', 'Select **Import … releases**.'],
        see: ['“2 rows ready to import, 1 rejected”.', 'The rejected row with its row number and the exact reason: here, it ends before it begins.', 'Good rows are still imported. A bad row never blocks the rest.', 'With **Add**, a row whose ID matches an existing release updates it instead of adding a second one.', 'Teams, products and systems named in the file are created if they do not exist.', 'A JSON file is treated as a full schedule: it replaces everything. **Set up → Your data → Download all data** makes one, which is how you back up and restore.'],
        why: 'An import that fails on the first bad row, or silently drops rows, cannot be trusted. Saying exactly which rows were left out and why is what makes it safe to use on real data.',
        say: 'When I load a schedule I get a line-by-line account of what was rejected and why, so nothing goes missing between the spreadsheet and the calendar.',
        run: async () => {
          const d = page.getByRole('dialog', { name: 'Import a schedule' });
          await d.getByRole('heading', { name: '3. Review' }).scrollIntoViewIfNeeded();
          await point(d.getByRole('button', { name: /^Import \d+ release/ }));
          await pause(800);
        },
        after: async () => {
          await click(page.getByRole('dialog', { name: 'Import a schedule' }).getByRole('button', { name: /^Import \d+ release/ }));
          await page.getByRole('dialog').waitFor({ state: 'detached' });
        },
      },
      {
        id: 'undo',
        title: 'Check the import, and undo it if it is wrong',
        doThis: ['Read the **Last change** line above the calendar: it says what was just imported.', 'Look for the new releases on the calendar and any new entries in the conflict column.', 'If it is not what you wanted, select **Undo**, on that line or in the header.'],
        see: ['The imported releases on their dates, checked against everything else like any other release.', '**Undo** takes back the last saved change of any kind: an import, an edit, a deletion, a change in Set up.', 'Undo works back through the changes made since the page was loaded. After a reload there is nothing to undo.', 'To delete one release instead, open it and select **Delete release** at the bottom.'],
        why: 'People only try things in a tool when a mistake is cheap. One-click undo is what makes it safe to import first and inspect afterwards.',
        say: 'Every change to the calendar can be reversed in one step, which is why people are willing to keep it up to date.',
        run: async () => {
          await point(header('Undo'));
          await pause(800);
        },
        after: async () => {
          await click(header('Undo'));
        },
      },
      {
        id: 'export',
        title: 'Send the calendar to Outlook or Google Calendar',
        doThis: ['Select **Export .ics** in the header.', 'Under **Releases to include**, choose **All teams** or one team.', 'Select **Download .ics**. The button shows how many releases will be in the file.', '**Outlook:** File, Open & Export, Import/Export, “Import an iCalendar (.ics) file”, choose the file, then “Import”.', '**Google Calendar:** Settings (the cog), Import & export, choose the file and which calendar to add it to, then Import.', '**Apple Calendar:** File, Import, choose the file.'],
        see: ['A file named for the team, ending in .ics.', 'Each release becomes one calendar entry with its title, begin and finish time, team, product, environment, change class and status.', 'Blackouts, freezes and maintenance windows are included as entries that do not block your time.', 'Milestone due dates are included.', 'It is a snapshot. If the schedule changes, export again and re-import; the calendar app does not update by itself.', 'Bookings, conflicts, UAT results and gates are not in the file.'],
        why: 'People live in their own calendars. Putting release dates there means they see them without opening another tool.',
        say: 'I publish the release calendar into the calendars people already use, because a schedule nobody sees does not prevent anything.',
        run: async () => {
          await click(header('Export .ics'));
          const d = page.getByRole('dialog', { name: 'Export calendar feed' });
          await pick(d.getByLabel('Releases to include'), { label: 'Checkout' });
          await point(d.getByRole('button', { name: /^Download \.ics/ }));
          await pause(700);
        },
        after: async () => {
          const got = page.waitForEvent('download').catch(() => null);
          await page.getByRole('dialog', { name: 'Export calendar feed' }).getByRole('button', { name: /^Download \.ics/ }).click();
          await got;
        },
      },
      {
        id: 'guide',
        title: 'Find the user guide',
        doThis: ['Select **User guide** in the header.', 'Use the contents list to jump to a section.', 'Read **Limitations** before relying on the tool for something new.'],
        see: ['The full guide, inside the app, with no internet needed.', 'It is the same text as `docs/USER-GUIDE.md` in the repository.', 'A **Limitations** section saying plainly what the app does not do.'],
        why: 'A tool people rely on needs its rules written down where they work, including what it cannot do.',
        say: 'I document how the process works and where its limits are, so the team is never guessing what a warning means.',
        run: async () => {
          await click(header('User guide'));
          await pause(800);
        },
        after: async () => {
          await page.getByRole('button', { name: 'Back to calendar' }).first().click();
        },
      },
      {
        id: 'data',
        title: 'Go live and choose where your data lives',
        doThis: ['Select **Set up**, then **Your data**.', 'To start your own schedule, select **Go live: clear demo data**.', 'To keep your data in a folder on your computer, select **Keep my data in a folder…**.', 'Select **Download all data** now and then for a backup.'],
        see: ['Where your data is kept right now.', 'A folder keeps a dated backup every day and notices if a file is changed outside the app.', 'The line under the app’s title always says where your data is.'],
        why: 'A calendar people rely on has to be trustworthy. That means it survives a browser clean-out, it is backed up, and tampering is noticed.',
        say: 'I treat the release calendar as a system of record: backed up daily, with an audit trail, so its history can be trusted in a post-incident review.',
        run: async () => {
          await click(header('Set up'));
          await click(page.getByRole('dialog', { name: 'Set up' }).getByRole('group', { name: 'What to set up' }).getByRole('button', { name: 'Your data' }));
          await pause(800);
        },
      },
      {
        id: 'folder',
        title: 'Keep your data in a folder',
        doThis: ['Still in **Set up → Your data**, select **Keep my data in a folder…**.', 'Choose a folder on your computer. An empty one is best.', 'Allow the browser to edit files in it when it asks.', 'Read the line under the app’s title: it now says **Saved in folder “…”**.'],
        see: ['What is on screen is written into the folder straight away, and every change after that.', 'Sub-folders by kind of data: schedule, setup, guardrails, milestones, dora, uat, readiness, and backups.', 'A dated copy every day inside **backups**. The newest 14 are kept.', 'Every file has a fingerprint, and the set is sealed with a key only this browser holds.', 'This works in Chrome and Edge. In the pictures the folder is called “plans”.'],
        why: 'Data that lives only inside a browser disappears when the browser is cleaned. A folder on disk can be backed up, copied to GitHub, and restored.',
        say: 'I keep the release record somewhere that survives a laptop rebuild, with daily copies, because a calendar that can vanish is not a system of record.',
        run: async () => {
          // The folder picker is the browser's own window, which a script cannot drive, so it is answered with a folder in the browser's private storage.
          await page.evaluate(() => {
            window.showDirectoryPicker = async () => (await navigator.storage.getDirectory()).getDirectoryHandle('plans', { create: true });
          });
          await click(page.getByRole('button', { name: 'Keep my data in a folder…' }));
          await page.getByText('Saved in folder “plans”').first().waitFor();
          await pause(900);
        },
        after: async () => {
          // Choosing a folder reloads the schedule from it, which closes Set up by itself.
          const done = page.getByRole('dialog', { name: 'Set up' }).getByRole('button', { name: 'Done' });
          if (await done.count()) await done.click();
        },
      },
      {
        id: 'folder-changed',
        title: 'When a file is changed outside the app',
        doThis: ['This is what you see if a file in the folder is edited by hand, damaged, or replaced.', 'Open the app as usual.', 'In place of the calendar, a page headed **This folder was changed outside the app** appears.', 'Read the list of changed files.'],
        see: ['The name of each changed file, here `schedule/releases.json`.', 'Nothing has been loaded and nothing has been overwritten.', '**Restore the backup from … (N releases):** puts back the newest intact backup. The button tells you its date and how many releases it holds.', '**Accept the changed files:** keeps the files as they are and reseals the folder. Use it only if you made the change on purpose.', '**Use browser storage instead:** leaves the folder untouched and goes back to the copy kept in this browser.', 'If the button reads **No intact backup to restore**, use a copy kept elsewhere: GitHub or the root-owned daily copy.'],
        why: 'A schedule that can be quietly edited in a text editor cannot be trusted in a post-incident review. Refusing to load a changed folder, and saying exactly what changed, is what makes the record evidence.',
        say: 'My release record is tamper-evident: if a file is altered outside the tool, it tells me which one before I rely on it.',
        run: async () => {
          // Wait until the folder is fully written, then change a file behind the app's back.
          await page.evaluate(async () => {
            const root = await (await navigator.storage.getDirectory()).getDirectoryHandle('plans');
            const read = async () => (await (await (await root.getDirectoryHandle('schedule')).getFileHandle('releases.json')).getFile()).text();
            const sha = async (t) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)))].map((b) => b.toString(16).padStart(2, '0')).join('');
            for (let i = 0; i < 100; i++) {
              try {
                const manifest = JSON.parse(await (await (await root.getFileHandle('manifest.json')).getFile()).text());
                if (manifest.files['schedule/releases.json'] === (await sha(await read()))) break;
              } catch {
                // not written yet
              }
              await new Promise((r) => setTimeout(r, 100));
            }
            const handle = await (await root.getDirectoryHandle('schedule')).getFileHandle('releases.json');
            const w = await handle.createWritable();
            await w.write((await read()).replace('Loyalty API 1.0', 'Edited by hand'));
            await w.close();
          });
          await page.clock.setFixedTime(NOW);
          await page.goto(BASE);
          await page.getByRole('heading', { name: 'This folder was changed outside the app' }).waitFor();
          await pause(900);
        },
      },
      {
        id: 'folder-restore',
        title: 'Restore the backup',
        doThis: ['Select **Restore the backup from …**.', 'The calendar opens with the data as it was when that backup was taken.', 'Read the green line confirming the restore.', 'Check your most recent changes. Anything saved after the backup was taken is not in it.'],
        see: ['“Restored the backup…” above the calendar.', 'The header says **Saved in folder “plans”** again: the folder has been resealed.', 'The release that was altered by hand has its real name back.', 'To go back further than the newest backup, use the root-owned daily copy on Linux (`sudo rct-restore <date>`) or the GitHub history.', 'If the whole folder is lost, see “Getting your data back after a loss” in the User guide.'],
        why: 'A backup nobody has restored from is a hope, not a backup. Knowing the restore takes one click, and having done it, is what lets you rely on the tool.',
        say: 'I rehearse the restore, not just the backup, the same way I expect a rollback to be rehearsed before a release.',
        run: async () => {
          await click(page.getByRole('button', { name: /^Restore the backup from/ }));
          await page.getByRole('status').filter({ hasText: 'Restored the backup' }).waitFor();
          await pause(900);
        },
      },
    ],
  },
];

// ---------- run it ----------
let n = 0;
const done = [];
for (const part of tour) {
  for (const step of part.steps) {
    n += 1;
    const file = `${String(n).padStart(2, '0')}-${step.id}.png`;
    process.stdout.write(`${String(n).padStart(2, ' ')}. ${step.title} ... `);
    const at = Math.max(0, Math.round((Date.now() - T0) / 1000));
    await caption(`${n}. ${step.title}`, step.doThis[0].replace(/\*\*/g, ''));
    await step.run();
    // The picture is taken without the caption bar; the video keeps it.
    await hideCaption();
    await page.screenshot({ path: join(OUT, file) });
    await caption(`${n}. ${step.title}`, step.say);
    await showCaption();
    await pause(3800);
    if (step.after) await step.after();
    done.push({ ...step, n, file, part: part.part, at });
    console.log('ok');
  }
}
await caption('That is the whole tool.', 'Open the User guide in the header for every detail, including what the tool cannot do.');
await pause(3500);
const LENGTH = Math.round((Date.now() - T0) / 1000);
const clock = (t) => `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
await context.close();
await browser.close();

if (VIDEO) {
  const recorded = readdirSync(OUT).find((f) => f.endsWith('.webm'));
  if (recorded) {
    const webm = join(OUT, 'walkthrough.webm');
    renameSync(join(OUT, recorded), webm);
    // MP4 plays everywhere and is a quarter of the size. Needs ffmpeg; without it the .webm is kept.
    // Chapters, one per step, so a player's chapter list is an index of the tour.
    const meta = join(OUT, 'chapters.txt');
    writeFileSync(
      meta,
      [';FFMETADATA1', 'title=Release Control Tower walkthrough', ...done.flatMap((s, i) => ['[CHAPTER]', 'TIMEBASE=1/1', `START=${s.at}`, `END=${done[i + 1]?.at ?? LENGTH}`, `title=${s.n}. ${s.title.replace(/[=;#\\]/g, ' ')}`])].join('\n'),
    );
    const mp4 = spawnSync('ffmpeg', ['-loglevel', 'error', '-y', '-i', webm, '-i', meta, '-map_metadata', '1', '-map_chapters', '1', '-c:v', 'libx264', '-preset', 'slow', '-crf', '28', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-an', join(OUT, 'walkthrough.mp4')]);
    rmSync(meta, { force: true });
    if (mp4.status === 0) rmSync(webm);
    else console.log('ffmpeg is not installed, so the video was left as walkthrough.webm. Install ffmpeg and run again for an .mp4.');
  }
}

// ---------- the index ----------
// What someone might look for, and the step that shows it. Checked below: every id must be a real step.
const INDEX = [
  ['Attention list: read it', 'attention'], ['Attention list: clear a line', 'attention-fix'], ['Backup: keep data in a folder', 'folder'], ['Backup: restore it', 'folder-restore'],
  ['Baseline for DORA', 'dora-baseline'], ['Booking: add one', 'bookings'], ['Booking: see what it clashes with', 'bookings-view'], ['CAB agenda', 'cab'],
  ['Calendar file for Outlook or Google', 'export'], ['Change request', 'rfc'], ['Conflict: read one', 'conflicts'], ['Conflict: try a fix first (What-if)', 'whatif'],
  ['Critical path', 'path'], ['Data: where it is kept, and going live', 'data'], ['Delete a release', 'delete'], ['Dependencies between releases', 'dependencies'],
  ['Deployment not on the calendar (hotfix)', 'dora-hotfix'], ['Deployment strategy', 'strategy'], ['DORA metrics: read them', 'dora'], ['DORA metrics: by team, PDF and Excel', 'dora-teams'],
  ['Environments view', 'environments'], ['Ephemeral environment: for everyone', 'env-setup'], ['Ephemeral environment: for one release', 'env-release'], ['Ephemeral environment: what the view shows', 'env-view'],
  ['Feature flag: note it', 'strategy'], ['Feature flag: where it shows', 'flag-shown'], ['Folder changed outside the app', 'folder-changed'], ['Gates: decide them', 'gates-setup'],
  ['Gates: record results on a release', 'gates'], ['Go/no-go decision', 'readiness'], ['Import a schedule: file and columns', 'import'], ['Import a schedule: review and rejected rows', 'import-review'],
  ['Maintenance window, blackout, freeze', 'windows'], ['Milestone: add one', 'milestone-add'], ['Milestones: read them', 'milestones'], ['New release', 'new-release'],
  ['Outcome of a release', 'outcome'], ['Post-release review', 'review'], ['Products and teams: add', 'teams'], ['Products and teams: rename, move, remove', 'teams-rename'],
  ['Readiness review', 'readiness'], ['Screen: what is where', 'open'], ['ServiceNow results', 'uat-system'], ['Spare time', 'spare'], ['Systems releases touch', 'systems'],
  ['Team filter', 'regular'], ['Timeline by team', 'timeline'], ['UAT: on one release', 'uat-release'], ['UAT: the round page', 'uat'], ['UAT results: type one in', 'uat-typed'],
  ['UAT results: Excel form for testers', 'uat-form'], ['UAT results: from another system', 'uat-system'], ['Undo', 'delete-undo'], ['Undo an import', 'undo'],
  ['User guide inside the app', 'guide'], ['Working hours for spare time', 'working-time'],
].map(([term, id]) => {
  const step = done.find((d) => d.id === id);
  if (!step) throw new Error(`Index entry "${term}" points at a step that does not exist: ${id}`);
  return { term, step };
}).sort((a, b) => a.term.localeCompare(b.term));
const anchor = (s) => `${s.n}-${s.title.toLowerCase().replace(/[^a-z0-9 ]/g, '').replace(/ /g, '-')}`;

// ---------- write the guide ----------
const md = [];
md.push('# Walkthrough: using Release Control Tower from top to bottom');
md.push('');
md.push('This is a guided tour of the whole tool, in the order a release manager would use it. Every step tells you what to click, shows what you should see, and explains why it matters in the job.');
md.push('');
md.push('- **Time:** about an hour and a quarter if you follow along in the app.');
md.push('- **You need:** the app open on its demo data. The pictures were taken on the demo with the date fixed at 7 October 2026, so your dates will differ but the screens will match.');
md.push(`- **Prefer to watch?** [walkthrough/walkthrough.mp4](walkthrough/walkthrough.mp4) is the same tour as a ${VIDEO ? 'captioned screen recording' : 'video'} with no sound.`);
md.push('- **Reference:** the [User guide](USER-GUIDE.md) has every detail and a full list of what the tool cannot do.');
md.push('');
md.push('Each step ends with **In an interview**: one sentence that says what you do as a release manager, in your own voice, with the tool as your evidence.');
md.push('');
md.push('There are three ways in: the **Index** (find a task), the **Contents** (every step in order), and the **Video index** (where each step is in the recording).');
md.push('');
md.push('## Index');
md.push('');
md.push('| Looking for | Step |');
md.push('| --- | --- |');
for (const { term, step } of INDEX) md.push(`| ${term} | [${step.n}. ${step.title}](#${anchor(step)}) |`);
md.push('');
md.push('## Video index');
md.push('');
md.push(`The video is ${clock(LENGTH)} long. Each step starts at the time shown. The file also carries these as chapters, so a player with a chapter list (VLC: Playback, Chapter) can jump straight to one.`);
md.push('');
md.push('| Time | Step |');
md.push('| --- | --- |');
for (const s of done) md.push(`| ${clock(s.at)} | [${s.n}. ${s.title}](#${anchor(s)}) |`);
md.push('');
md.push('## Contents');
md.push('');
for (const part of tour) {
  md.push(`- **${part.part}**`);
  for (const s of done.filter((d) => d.part === part.part)) md.push(`  - [${s.n}. ${s.title}](#${s.n}-${s.title.toLowerCase().replace(/[^a-z0-9 ]/g, '').replace(/ /g, '-')})`);
}
md.push('');
for (const part of tour) {
  md.push(`## ${part.part}`);
  md.push('');
  md.push(part.intro);
  md.push('');
  for (const s of done.filter((d) => d.part === part.part)) {
    md.push(`### ${s.n}. ${s.title}`);
    md.push('');
    md.push('**Do this**');
    md.push('');
    s.doThis.forEach((line, i) => md.push(`${i + 1}. ${line}`));
    md.push('');
    md.push(`![${s.title}](walkthrough/${s.file})`);
    md.push('');
    md.push('**What you are looking at**');
    md.push('');
    for (const line of s.see) md.push(`- ${line}`);
    md.push('');
    md.push(`**Why a release manager cares.** ${s.why}`);
    md.push('');
    md.push(`> **In an interview:** “${s.say}”`);
    md.push('');
  }
}
md.push('## Where to go next');
md.push('');
md.push('- Do the tour once more without the guide, on the demo.');
md.push('- Then go live: clear the demo and build a small schedule of your own (three teams, a maintenance window, one milestone).');
md.push('- Read the limitations in the [User guide](USER-GUIDE.md#limitations). Knowing what a tool cannot do is part of knowing it.');
md.push('- To rebuild this walkthrough after the tool changes: `node scripts/walkthrough.mjs`.');
md.push('');
writeFileSync('docs/WALKTHROUGH.md', md.join('\n'));

// The same guide as one page that opens straight from the folder, with the video on top.
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const rich = (s) => esc(s).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
const html = [];
html.push('<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">');
html.push('<title>Walkthrough: Release Control Tower</title>');
html.push('<style>.times{columns:2;column-gap:2rem;padding-left:1.5rem;font-size:.95rem}.times li{break-inside:avoid;margin:.15rem 0}.times a[data-t]{font-variant-numeric:tabular-nums;font-weight:600}.times .more{font-size:.85rem;margin-left:.25rem}table.index{border-collapse:collapse;width:100%;font-size:.95rem}table.index th,table.index td{text-align:left;padding:.3rem .6rem;border-bottom:1px solid #D5DCE6}@media(max-width:40rem){.times{columns:1}}</style>');
html.push('<style>body{font:17px/1.55 system-ui,sans-serif;color:#18222F;background:#F6F8FB;margin:0}main{max-width:60rem;margin:0 auto;padding:1.5rem 1rem 4rem}h1{font-size:2rem;line-height:1.2}h2{margin-top:3rem;border-bottom:2px solid #18222F;padding-bottom:.3rem}h3{margin-top:2.5rem}img,video{max-width:100%;border:1px solid #D3DAE3;border-radius:6px;background:#fff}blockquote{margin:1rem 0;padding:.75rem 1rem;background:#FBF1DF;border-left:4px solid #B9770E;border-radius:4px}nav{background:#fff;border:1px solid #D3DAE3;border-radius:6px;padding:1rem}nav ol{margin:.25rem 0 .75rem}a{color:#1D5BB8}.why{background:#fff;border:1px solid #D3DAE3;border-radius:6px;padding:.75rem 1rem}</style></head><body><main>');
html.push('<h1>Walkthrough: using Release Control Tower from top to bottom</h1>');
html.push('<p>A guided tour of the whole tool, in the order a release manager would use it. Every step tells you what to click, shows what you should see, and explains why it matters in the job. The pictures were taken on the demo data with the date fixed at 7 October 2026, so your dates will differ but the screens will match.</p>');
if (VIDEO) {
  html.push('<h2 id="video">Watch it</h2><p>The same tour as a captioned screen recording, with no sound. Select a time below to jump to that step.</p><video id="tour" controls preload="metadata" src="walkthrough.mp4"></video>');
  html.push(`<details open><summary><strong>Video index</strong> (${clock(LENGTH)} in all)</summary><ol class="times">${done.map((s) => `<li><a href="#video" data-t="${s.at}">${clock(s.at)}</a> ${esc(s.title)} <a class="more" href="#step-${s.n}">read</a></li>`).join('')}</ol></details>`);
  html.push('<script>document.querySelectorAll("a[data-t]").forEach(function(a){a.addEventListener("click",function(){var v=document.getElementById("tour");v.currentTime=Number(a.dataset.t);v.play();});});</script>');
}
html.push(`<h2>Index</h2><p>Looking for something? Find the task and select its step.</p><table class="index"><thead><tr><th>Looking for</th><th>Step</th></tr></thead><tbody>${INDEX.map(({ term, step }) => `<tr><td>${esc(term)}</td><td><a href="#step-${step.n}">${step.n}. ${esc(step.title)}</a></td></tr>`).join('')}</tbody></table>`);
html.push('<h2>Contents</h2><nav>');
for (const part of tour) {
  html.push(`<strong>${esc(part.part)}</strong><ol start="${done.find((d) => d.part === part.part).n}">`);
  for (const s of done.filter((d) => d.part === part.part)) html.push(`<li><a href="#step-${s.n}">${esc(s.title)}</a></li>`);
  html.push('</ol>');
}
html.push('</nav>');
for (const part of tour) {
  html.push(`<h2>${esc(part.part)}</h2><p>${esc(part.intro)}</p>`);
  for (const s of done.filter((d) => d.part === part.part)) {
    html.push(`<h3 id="step-${s.n}">${s.n}. ${esc(s.title)}</h3><p><strong>Do this</strong></p><ol>${s.doThis.map((l) => `<li>${rich(l)}</li>`).join('')}</ol>`);
    html.push(`<img src="${s.file}" alt="${esc(s.title)}" loading="lazy">`);
    html.push(`<p><strong>What you are looking at</strong></p><ul>${s.see.map((l) => `<li>${rich(l)}</li>`).join('')}</ul>`);
    html.push(`<p class="why"><strong>Why a release manager cares.</strong> ${esc(s.why)}</p>`);
    html.push(`<blockquote><strong>In an interview:</strong> “${esc(s.say)}”</blockquote>`);
  }
}
html.push('</main></body></html>');
writeFileSync(join(OUT, 'index.html'), html.join('\n'));
console.log(`\n${done.length} steps. Wrote docs/WALKTHROUGH.md, ${OUT}/index.html${VIDEO ? ` and ${OUT}/walkthrough.mp4` : ''}.`);
