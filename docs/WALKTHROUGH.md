# Walkthrough: using Release Control Tower from top to bottom

This is a guided tour of the whole tool, in the order a release manager would use it. Every step tells you what to click, shows what you should see, and explains why it matters in the job.

- **Time:** about 50 minutes if you follow along in the app.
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
  - [5. Start the day with what needs attention](#5-start-the-day-with-what-needs-attention)
  - [6. Read a conflict](#6-read-a-conflict)
  - [7. Try a fix before you keep it](#7-try-a-fix-before-you-keep-it)
- **Part 3. One release, in detail**
  - [8. Add a release](#8-add-a-release)
  - [9. Fill in the change request](#9-fill-in-the-change-request)
  - [10. Record user acceptance testing](#10-record-user-acceptance-testing)
  - [11. Choose how it is deployed, and note a feature flag](#11-choose-how-it-is-deployed-and-note-a-feature-flag)
  - [12. Pass the release gates](#12-pass-the-release-gates)
  - [13. Say what it waits for, and what it touches](#13-say-what-it-waits-for-and-what-it-touches)
- **Part 4. Milestones and the critical path**
  - [14. Open the milestones](#14-open-the-milestones)
  - [15. Show the path on the calendar](#15-show-the-path-on-the-calendar)
  - [16. See how much spare time is really usable](#16-see-how-much-spare-time-is-really-usable)
- **Part 5. Setting up the rules**
  - [17. Set up teams and products](#17-set-up-teams-and-products)
  - [18. Say which environments are shared and which are ephemeral](#18-say-which-environments-are-shared-and-which-are-ephemeral)
  - [19. Add a repeating maintenance window](#19-add-a-repeating-maintenance-window)
  - [20. Book a shared environment](#20-book-a-shared-environment)
  - [21. List the systems releases touch](#21-list-the-systems-releases-touch)
  - [22. Decide the release gates](#22-decide-the-release-gates)
  - [23. Count spare time in working hours](#23-count-spare-time-in-working-hours)
- **Part 6. Before the release: UAT, readiness and the CAB**
  - [24. Run a UAT round](#24-run-a-uat-round)
  - [25. Hold the readiness review](#25-hold-the-readiness-review)
  - [26. Print the CAB agenda](#26-print-the-cab-agenda)
- **Part 7. After the release: measuring it**
  - [27. Record how a release went](#27-record-how-a-release-went)
  - [28. Hold the post-release review](#28-hold-the-postrelease-review)
  - [29. Read the DORA metrics](#29-read-the-dora-metrics)
  - [30. Compare teams, and export the report](#30-compare-teams-and-export-the-report)
- **Part 8. Using it for real**
  - [31. Bring in a schedule you already have](#31-bring-in-a-schedule-you-already-have)
  - [32. Send the calendar to Outlook or Google Calendar](#32-send-the-calendar-to-outlook-or-google-calendar)
  - [33. Find the user guide](#33-find-the-user-guide)
  - [34. Go live and choose where your data lives](#34-go-live-and-choose-where-your-data-lives)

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

### 5. Start the day with what needs attention

**Do this**

1. Look at the **Needs attention** line above the calendar.
2. Read the count: how many are overdue, and how many fall in the next 7 days.
3. Select **Show** to list them.
4. Select **Open release** or **Open milestones** on a line to go straight to it.

![Start the day with what needs attention](walkthrough/05-attention.png)

**What you are looking at**

- **Overdue:** a release whose time has passed without being marked Completed or Cancelled, or a post-release review more than 48 hours late.
- **Not ready** or **Check:** a release in the next 7 days with a readiness line that is not green, or with conflicts.
- **Late** or **Tight:** a milestone at risk.
- It adds no new rules. It picks out what the app already knows and is close in time.

**Why a release manager cares.** A calendar with sixty releases does not tell you where to start. A release manager needs a short list each morning: what has slipped, and what is about to go out without being ready.

> **In an interview:** “I start each day from an exceptions list, not the whole calendar: what is overdue, and what ships this week that is not ready.”

### 6. Read a conflict

**Do this**

1. Look at the top entry in the right-hand column.
2. Read its label (which check), its severity, and the sentence explaining it.
3. Select **Show on calendar** to jump to the releases involved.

![Read a conflict](walkthrough/06-conflicts.png)

**What you are looking at**

- **Guardrail violation, Critical:** a release falls inside a freeze.
- Under **Suggested**, up to three **Move to…** buttons: slots that clear every time-based check.
- The eight checks are: time overlap, environment double-booking, guardrail, dependency order, incomplete change request, UAT not signed off, release gate not passed, post-release review due.

**Why a release manager cares.** Blackouts and freezes exist to protect the business at risky moments, such as a financial close or an app-store review. A release inside one is the most serious thing the calendar can show.

> **In an interview:** “Guardrails like freezes and blackouts are on the calendar itself, so a risky date is flagged the moment someone picks it.”

### 7. Try a fix before you keep it

**Do this**

1. Find the **Time overlap** conflict for Checkout Web.
2. Select its first **Move to…** suggestion.
3. Read the **What-if** box that appears above the calendar.
4. Select **Keep change** to save, or **Discard** to throw it away.

![Try a fix before you keep it](walkthrough/07-whatif.png)

**What you are looking at**

- **New conflicts** the move would cause, and conflicts it would **resolve**.
- **Ripple effect:** other releases affected further down the line.
- Nothing is saved until you choose **Keep change**. **Undo** reverses it afterwards.

**Why a release manager cares.** Moving one release can break three others. Seeing the effect first is the difference between fixing a problem and moving it.

> **In an interview:** “Before I move any release I look at the ripple effect, so I never fix one team’s problem by creating another’s.”

## Part 3. One release, in detail

Select any strip to open its details. This is where a release is planned and, later, where you record how it went.

### 8. Add a release

**Do this**

1. Select **New release** in the toolbar.
2. Type a title. Choose a team and product, or choose **New team…** and type names.
3. Choose the environment, the change class, and when it begins and finishes.
4. Select **Add release**.

![Add a release](walkthrough/08-new-release.png)

**What you are looking at**

- A short form. Teams, products and environments that do not exist yet are created for you.
- The release appears on the calendar and its details open.

**Why a release manager cares.** A change calendar is only as good as how easy it is to get a change onto it. If adding one takes a minute, teams will do it.

> **In an interview:** “I keep the process lightweight: one short form puts a change on the calendar, so teams adopt it instead of working around it.”

### 9. Fill in the change request

**Do this**

1. In the release details, scroll to **Change request**.
2. Fill in the five fields.
3. A Normal or Emergency change is flagged until it has a **rollback plan** and a **test plan**.

![Fill in the change request](walkthrough/09-rfc.png)

**What you are looking at**

- Description, Impact and risk, Implementation plan, Rollback plan, Test plan.
- A yellow note and “(required)” while a plan is missing.
- At the top, the list of this release’s current problems.

**Why a release manager cares.** These five fields are the minimum a Change Advisory Board needs to approve a change. The rollback plan matters most: it is what you do when the change fails.

> **In an interview:** “My request-for-change template has five fields: description, impact and risk, implementation plan, rollback plan and test plan. No rollback plan, no approval.”

### 10. Record user acceptance testing

**Do this**

1. Scroll to **User acceptance testing (UAT)**.
2. Select **Add a journey** and type what the user does, such as “Earn points on an order”.
3. Fill in the tester and the result. Add more journeys the same way.
4. When the results are in, fill in **Signed off by**.

![Record user acceptance testing](walkthrough/10-uat-release.png)

**What you are looking at**

- A status box: Nothing recorded, Still to run, Failed, Passed not signed off, or Signed off.
- One block per journey: tester, result, date, reference, notes.
- A tick box for a release that does not need UAT.

**Why a release manager cares.** UAT must test what real users do, not what developers unit-tested. A Normal change to Production without signed-off UAT carries a warning. It is a warning, not a block.

> **In an interview:** “I work with product owners so UAT scripts follow real user journeys, and I make sign-off a visible gate with clear go/no-go criteria.”

### 11. Choose how it is deployed, and note a feature flag

**Do this**

1. Under **Schedule**, choose **How it is deployed**. Read the line under it: it says what the choice means.
2. If the change has one, tick **It is behind a feature flag**. You can type the flag’s name.
3. Leave the tick blank if there is no flag. Nothing is flagged for that.

![Choose how it is deployed, and note a feature flag](walkthrough/11-strategy.png)

**What you are looking at**

- Four strategies: all at once, rolling, blue/green, canary.
- A feature flag is a separate tick, because it goes with any strategy.
- The app notes that a flag is used. It does not switch the flag on or off.
- Both appear on the CAB agenda and the readiness review, for example “Blue/green, behind a feature flag (loyalty-points)”.

**Why a release manager cares.** Blue/green, canary and feature flags make a failure small and quick to undo, which is safer than relying on a rollback. A flag separates deploying the code from releasing the feature, so the risky moment can be chosen.

> **In an interview:** “I reduce risk at the deployment level with feature flags, blue/green and canary releases, so a bad change is switched off in seconds instead of rolled back.”

### 12. Pass the release gates

**Do this**

1. Scroll to **Release gates**.
2. For each gate choose the result, and type where the evidence is.

![Pass the release gates](walkthrough/12-gates.png)

**What you are looking at**

- Three gates in the demo: Accessibility, Data privacy, Security scan. Gates are defined once under **Set up → Gates**.
- A gate that is not passed or waived shows as a warning. It never stops the release.

**Why a release manager cares.** Gates turn legal and security obligations into evidence you can point to, instead of something everyone assumes someone else checked.

> **In an interview:** “I make accessibility, privacy and security scans required evidence before any go/no-go.”

### 13. Say what it waits for, and what it touches

**Do this**

1. Scroll to **Dependencies**.
2. Use **Add a release this one waits for** to choose a release that must finish first.
3. Under **Systems it touches**, tick the systems this release changes.
4. Select **Preview impact**, then **Save changes**.

![Say what it waits for, and what it touches](walkthrough/13-dependencies.png)

**What you are looking at**

- “Waits for” links, each with a Remove button.
- A tick list of systems, such as Orders Database.
- Saving is two steps on purpose: you always see the effect before it is stored.

**Why a release manager cares.** Dependencies are how one late release delays another. Shared systems are how two unrelated teams break each other: both changing the same database at once.

> **In an interview:** “I map dependencies between releases and the systems they share, because most deployment collisions come from two teams touching the same thing.”

## Part 4. Milestones and the critical path

A milestone is a promise with a date, such as a go-live. The app works out which releases it depends on and which of them have no room to slip.

### 14. Open the milestones

**Do this**

1. Select **Milestones** in the header.
2. Read the first one: its status, its due date, and the table of releases.
3. Numbered rows are the **critical path**.

![Open the milestones](walkthrough/14-milestones.png)

**What you are looking at**

- **Tight:** it finishes on time with less than a day to spare.
- Three production releases numbered 1, 2, 3 with 2 hours of spare time each.
- Earlier staging releases with 12 days of spare time: they have room.

**Why a release manager cares.** The critical path is the chain where any delay moves the finish date. It tells you where to spend your attention, and where you can relax.

> **In an interview:** “For every go-live I know the critical path: the few releases with no slack, which are the only ones that can make us late.”

### 15. Show the path on the calendar

**Do this**

1. In the milestone’s box, select **Show on calendar**.
2. Select **Timeline by team**.
3. Releases on the path have a heavy border. Critical ones carry their number.

![Show the path on the calendar](walkthrough/15-path.png)

**What you are looking at**

- A dark flag with a diamond at the milestone’s due date.
- A dashed line down the timeline at that moment.
- Strips numbered 1, 2, 3 stacked against the deadline.

**Why a release manager cares.** A list of dates does not show risk. Seeing three back-to-back production releases pressed against a deadline does.

> **In an interview:** “I show leadership the path to a go-live on the calendar, so the risk is obvious without reading a status report.”

### 16. See how much spare time is really usable

**Do this**

1. In the toolbar, set **Show path to milestone** to “Mobile app marketing launch”.
2. Select the strip “Android App 7.3 → Production”.
3. Scroll to **Milestones and spare time**.

![See how much spare time is really usable](walkthrough/16-spare.png)

**What you are looking at**

- **Spare time: 5d 1h.** How much later it could finish before the milestone is missed.
- **Usable: 2d 7h.** A freeze for the mobile team takes the rest away.
- The yellow note names the rule that is in the way.

**Why a release manager cares.** Spare time on paper is not the same as spare time you can use. A freeze, a blackout or a booked environment can swallow most of it.

> **In an interview:** “I separate theoretical slack from usable slack, because a freeze window can turn five days of float into two.”

## Part 5. Setting up the rules

Set up holds everything around the releases: who owns what, how each environment is used, the windows, the bookings, the systems, the gates, and how spare time is counted.

### 17. Set up teams and products

**Do this**

1. Select **Set up**. It opens on **Teams and products**.
2. Type a name under **New team** and select **Add team**.
3. Type a name under **New product**, choose who owns it, and select **Add product**.
4. Use **Rename** or **Remove** on any team or product in the list.

![Set up teams and products](walkthrough/17-teams.png)

**What you are looking at**

- Every team, with its products under it.
- Remove is switched off for a team that still has products, and a product that still has releases.
- Renaming changes the name everywhere at once.

**Why a release manager cares.** The calendar is only as good as its list of who owns what. Teams and products are how every view is grouped and filtered, and how DORA metrics are split.

> **In an interview:** “I keep one agreed list of teams and the products they own, because every report and every escalation depends on knowing who owns a change.”

### 18. Say which environments are shared and which are ephemeral

**Do this**

1. Still in **Set up**, select **Environments**.
2. Leave an environment unticked if every team shares it.
3. Tick **Ephemeral** if every change gets its own temporary copy of it.
4. If only some teams have temporary environments, tick it on those releases instead, in the release details.

![Say which environments are shared and which are ephemeral](walkthrough/18-env-setup.png)

**What you are looking at**

- Dev, Staging/UAT and Production, each with how many releases go there.
- **Shared:** the app flags two releases, or a release and a booking, that want it at once.
- **Ephemeral:** releases there are not checked for double-booking. Bookings still show on the Environments view.
- Production is always shared.

**Why a release manager cares.** Teams queuing for one staging environment is a classic bottleneck. Short-lived environments, one per change, remove the queue. The calendar should check for clashes only where an environment really is shared.

> **In an interview:** “Where teams keep colliding in a shared test environment I look at ephemeral environments, one per change, and I keep the calendar honest about which is which.”

### 19. Add a repeating maintenance window

**Do this**

1. Still in **Set up**, select **Windows**.
2. Choose the kind, type a name, and set from and until.
3. Tick **Repeat every week** and say for how many weeks.
4. Select **Add … windows**.

![Add a repeating maintenance window](walkthrough/19-windows.png)

**What you are looking at**

- **Maintenance window:** the only time a Normal change to Production is allowed.
- **Blackout** and **Freeze:** times when no release may run.
- Each window in the list has **Change** and **Remove**. A series can be changed or removed together.

**Why a release manager cares.** Maintenance windows tell teams when they may change production. Blackouts tell them when they must not. Putting both on the calendar removes the need to ask.

> **In an interview:** “I publish maintenance windows and blackout periods on the change calendar, so teams self-serve instead of asking permission for every date.”

### 20. Book a shared environment

**Do this**

1. Still in **Set up**, select **Bookings**.
2. Say what it is for and who booked it.
3. Choose the environment, and from and until.
4. Select **Add booking**. Use **Change** or **Remove** on any booking in the list.

![Book a shared environment](walkthrough/20-bookings.png)

**What you are looking at**

- Every booking, with its environment and times.
- Bookings are drawn as grey dashed boxes on the **Environments** view.
- A release that lands on a booking in a shared environment is flagged as double-booked.

**Why a release manager cares.** A test cycle needs the environment to stay still. Booking it makes that visible to every team before they schedule on top of it.

> **In an interview:** “I make test cycles first-class bookings on the calendar, so nobody deploys over a regression run by accident.”

### 21. List the systems releases touch

**Do this**

1. Still in **Set up**, select **Systems**.
2. Type a name under **New system**.
3. If it relies on another system, choose that under **Depends on**.
4. Select **Add system**.

![List the systems releases touch](walkthrough/21-systems.png)

**What you are looking at**

- Every system, and what each depends on.
- Two releases that touch the same system, or systems that depend on each other, at the same time are flagged as a **Time overlap**.

**Why a release manager cares.** Two teams can break each other without touching the same product, for example by both changing a shared database. Listing systems is how the calendar sees that.

> **In an interview:** “I map releases to the systems they touch, so collisions on shared components show up even across teams that never talk.”

### 22. Decide the release gates

**Do this**

1. Still in **Set up**, select **Gates**.
2. On a new schedule, select **Add these three** for Accessibility, Data privacy and Security scan.
3. Add your own with a name and a line saying what passing means.
4. Use **Change** or **Remove** on any gate.

![Decide the release gates](walkthrough/22-gates-setup.png)

**What you are looking at**

- The gates every Normal change to Production is asked for.
- With no gates set up, no release is asked for any.
- Removing a gate removes the results recorded against it.

**Why a release manager cares.** Gates only work if they are the same for everyone and written down. Deciding them once, in one place, stops each team inventing its own bar.

> **In an interview:** “I agree the release gates once with security, privacy and accessibility leads, then every production change is held to the same evidence.”

### 23. Count spare time in working hours

**Do this**

1. Still in **Set up**, select **Working time**.
2. Tick **Count spare time in working hours only**.
3. Choose the working days and hours, then **Save working time**.

![Count spare time in working hours](walkthrough/23-working-time.png)

**What you are looking at**

- Days of the week and a begin and finish time.
- After saving, every spare-time figure reads like “2 working days 3h”.

**Why a release manager cares.** A release that finishes Friday evening with a milestone on Monday morning has 65 hours on the clock but about one hour that anyone is at work.

> **In an interview:** “I measure slack in working hours, not clock hours, because a weekend is not time a team can use.”

## Part 6. Before the release: UAT, readiness and the CAB

Three things happen before a change goes to production: users test it, the people responsible decide whether it is ready, and the Change Advisory Board reviews it.

### 24. Run a UAT round

**Do this**

1. Select **UAT** in the header.
2. Choose a round at the top: every release, one week, or one milestone.
3. Change a result straight from the list when one arrives by email.
4. Look at **Results still owed** at the bottom to see who to chase.

![Run a UAT round](walkthrough/24-uat.png)

**What you are looking at**

- Four totals: releases signed off, journeys passed, failed, still to run.
- Each release with its journeys and a status box.
- **Download form for testers** makes an Excel form. **Import results** reads it back. **Export summary to Excel** is for the official record.

**Why a release manager cares.** Collecting UAT results is chasing. One page that batches the releases going out together and lists who still owes a result turns that into a checklist.

> **In an interview:** “I batch UAT by release train and track every user journey to sign-off, so the go/no-go decision is based on evidence, not on who replied to an email.”

### 25. Hold the readiness review

**Do this**

1. Select **Readiness** in the header.
2. Choose what you are reviewing: every release, one week, or one milestone.
3. Read each release: six lines, each Ready, Check or Not ready.
4. Tick what is true under **Asked in the room**, choose Go, No-go or Delay, and select **Record decision**.

![Hold the readiness review](walkthrough/25-readiness.png)

**What you are looking at**

- Three totals: Ready, Check, Not ready.
- For each release: schedule, change request, UAT, gates, deployment, milestone.
- **What stands in the way:** every “Not ready” line in the batch.
- **Decisions on record:** each decision with its date, who took it and why.

**Why a release manager cares.** A go-live decision should be taken with every fact on one page, by named people, and written down. If the standards are not met, the right decision is to delay, and the record shows it was a decision and not an accident.

> **In an interview:** “A week before go-live I convene a readiness review: one page showing every release against schedule, paperwork, UAT, gates and the critical path. We record go, no-go or delay, and we delay if the standards are not met.”

### 26. Print the CAB agenda

**Do this**

1. Select **CAB agenda** in the header.
2. Use the arrows to choose the week.
3. Select **Print agenda**.

![Print the CAB agenda](walkthrough/26-cab.png)

**What you are looking at**

- The four roles that must attend: Change Manager, Operations, Development, Business / Product.
- Normal changes to approve, Emergency changes to review, Standard changes for information.
- For each change: risk, how it is deployed, whether its request is complete, its UAT and gates, and any milestone it is critical to.
- Milestones, conflicts to resolve, and open risks.

**Why a release manager cares.** A Change Advisory Board does not need to be a heavy committee. Four roles and a one-page agenda built from the calendar is enough to make good decisions quickly.

> **In an interview:** “I start with a minimum viable CAB: a change manager plus operations, development and product, working from an agenda generated straight from the calendar.”

## Part 7. After the release: measuring it

Once a release has run, you record how it went and hold a review. Those records become the four DORA metrics.

### 27. Record how a release went

**Do this**

1. Open a Production release that has run.
2. Set **Status** to **Completed**.
3. Under **How it went**, fill in when work began.
4. If it caused a failure, tick the box and fill in when service was restored.
5. Preview and save.

![Record how a release went](walkthrough/27-outcome.png)

**What you are looking at**

- **Work began** gives the lead time.
- **It caused a failure in production** gives the failure rate.
- **Service restored** gives the time to recovery.

**Why a release manager cares.** You cannot improve what you do not measure. Three facts per release, recorded honestly, are enough to produce all four metrics.

> **In an interview:** “After every production release I record three facts: when work started, whether it failed, and when service was restored. That is all DORA needs.”

### 28. Hold the post-release review

**Do this**

1. Still in the release details, scroll to **Post-release review**. It appears once the release is Completed.
2. Fill in when the review was held.
3. Write what was learned, and what will change, including any improvement to the rollback plan.
4. Preview and save.

![Hold the post-release review](walkthrough/28-review.png)

**What you are looking at**

- When the review is due: 48 hours after the release finished.
- A note saying it is not held yet, or overdue.
- Until it is recorded, the release shows **Post-release review due** in the conflict column.

**Why a release manager cares.** The review is where a failure becomes an improvement. Holding it within two days, without blame, and writing down what will change is what stops the same incident happening twice.

> **In an interview:** “Within 48 hours of every production release I run a blameless post-mortem, record the lessons, and update the rollback plan for the next cycle.”

### 29. Read the DORA metrics

**Do this**

1. Select **DORA metrics** in the header.
2. Read the four tiles: the current figure, the baseline, and better or worse.
3. Use the buttons above the bar graph to switch metric.
4. Grey bars are the baseline weeks, blue bars are the weeks since.

![Read the DORA metrics](walkthrough/29-dora.png)

**What you are looking at**

- **Deployment Frequency:** how often changes reach production. Higher is better.
- **Lead Time for Changes:** how long a change waits to reach production. Lower is better.
- **Mean Time to Recovery:** how long service takes to come back. Lower is better.
- **Change Failure Rate:** how many deployments cause a failure. Lower is better.

**Why a release manager cares.** Two of the four measure speed and two measure stability. Watching them together stops you buying speed with outages, or stability with stagnation.

> **In an interview:** “I measure the release process with the four DORA metrics, against a baseline, so I can show leadership both velocity and stability improving.”

### 30. Compare teams, and export the report

**Do this**

1. Scroll to **Compare** and choose **By team** or **By product**.
2. Select a team’s name to see its own tiles and charts.
3. Select **Save as PDF** for a report, or **Export to Excel** for a formatted workbook.

![Compare teams, and export the report](walkthrough/30-dora-teams.png)

**What you are looking at**

- One row per team with the four metrics and an arrow against that team’s own history.
- The PDF has all four charts. The workbook has five sheets with colour-coded verdicts.

**Why a release manager cares.** An average hides the team that is struggling. Comparing teams shows where to help, and a report you can hand over makes the improvement visible to people who never open the tool.

> **In an interview:** “I break the metrics down by team to find where coaching is needed, and I report them to leadership monthly in a format they can read in two minutes.”

## Part 8. Using it for real

The demo is for learning. For your own work, you clear it and keep your data somewhere safe.

### 31. Bring in a schedule you already have

**Do this**

1. Select **Import** in the header.
2. Choose a CSV or JSON file. **Download CSV template** shows the columns.
3. Match your columns to the app’s fields.
4. Review what will be added, then import.

![Bring in a schedule you already have](walkthrough/31-import.png)

**What you are looking at**

- Three numbered stages: choose a file, match columns, review.
- Rows with problems are listed with the reason, and left out.
- A JSON file made by the app’s own backup restores everything.
- **Undo** in the header takes back the last saved change, including an import.

**Why a release manager cares.** Nobody starts from nothing. The schedule already exists in a spreadsheet or a ticket export, and re-typing it is where errors come from.

> **In an interview:** “I bring the existing schedule in from wherever it lives, so day one starts with real data instead of a blank calendar.”

### 32. Send the calendar to Outlook or Google Calendar

**Do this**

1. Select **Export .ics** in the header.
2. Choose which releases to include: all, or one team’s.
3. Select **Download .ics**.
4. Open the file in Outlook, Google Calendar or Apple Calendar.

![Send the calendar to Outlook or Google Calendar](walkthrough/32-export.png)

**What you are looking at**

- A count of the releases that will be in the file.
- Each release becomes one calendar entry with its times and details.

**Why a release manager cares.** People live in their own calendars. Putting release dates there means they see them without opening another tool.

> **In an interview:** “I publish the release calendar into the calendars people already use, because a schedule nobody sees does not prevent anything.”

### 33. Find the user guide

**Do this**

1. Select **User guide** in the header.
2. Use the contents list to jump to a section.
3. Read **Limitations** before relying on the tool for something new.

![Find the user guide](walkthrough/33-guide.png)

**What you are looking at**

- The full guide, inside the app, with no internet needed.
- It is the same text as `docs/USER-GUIDE.md` in the repository.
- A **Limitations** section saying plainly what the app does not do.

**Why a release manager cares.** A tool people rely on needs its rules written down where they work, including what it cannot do.

> **In an interview:** “I document how the process works and where its limits are, so the team is never guessing what a warning means.”

### 34. Go live and choose where your data lives

**Do this**

1. Select **Set up**, then **Your data**.
2. To start your own schedule, select **Go live: clear demo data**.
3. To keep your data in a folder on your computer, select **Keep my data in a folder…**.
4. Select **Download all data** now and then for a backup.

![Go live and choose where your data lives](walkthrough/34-data.png)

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
