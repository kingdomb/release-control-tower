# Walkthrough: using Release Control Tower from top to bottom

This is a guided tour of the whole tool, in the order a release manager would use it. Every step tells you what to click, shows what you should see, and explains why it matters in the job.

- **Time:** about 40 minutes if you follow along in the app.
- **You need:** the app open on its demo data. The pictures were taken on the demo with the date fixed at 7 October 2026, so your dates will differ but the screens will match.
- **Prefer to watch?** [walkthrough/walkthrough.mp4](walkthrough/walkthrough.mp4) is the same tour as a captioned screen recording with no sound.
- **Reference:** the [User guide](USER-GUIDE.md) has every detail and a full list of what the tool cannot do.

Each step ends with **In an interview**: one sentence that says what you do as a release manager, in your own voice, with the tool as your evidence.

## Contents

- **Part 1. The calendar**
  - [1. Open the app and read the screen](#1-open-the-app-and-read-the-screen)
  - [2. See it by team](#2-see-it-by-team)
  - [3. See who has each environment](#3-see-who-has-each-environment)
  - [4. Narrow it to one team](#4-narrow-it-to-one-team)
- **Part 2. Finding and fixing problems**
  - [5. Read a conflict](#5-read-a-conflict)
  - [6. Try a fix before you keep it](#6-try-a-fix-before-you-keep-it)
- **Part 3. One release, in detail**
  - [7. Add a release](#7-add-a-release)
  - [8. Fill in the change request](#8-fill-in-the-change-request)
  - [9. Record user acceptance testing](#9-record-user-acceptance-testing)
  - [10. Choose how it is deployed, and pass the gates](#10-choose-how-it-is-deployed-and-pass-the-gates)
  - [11. Say what it waits for, and what it touches](#11-say-what-it-waits-for-and-what-it-touches)
- **Part 4. Milestones and the critical path**
  - [12. Open the milestones](#12-open-the-milestones)
  - [13. Show the path on the calendar](#13-show-the-path-on-the-calendar)
  - [14. See how much spare time is really usable](#14-see-how-much-spare-time-is-really-usable)
- **Part 5. Setting up the rules**
  - [15. Add a repeating maintenance window](#15-add-a-repeating-maintenance-window)
  - [16. Count spare time in working hours](#16-count-spare-time-in-working-hours)
- **Part 6. Before the release: UAT, readiness and the CAB**
  - [17. Run a UAT round](#17-run-a-uat-round)
  - [18. Hold the readiness review](#18-hold-the-readiness-review)
  - [19. Print the CAB agenda](#19-print-the-cab-agenda)
- **Part 7. After the release: measuring it**
  - [20. Record how a release went](#20-record-how-a-release-went)
  - [21. Hold the post-release review](#21-hold-the-postrelease-review)
  - [22. Read the DORA metrics](#22-read-the-dora-metrics)
  - [23. Compare teams, and export the report](#23-compare-teams-and-export-the-report)
- **Part 8. Using it for real**
  - [24. Go live and choose where your data lives](#24-go-live-and-choose-where-your-data-lives)

## Part 1. The calendar

Everything starts from one shared calendar. This part shows what is on the screen and the four ways of looking at it.

### 1. Open the app and read the screen

**Do this**

1. Open the app. The first time, it loads a demo for a made-up online shop.
2. Read the yellow banner: it tells you this is invented data.
3. Look at the month, then at the right-hand column.

![Open the app and read the screen](walkthrough/01-open.png)

**What you are looking at**

- **Header:** the main actions (Import, CAB agenda, Milestones, DORA metrics, UAT, Readiness, Set up, User guide).
- **Toolbar:** New release, the four views, the team filter, the milestone path.
- **Calendar:** every team’s releases. Each strip is one release.
- **Right-hand column:** every problem the app found. Ten in the demo, planted on purpose.

**Why a release manager cares.** A release manager’s first job is visibility: one place where every team’s changes can be seen together. Without it, teams collide without knowing.

> **In an interview:** “I give every team one integrated release calendar, so collisions are seen before they happen rather than during the deployment.”

### 2. See it by team

**Do this**

1. Select **Timeline by team**.
2. Each row is a team. Time runs left to right across two weeks.
3. Shaded bands are windows: times with a special rule.

![See it by team](walkthrough/02-timeline.png)

**What you are looking at**

- A **green bar** on a strip is a Standard change, a **hollow blue bar** is Normal, **red stripes** are Emergency.
- A **red border with a number** means that release has that many problems.
- The pale green band on Saturdays is the production maintenance window.

**Why a release manager cares.** The three bars are the three ITIL change types. Standard changes are low-risk and pre-approved. Normal changes need assessment and approval. Emergency changes are urgent fixes documented straight after.

> **In an interview:** “I classify every change as Standard, Normal or Emergency, so low-risk work flows fast and only the changes that need scrutiny wait for it.”

### 3. See who has each environment

**Do this**

1. Select **Environments**.
2. There is one row each for Dev, Staging/UAT and Production.
3. Grey dashed boxes are bookings that are not releases, such as a test cycle.
4. If a team tests in a temporary environment of its own, open the release and tick **It uses its own temporary (ephemeral) environment**. To say it for everyone, use **Set up → Environments**.

![See who has each environment](walkthrough/03-environments.png)

**What you are looking at**

- Every release in the environment it goes to.
- A booking called “Regression test cycle” by the QA Guild on Staging.
- Where a release sits on top of a booking, the release turns red.
- A release with an ephemeral environment is left out of that check: it has a copy to itself, so it cannot clash.

**Why a release manager cares.** Fifteen teams share a handful of test environments. If two teams deploy to staging at once, neither can trust its test results. There are two cures: book the shared environment, or give each change a short-lived environment of its own. The calendar handles the first and records the second.

> **In an interview:** “I treat shared environments as a bookable resource, so a regression cycle is never invalidated by someone deploying on top of it, and I push for ephemeral environments where teams keep queuing.”

### 4. Narrow it to one team

**Do this**

1. Select **Month**, then **Regular calendar**.
2. Choose **Checkout** in the Team list.
3. Select **Regular calendar** again to go back to everything.

![Narrow it to one team](walkthrough/04-regular.png)

**What you are looking at**

- Only Checkout’s releases, and only the problems that involve them.
- The conflict count drops to the team’s own.

**Why a release manager cares.** A team wants its own calendar. Giving them the same data, filtered, means the team view and the organisation view can never disagree.

> **In an interview:** “Each team gets its own view of the same calendar, so there is one source of truth and no reconciling spreadsheets.”

## Part 2. Finding and fixing problems

The app checks eight things. It never blocks you: it flags the problem and suggests a way out.

### 5. Read a conflict

**Do this**

1. Look at the top entry in the right-hand column.
2. Read its label (which check), its severity, and the sentence explaining it.
3. Select **Show on calendar** to jump to the releases involved.

![Read a conflict](walkthrough/05-conflicts.png)

**What you are looking at**

- **Guardrail violation, Critical:** a release falls inside a freeze.
- Under **Suggested**, up to three **Move to…** buttons: slots that clear every time-based check.
- The eight checks are: time overlap, environment double-booking, guardrail, dependency order, incomplete change request, UAT not signed off, release gate not passed, post-release review due.

**Why a release manager cares.** Blackouts and freezes exist to protect the business at risky moments, such as a financial close or an app-store review. A release inside one is the most serious thing the calendar can show.

> **In an interview:** “Guardrails like freezes and blackouts are on the calendar itself, so a risky date is flagged the moment someone picks it.”

### 6. Try a fix before you keep it

**Do this**

1. Find the **Time overlap** conflict for Checkout Web.
2. Select its first **Move to…** suggestion.
3. Read the **What-if** box that appears above the calendar.
4. Select **Keep change** to save, or **Discard** to throw it away.

![Try a fix before you keep it](walkthrough/06-whatif.png)

**What you are looking at**

- **New conflicts** the move would cause, and conflicts it would **resolve**.
- **Ripple effect:** other releases affected further down the line.
- Nothing is saved until you choose **Keep change**. **Undo** reverses it afterwards.

**Why a release manager cares.** Moving one release can break three others. Seeing the effect first is the difference between fixing a problem and moving it.

> **In an interview:** “Before I move any release I look at the ripple effect, so I never fix one team’s problem by creating another’s.”

## Part 3. One release, in detail

Select any strip to open its details. This is where a release is planned and, later, where you record how it went.

### 7. Add a release

**Do this**

1. Select **New release** in the toolbar.
2. Type a title. Choose a team and product, or choose **New team…** and type names.
3. Choose the environment, the change class, and when it begins and finishes.
4. Select **Add release**.

![Add a release](walkthrough/07-new-release.png)

**What you are looking at**

- A short form. Teams, products and environments that do not exist yet are created for you.
- The release appears on the calendar and its details open.

**Why a release manager cares.** A change calendar is only as good as how easy it is to get a change onto it. If adding one takes a minute, teams will do it.

> **In an interview:** “I keep the process lightweight: one short form puts a change on the calendar, so teams adopt it instead of working around it.”

### 8. Fill in the change request

**Do this**

1. In the release details, scroll to **Change request**.
2. Fill in the five fields.
3. A Normal or Emergency change is flagged until it has a **rollback plan** and a **test plan**.

![Fill in the change request](walkthrough/08-rfc.png)

**What you are looking at**

- Description, Impact and risk, Implementation plan, Rollback plan, Test plan.
- A yellow note and “(required)” while a plan is missing.
- At the top, the list of this release’s current problems.

**Why a release manager cares.** These five fields are the minimum a Change Advisory Board needs to approve a change. The rollback plan matters most: it is what you do when the change fails.

> **In an interview:** “My request-for-change template has five fields: description, impact and risk, implementation plan, rollback plan and test plan. No rollback plan, no approval.”

### 9. Record user acceptance testing

**Do this**

1. Scroll to **User acceptance testing (UAT)**.
2. Select **Add a journey** and type what the user does, such as “Earn points on an order”.
3. Fill in the tester and the result. Add more journeys the same way.
4. When the results are in, fill in **Signed off by**.

![Record user acceptance testing](walkthrough/09-uat-release.png)

**What you are looking at**

- A status box: Nothing recorded, Still to run, Failed, Passed not signed off, or Signed off.
- One block per journey: tester, result, date, reference, notes.
- A tick box for a release that does not need UAT.

**Why a release manager cares.** UAT must test what real users do, not what developers unit-tested. A Normal change to Production without signed-off UAT carries a warning. It is a warning, not a block.

> **In an interview:** “I work with product owners so UAT scripts follow real user journeys, and I make sign-off a visible gate with clear go/no-go criteria.”

### 10. Choose how it is deployed, and pass the gates

**Do this**

1. Under **Schedule**, choose **How it is deployed**. Read the line under it: it says what the choice means.
2. If the change has one, tick **It is behind a feature flag**. It is optional.
3. Scroll to **Release gates**.
4. For each gate choose the result, and type where the evidence is.

![Choose how it is deployed, and pass the gates](walkthrough/10-gates.png)

**What you are looking at**

- Four strategies: all at once, rolling, blue/green, canary.
- A feature flag is a separate tick, because it goes with any strategy. The app notes it; it does not switch the flag.
- Three gates in the demo: Accessibility, Data privacy, Security scan. Gates are defined once under **Set up → Gates**.
- A gate that is not passed or waived shows as a warning. It never stops the release.

**Why a release manager cares.** Blue/green, canary and feature flags make a failure small and quick to undo, which is safer than relying on a rollback. Gates turn legal and security obligations into evidence you can point to, instead of something everyone assumes someone else checked.

> **In an interview:** “I reduce risk at the deployment level with feature flags, blue/green and canary releases, and I make accessibility, privacy and security scans required evidence before any go/no-go.”

### 11. Say what it waits for, and what it touches

**Do this**

1. Scroll to **Dependencies**.
2. Use **Add a release this one waits for** to choose a release that must finish first.
3. Under **Systems it touches**, tick the systems this release changes.
4. Select **Preview impact**, then **Save changes**.

![Say what it waits for, and what it touches](walkthrough/11-dependencies.png)

**What you are looking at**

- “Waits for” links, each with a Remove button.
- A tick list of systems, such as Orders Database.
- Saving is two steps on purpose: you always see the effect before it is stored.

**Why a release manager cares.** Dependencies are how one late release delays another. Shared systems are how two unrelated teams break each other: both changing the same database at once.

> **In an interview:** “I map dependencies between releases and the systems they share, because most deployment collisions come from two teams touching the same thing.”

## Part 4. Milestones and the critical path

A milestone is a promise with a date, such as a go-live. The app works out which releases it depends on and which of them have no room to slip.

### 12. Open the milestones

**Do this**

1. Select **Milestones** in the header.
2. Read the first one: its status, its due date, and the table of releases.
3. Numbered rows are the **critical path**.

![Open the milestones](walkthrough/12-milestones.png)

**What you are looking at**

- **Tight:** it finishes on time with less than a day to spare.
- Three production releases numbered 1, 2, 3 with 2 hours of spare time each.
- Earlier staging releases with 12 days of spare time: they have room.

**Why a release manager cares.** The critical path is the chain where any delay moves the finish date. It tells you where to spend your attention, and where you can relax.

> **In an interview:** “For every go-live I know the critical path: the few releases with no slack, which are the only ones that can make us late.”

### 13. Show the path on the calendar

**Do this**

1. In the milestone’s box, select **Show on calendar**.
2. Select **Timeline by team**.
3. Releases on the path have a heavy border. Critical ones carry their number.

![Show the path on the calendar](walkthrough/13-path.png)

**What you are looking at**

- A dark flag with a diamond at the milestone’s due date.
- A dashed line down the timeline at that moment.
- Strips numbered 1, 2, 3 stacked against the deadline.

**Why a release manager cares.** A list of dates does not show risk. Seeing three back-to-back production releases pressed against a deadline does.

> **In an interview:** “I show leadership the path to a go-live on the calendar, so the risk is obvious without reading a status report.”

### 14. See how much spare time is really usable

**Do this**

1. In the toolbar, set **Show path to milestone** to “Mobile app marketing launch”.
2. Select the strip “Android App 7.3 → Production”.
3. Scroll to **Milestones and spare time**.

![See how much spare time is really usable](walkthrough/14-spare.png)

**What you are looking at**

- **Spare time: 5d 1h.** How much later it could finish before the milestone is missed.
- **Usable: 2d 7h.** A freeze for the mobile team takes the rest away.
- The yellow note names the rule that is in the way.

**Why a release manager cares.** Spare time on paper is not the same as spare time you can use. A freeze, a blackout or a booked environment can swallow most of it.

> **In an interview:** “I separate theoretical slack from usable slack, because a freeze window can turn five days of float into two.”

## Part 5. Setting up the rules

Set up holds everything around the releases: who owns what, how each environment is used, the windows, the bookings, the systems, the gates, and how spare time is counted.

### 15. Add a repeating maintenance window

**Do this**

1. Select **Set up**, then **Windows**.
2. Choose the kind, type a name, and set from and until.
3. Tick **Repeat every week** and say for how many weeks.
4. Select **Add … windows**.

![Add a repeating maintenance window](walkthrough/15-windows.png)

**What you are looking at**

- **Maintenance window:** the only time a Normal change to Production is allowed.
- **Blackout** and **Freeze:** times when no release may run.
- Each window in the list has **Change** and **Remove**. A series can be changed or removed together.

**Why a release manager cares.** Maintenance windows tell teams when they may change production. Blackouts tell them when they must not. Putting both on the calendar removes the need to ask.

> **In an interview:** “I publish maintenance windows and blackout periods on the change calendar, so teams self-serve instead of asking permission for every date.”

### 16. Count spare time in working hours

**Do this**

1. Still in **Set up**, select **Working time**.
2. Tick **Count spare time in working hours only**.
3. Choose the working days and hours, then **Save working time**.

![Count spare time in working hours](walkthrough/16-working-time.png)

**What you are looking at**

- Days of the week and a begin and finish time.
- After saving, every spare-time figure reads like “2 working days 3h”.

**Why a release manager cares.** A release that finishes Friday evening with a milestone on Monday morning has 65 hours on the clock but about one hour that anyone is at work.

> **In an interview:** “I measure slack in working hours, not clock hours, because a weekend is not time a team can use.”

## Part 6. Before the release: UAT, readiness and the CAB

Three things happen before a change goes to production: users test it, the people responsible decide whether it is ready, and the Change Advisory Board reviews it.

### 17. Run a UAT round

**Do this**

1. Select **UAT** in the header.
2. Choose a round at the top: every release, one week, or one milestone.
3. Change a result straight from the list when one arrives by email.
4. Look at **Results still owed** at the bottom to see who to chase.

![Run a UAT round](walkthrough/17-uat.png)

**What you are looking at**

- Four totals: releases signed off, journeys passed, failed, still to run.
- Each release with its journeys and a status box.
- **Download form for testers** makes an Excel form. **Import results** reads it back. **Export summary to Excel** is for the official record.

**Why a release manager cares.** Collecting UAT results is chasing. One page that batches the releases going out together and lists who still owes a result turns that into a checklist.

> **In an interview:** “I batch UAT by release train and track every user journey to sign-off, so the go/no-go decision is based on evidence, not on who replied to an email.”

### 18. Hold the readiness review

**Do this**

1. Select **Readiness** in the header.
2. Choose what you are reviewing: every release, one week, or one milestone.
3. Read each release: six lines, each Ready, Check or Not ready.
4. Tick what is true under **Asked in the room**, choose Go, No-go or Delay, and select **Record decision**.

![Hold the readiness review](walkthrough/18-readiness.png)

**What you are looking at**

- Three totals: Ready, Check, Not ready.
- For each release: schedule, change request, UAT, gates, deployment, milestone.
- **What stands in the way:** every “Not ready” line in the batch.
- **Decisions on record:** each decision with its date, who took it and why.

**Why a release manager cares.** A go-live decision should be taken with every fact on one page, by named people, and written down. If the standards are not met, the right decision is to delay, and the record shows it was a decision and not an accident.

> **In an interview:** “A week before go-live I convene a readiness review: one page showing every release against schedule, paperwork, UAT, gates and the critical path. We record go, no-go or delay, and we delay if the standards are not met.”

### 19. Print the CAB agenda

**Do this**

1. Select **CAB agenda** in the header.
2. Use the arrows to choose the week.
3. Select **Print agenda**.

![Print the CAB agenda](walkthrough/19-cab.png)

**What you are looking at**

- The four roles that must attend: Change Manager, Operations, Development, Business / Product.
- Normal changes to approve, Emergency changes to review, Standard changes for information.
- For each change: risk, how it is deployed, whether its request is complete, its UAT and gates, and any milestone it is critical to.
- Milestones, conflicts to resolve, and open risks.

**Why a release manager cares.** A Change Advisory Board does not need to be a heavy committee. Four roles and a one-page agenda built from the calendar is enough to make good decisions quickly.

> **In an interview:** “I start with a minimum viable CAB: a change manager plus operations, development and product, working from an agenda generated straight from the calendar.”

## Part 7. After the release: measuring it

Once a release has run, you record how it went and hold a review. Those records become the four DORA metrics.

### 20. Record how a release went

**Do this**

1. Open a Production release that has run.
2. Set **Status** to **Completed**.
3. Under **How it went**, fill in when work began.
4. If it caused a failure, tick the box and fill in when service was restored.
5. Preview and save.

![Record how a release went](walkthrough/20-outcome.png)

**What you are looking at**

- **Work began** gives the lead time.
- **It caused a failure in production** gives the failure rate.
- **Service restored** gives the time to recovery.

**Why a release manager cares.** You cannot improve what you do not measure. Three facts per release, recorded honestly, are enough to produce all four metrics.

> **In an interview:** “After every production release I record three facts: when work started, whether it failed, and when service was restored. That is all DORA needs.”

### 21. Hold the post-release review

**Do this**

1. Still in the release details, scroll to **Post-release review**. It appears once the release is Completed.
2. Fill in when the review was held.
3. Write what was learned, and what will change, including any improvement to the rollback plan.
4. Preview and save.

![Hold the post-release review](walkthrough/21-review.png)

**What you are looking at**

- When the review is due: 48 hours after the release finished.
- A note saying it is not held yet, or overdue.
- Until it is recorded, the release shows **Post-release review due** in the conflict column.

**Why a release manager cares.** The review is where a failure becomes an improvement. Holding it within two days, without blame, and writing down what will change is what stops the same incident happening twice.

> **In an interview:** “Within 48 hours of every production release I run a blameless post-mortem, record the lessons, and update the rollback plan for the next cycle.”

### 22. Read the DORA metrics

**Do this**

1. Select **DORA metrics** in the header.
2. Read the four tiles: the current figure, the baseline, and better or worse.
3. Use the buttons above the bar graph to switch metric.
4. Grey bars are the baseline weeks, blue bars are the weeks since.

![Read the DORA metrics](walkthrough/22-dora.png)

**What you are looking at**

- **Deployment Frequency:** how often changes reach production. Higher is better.
- **Lead Time for Changes:** how long a change waits to reach production. Lower is better.
- **Mean Time to Recovery:** how long service takes to come back. Lower is better.
- **Change Failure Rate:** how many deployments cause a failure. Lower is better.

**Why a release manager cares.** Two of the four measure speed and two measure stability. Watching them together stops you buying speed with outages, or stability with stagnation.

> **In an interview:** “I measure the release process with the four DORA metrics, against a baseline, so I can show leadership both velocity and stability improving.”

### 23. Compare teams, and export the report

**Do this**

1. Scroll to **Compare** and choose **By team** or **By product**.
2. Select a team’s name to see its own tiles and charts.
3. Select **Save as PDF** for a report, or **Export to Excel** for a formatted workbook.

![Compare teams, and export the report](walkthrough/23-dora-teams.png)

**What you are looking at**

- One row per team with the four metrics and an arrow against that team’s own history.
- The PDF has all four charts. The workbook has five sheets with colour-coded verdicts.

**Why a release manager cares.** An average hides the team that is struggling. Comparing teams shows where to help, and a report you can hand over makes the improvement visible to people who never open the tool.

> **In an interview:** “I break the metrics down by team to find where coaching is needed, and I report them to leadership monthly in a format they can read in two minutes.”

## Part 8. Using it for real

The demo is for learning. For your own work, you clear it and keep your data somewhere safe.

### 24. Go live and choose where your data lives

**Do this**

1. Select **Set up**, then **Your data**.
2. To start your own schedule, select **Go live: clear demo data**.
3. To keep your data in a folder on your computer, select **Keep my data in a folder…**.
4. Select **Download all data** now and then for a backup.

![Go live and choose where your data lives](walkthrough/24-data.png)

**What you are looking at**

- Where your data is kept right now.
- A folder keeps a dated backup every day and notices if a file is changed outside the app.
- The line under the app’s title always says where your data is.

**Why a release manager cares.** A calendar people rely on has to be trustworthy. That means it survives a browser clean-out, it is backed up, and tampering is noticed.

> **In an interview:** “I treat the release calendar as a system of record: backed up daily, with an audit trail, so its history can be trusted in a post-incident review.”

## Where to go next

- Do the tour once more without the guide, on the demo.
- Then go live: clear the demo and build a small schedule of your own (three teams, a maintenance window, one milestone).
- Read the limitations in the [User guide](USER-GUIDE.md#limitations). Knowing what a tool cannot do is part of knowing it.
- To rebuild this walkthrough after the tool changes: `node scripts/walkthrough.mjs`.
