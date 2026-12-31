# Release Control Tower: user guide

This guide explains how to use the app, in plain terms, and is honest about what it cannot do. The same text opens inside the app from **User guide** in the header.

New to the tool? Start with the walkthrough instead: the repository file `docs/WALKTHROUGH.md` tours everything in order with a picture for every step, and `docs/walkthrough/walkthrough.mp4` is the same tour as a short video.

## Index

Looking for something? Find it in the left column and select the link.

| Looking for | Go to |
| --- | --- |
| Accessibility and keyboard use | [Keyboard and accessibility](#keyboard-and-accessibility) |
| Adding a release | [Adding and removing releases](#adding-and-removing-releases) |
| Attention list (what to look at today) | [Needs attention](#needs-attention) |
| Backup: download everything | [Getting the schedule out](#getting-the-schedule-out) |
| Backup: recover after a folder is lost | [Getting your data back after a loss](#getting-your-data-back-after-a-loss) |
| Backup: restore from the folder | [Restoring a backup from the folder](#restoring-a-backup-from-the-folder) |
| Baseline for DORA | [The baseline](#the-baseline) |
| Blackout, freeze, maintenance window | [Windows](#windows) |
| Blue/green, canary, rolling | [Deployment strategy](#deployment-strategy) |
| Booking an environment | [Bookings](#bookings) |
| CAB agenda | [The weekly CAB agenda](#the-weekly-cab-agenda) |
| Calendar file for Outlook or Google (.ics) | [Sending the calendar to Outlook or Google Calendar](#sending-the-calendar-to-outlook-or-google-calendar) |
| Change request (rollback plan, test plan) | [Release details](#release-details) |
| Checks the app runs | [The eight checks](#the-eight-checks) |
| Circular dependencies | [Circular dependencies](#circular-dependencies) |
| Conflict: reading and fixing one | [Fixing a conflict](#fixing-a-conflict) |
| Critical path | [Critical path](#critical-path) |
| CSV: importing a schedule | [Bringing in your own schedule](#bringing-in-your-own-schedule) |
| Deleting a release | [Deleting a release](#deleting-a-release) |
| Demo data, and clearing it | [Using it for real](#using-it-for-real) |
| Dependencies between releases | [Release details](#release-details) |
| Deployment not on the calendar (hotfix) | [A deployment that was not on the calendar](#a-deployment-that-was-not-on-the-calendar) |
| Deployment strategy | [Deployment strategy](#deployment-strategy) |
| DORA by team or product | [Everything together, one team, or one product](#everything-together-one-team-or-one-product) |
| DORA metrics | [DORA metrics](#dora-metrics) |
| Environments tab in Set up | [Environments](#environments) |
| Environments: shared or ephemeral | [Shared and ephemeral environments](#shared-and-ephemeral-environments) |
| Ephemeral environment | [Shared and ephemeral environments](#shared-and-ephemeral-environments) |
| Excel and PDF reports | [Getting a summary out](#getting-a-summary-out) |
| Excel form for UAT testers | [Getting results in, three ways](#getting-results-in-three-ways) |
| Feature flag | [Feature flag](#feature-flag) |
| Folder storage | [Keeping your data in a folder](#keeping-your-data-in-a-folder) |
| Gates: recording results | [Release gates](#release-gates) |
| Gates: setting them up | [Gates](#gates) |
| Go live | [Using it for real](#using-it-for-real) |
| Go/no-go decision | [Taking the decision](#taking-the-decision) |
| Import a schedule | [Bringing in your own schedule](#bringing-in-your-own-schedule) |
| Import UAT results | [Getting results in, three ways](#getting-results-in-three-ways) |
| Limitations | [Limitations](#limitations) |
| Milestone status (on track, tight, late) | [Milestone status](#milestone-status) |
| Milestones | [Milestones and the critical path](#milestones-and-the-critical-path) |
| Moving a release to try it (What-if) | [Trying a change first (What-if)](#trying-a-change-first-what-if) |
| Needs attention | [Needs attention](#needs-attention) |
| Needs attention: clearing a line | [Clearing a line](#clearing-a-line) |
| Outcome of a release (how it went) | [Where the numbers come from](#where-the-numbers-come-from) |
| Post-release review | [Post-release review](#post-release-review) |
| Products and teams | [Teams and products](#teams-and-products) |
| Readiness review | [The readiness review](#the-readiness-review) |
| Release details, every field | [Release details](#release-details) |
| Renaming a team or product | [Teams and products](#teams-and-products) |
| Repeating windows | [Windows](#windows) |
| Restore | [Restoring a backup from the folder](#restoring-a-backup-from-the-folder) |
| ServiceNow results | [Getting results in, three ways](#getting-results-in-three-ways) |
| Spare time | [Spare time](#spare-time) |
| Strip colours and marks | [Reading a strip](#reading-a-strip) |
| Systems releases touch | [Systems](#systems) |
| Teams and products | [Teams and products](#teams-and-products) |
| UAT: getting results in | [Getting results in, three ways](#getting-results-in-three-ways) |
| UAT: recording on a release | [Recording UAT on a release](#recording-uat-on-a-release) |
| UAT: the round page | [The UAT round page](#the-uat-round-page) |
| UAT: the warning | [The warning](#the-warning) |
| Undo | [Deleting a release](#deleting-a-release) |
| Views (month, week, timeline, environments) | [The four views](#the-four-views) |
| What-if | [Trying a change first (What-if)](#trying-a-change-first-what-if) |
| Words used (glossary) | [Words used in this guide](#words-used-in-this-guide) |
| Working hours for spare time | [Working time](#working-time) |

## What the app is for

Many teams ship software changes ("releases") into the same systems. Release Control Tower puts every team's releases on one calendar and warns you about clashes before they happen.

It only warns. It never stops you from saving a change. For each warning it suggests the next free time that breaks no rule.

## Quick start

The first time you open the app it shows a **demo**: made-up data for a fictional online shop. A banner at the top says so. The demo is for looking around.

### Looking around the demo

1. Look at the right-hand column. It lists every problem the app found (a "conflict").
2. Select **Show on calendar** on a conflict to jump to the releases involved.
3. Select one of the **Move to …** suggestions to try a fix. Nothing is saved yet: the app shows a preview.
4. Select **Keep change** to save the fix, or **Discard** to throw it away.

### Using it for real

The hosted site and the demo are for looking around. To use the app for real, set up a live copy on your own computer first: the repository file `docs/LIVE-INSTANCE.md` gives the steps for Linux and Windows. A live copy opens empty, so step 1 below is already done.

1. Select **Go live: clear demo data** in the banner. Every piece of demo data is removed: releases, teams, windows, milestones, and the invented DORA history. From then on the app only holds what you put in.
2. Select **New release**. Type a title, name the team and product (they are created for you), choose the environment and the times, and select **Add release**.
3. Select **Set up**, then **Windows**, and add your maintenance windows, blackouts and freezes.
4. Carry on adding releases. Conflicts appear as soon as two things clash.
5. When a release has run, open it, set **Status** to Completed, and fill in **How it went**. That feeds the DORA metrics.
6. Decide where your data lives. Select **Set up**, **Your data**. Either choose **Keep my data in a folder…** (see below), or stay in the browser and use **Download all data** now and then as a backup.

If you already have a schedule in a spreadsheet, use **Import** instead of step 2.

## Words used in this guide

| Word | Meaning |
| --- | --- |
| Release | One planned change to one product in one environment, with a begin time and a finish time. |
| Environment | Where a release goes: Dev, Staging/UAT, or Production. |
| Conflict | A problem the app found, such as two releases needing the same environment at once. |
| Window | A period with a special rule: a blackout or freeze (no releases), or a maintenance window (the only time some releases are allowed). |
| Booking | An environment reserved for something that is not a release, such as a week of testing. |
| Shared environment | One environment that every team uses in turn. It holds one thing at a time. |
| Ephemeral environment | A temporary copy of an environment made for one change and thrown away afterwards. Nobody shares it. |
| Feature flag | An on/off switch built into the software. The code goes live switched off, and the feature is turned on later without a new deployment. |
| Dependency | One release that cannot begin until another has finished. The app says the first release "waits for" the second. |
| Milestone | A dated goal, such as a go-live. Certain releases must be finished by then. |
| Spare time | How much later a release could finish before its milestone is missed. |
| Critical path | The releases with the least spare time. If one of them runs late, the milestone moves. |
| CAB | Change Advisory Board: the meeting that approves changes. |

## The screen

- **Header.** Undo, Import, Export .ics, CAB agenda, Milestones, DORA metrics, UAT, Readiness, Set up, User guide. On smaller screens these are inside the menu button.
- **Toolbar.** Add a release, choose a view, filter to one team, and choose a milestone to show its path.
- **Needs attention.** One line above the calendar saying how many things are overdue or not ready in the next 7 days. See Needs attention below.
- **Calendar.** The main area. Each release is a strip.
- **Conflict panel.** The right-hand column. On a small screen, select the conflict count to open it.

### Reading a strip

| What you see | Meaning |
| --- | --- |
| Solid green bar on the left | Standard change: low risk and approved in advance. |
| Hollow blue bar | Normal change: needs approval before it runs. |
| Red striped bar | Emergency change: an urgent fix. |
| Red border and a red number | The release has that many conflicts. |
| Dashed blue border | You are previewing a change to this release. Nothing is saved yet. |
| Heavy dark border | A milestone's path is being shown, and this release is part of it. |
| Dark numbered box | The release is on the critical path. The number is its place in the order. |
| Dark flag with a diamond | A milestone's due date. |
| Shaded background | A window: blackout, freeze, or maintenance. Hover to see its name and times. |

## The four views

| View | Best for |
| --- | --- |
| Month | The big picture. Each day shows up to three items, then a "+ more" link. |
| Week | Exact times across one week. |
| Timeline by team | One row per team across two weeks. The easiest place to drag a release. |
| Environments | One row per environment, including bookings such as test cycles. |

**Regular calendar** filters every view to one team (and, if you like, one product). It is the same data, so the two never disagree. Select it again to go back to all teams.

## The eight checks

| Rule | The app warns when |
| --- | --- |
| Time overlap | Two releases touch the same product, or the same underlying system, at overlapping times. |
| Environment double-booking | Two things need the same shared environment at once: two releases, or a release and a booking. Releases with an ephemeral environment are left out. |
| Guardrail violation | A release falls inside a blackout or freeze. Or a Normal change to Production is not completely inside a maintenance window. (The second part only applies once you have at least one maintenance window; with none set up, it is switched off.) |
| Dependency order | A release is scheduled before the release it waits for has finished. Also raised when releases wait on each other in a circle. |
| Incomplete change request | A Normal or Emergency change has no rollback plan or no test plan. |
| UAT not signed off | A Normal change to Production has no user acceptance testing signed off. A warning at the lowest severity. See User acceptance testing below. |
| Release gate not passed | A Normal change to Production has a gate (such as a security scan) that is not passed or waived. A warning. See Release gates below. |
| Post-release review due | A Normal or Emergency change to Production has run and no review of it is recorded. A warning. See Post-release review below. |

Times that only touch do not clash. A release that finishes at 14:00 does not overlap one that begins at 14:00.

Each conflict has a severity: critical, high, medium, or low. Production problems rank highest.

## Needs attention

The line above the calendar is where to look first each day. It shows a count, how many are overdue, and how many fall in the next 7 days. Select **Show** to list them. Each line has a button that opens the release or the milestones.

| Label | What it means |
| --- | --- |
| Overdue | A release's finish time has passed and it is still not marked Completed or Cancelled. Or a post-release review is more than 48 hours late. |
| Due | A release has run and its post-release review is not recorded yet. |
| Not ready | A release to Production begins in the next 7 days, or is running now, and a readiness line is red. Or a release elsewhere has a critical or high conflict. |
| Check | The same, but the worst line is amber, or the conflicts are lesser ones. |
| Late | A milestone still to come cannot be met on the current schedule. Shown however far away it is. |
| Tight | A milestone due in the next 7 days has a day or less to spare. |

Overdue lines come first, then the rest in date order. When there is nothing, the line says so.

### Clearing a line

1. Select **Show** on the line.
2. Select **Open release** (or **Open milestones**) on the entry.
3. Do what it names:

| Label | How to clear it |
| --- | --- |
| Overdue (outcome) | Set the release's **Status** to Completed or Cancelled, preview, and save. |
| Due or Overdue (review) | Fill in **Review held on** under Post-release review, preview, and save. |
| Not ready / Check (Production) | Fix the readiness lines it lists: sign off UAT, pass or waive the gates, record the strategy, complete the change request, or settle the conflicts. |
| Not ready / Check (elsewhere) | Settle the release's conflicts, for example with a **Move to…** suggestion. |
| Late / Tight | Move a release on the critical path earlier, move the milestone's due date, or take a release off the milestone. |

The count updates as soon as you save. A release moved to more than 7 days away leaves the list until it comes back inside the week.

It adds no new rules. Every line comes from a check, a readiness line or a milestone status described elsewhere in this guide. It only picks out the ones that are close in time.

## Fixing a conflict

1. In the conflict panel, read the message. It names the releases and the times.
2. Under **Suggested**, each **Move to …** button is a slot that clears every time-based rule for that release, not only the one that was broken.
3. Select a suggestion. A **What-if** box appears above the calendar.
4. Read the What-if box (next section), then choose **Keep change** or **Discard**.

Some conflicts cannot be fixed by moving a release, such as a missing rollback plan. Those show an instruction instead of a button.

## Trying a change first (What-if)

You can try any move without saving it.

- **Drag** a strip to a new time in any view.
- **Keyboard:** on the timeline, focus a strip and press Alt + Left or Alt + Right to move it 30 minutes. Hold Shift as well to move it a day.
- **Edit** the dates in the release details and select **Preview impact**.

The What-if box then shows:

- **New conflicts** the move would cause, and conflicts it would **resolve**.
- **Ripple effect:** every release affected further down the line. "Now blocked" marks one the move has broken.
- **Milestones:** for each milestone that needs this release, the spare time before and after the move, or how late it would become.

**Keep change** saves it. **Discard** forgets it. **Undo** reverses the last saved change.

## Adding and removing releases

- **New release** (toolbar) adds one. Choose an existing team and product, or choose **New team…** or **New product…** and type a name. The three environments (Dev, Staging/UAT, Production) are created the first time you use them.
- After you add it, its details open so you can fill in the rest.
### Deleting a release

1. Select the release on the calendar or the timeline. Its details open.
2. Scroll to the bottom of the details.
3. Select **Delete release**, the red button on the right. There is no second question.
4. The details close and the release is gone from every view.
5. If that was a mistake, select **Undo**, on the **Last change** line above the calendar or in the header.

What goes with it:

- Its change request, its UAT journeys, and its links to other releases ("waits for", in both directions).
- Its place on any milestone. The milestone's spare time and critical path are worked out again.
- Any conflict it was part of.

What to use instead:

- **A release that was called off:** set **Status** to Cancelled. It stays on record, stops being checked, and is not counted as a deployment.
- **A release that ran:** set **Status** to Completed. Deleting it would remove it from the DORA metrics.

Undo works until the page is reloaded.

## Set up: teams, environments, windows, bookings, systems, gates, working time and your data

Select **Set up** in the header. It has eight parts.

### Teams and products

A team owns products. A release belongs to one product. Every view, filter and metric is grouped by these.

To add:

1. Scroll to the bottom of the tab.
2. Type a name under **New team** and select **Add team**.
3. Type a name under **New product**, choose the team under **Owned by**, and select **Add product**.

New release can also create a team and a product as you type: choose **New team…** there.

To change:

- **Rename** next to a team: type the new name and select **Save**.
- **Change** next to a product: rename it, or move it to another team.
- The new name shows everywhere at once. Every release, milestone and metric stays attached.

To remove:

- **Remove** next to a product works once it has no releases.
- **Remove** next to a team works once it has no products.
- Until then the button is greyed out. Hover over it to see why.

Two teams cannot have the same name. **Undo** takes back any of these.

### Environments

This says how each environment is used. It only records it: the app does not create environments.

- **Shared** (the default): every team uses the same one in turn. The app flags two releases, or a release and a booking, that want it at once.
- **Ephemeral:** every change gets its own temporary copy. Tick **Ephemeral** for Dev or Staging/UAT. Releases and bookings there are no longer checked for double-booking. Bookings still show on the Environments view. The word "Ephemeral" appears under the environment's name on that view.
- Each box also says how many releases go to that environment, and how many of them already use a temporary copy of their own.
- **Production is always shared.** There is one Production.
- If only some teams have temporary environments, leave the environment shared and tick **It uses its own temporary (ephemeral) environment** on those releases instead.

### Windows

- Add a maintenance window, a blackout or a freeze: a name, from and until, and which environment and team it applies to.
- **Repeat every week.** Tick it and say for how many weeks (2 to 104). The app makes one window per week at the same time of day. The list shows each as "one of N weekly".
- **Change** a window. If it is part of a weekly series, a tick box lets you change all of them the same way (same new time of day, length, name and scope), or just that one.
- **Remove** one window, or **Remove all N** of a series.

### Bookings

A booking reserves an environment for something that is not a release, such as a test cycle, a demo or a training day.

To add one:

1. Under **Add a booking**, type what it is for in **What for** and who it is for in **Booked by**.
2. Choose the **Environment**.
3. Set **From** and **Until**.
4. Select **Add booking**.

To change or remove one, use **Change** or **Remove** next to it in the list. Whole-day bookings come from an import and cannot be changed here.

What a booking does:

- It is drawn as a grey dashed box on the **Environments** view. That is the only view that shows bookings.
- A release that overlaps it on the same shared environment is flagged as **Environment double-booking**. So are two bookings that overlap each other.
- On an ephemeral environment, and for a release marked as using its own temporary environment, it is still drawn but nothing is flagged.
- It is not a release: it has no change request, UAT or gates, and it is not in the calendar export.

### Systems

Systems are the things releases change: a database, a service, a cluster.

To add one:

1. Type a name under **New system**.
2. If it relies on another system, choose that under **Depends on** (for example, the Orders App depends on the Orders Database). Otherwise leave it at Nothing.
3. Select **Add system**.

**Change** renames a system or changes what it depends on. **Remove** works once no release touches it and no other system depends on it.

Then use it:

- In a release's details, tick the systems it touches under **Systems it touches**.
- Two releases that touch the same system at the same time are flagged, even if they are different products.
- When you try out a move, the ripple effect includes releases to systems that depend on the one you moved.

### Gates

A gate is something every Normal change to Production must pass before it goes: a check with evidence, such as an accessibility check, a privacy review or a security scan.

- A new schedule has no gates, so nothing is asked for.
- **Add these three** adds the common ones: Accessibility, Data privacy and Security scan.

To add your own:

1. Type a **Gate name**.
2. Under **What passing means**, type one line saying what counts as a pass.
3. Select **Add gate**.

**Change** edits a gate. **Remove** deletes it, along with the results recorded against it; **Undo** brings them back.

What happens when you add a gate: every Normal change to Production that has not run yet shows **Release gate not passed** until that gate is passed or waived on it. Expect the conflict count to jump. It is a warning and never stops a release. See Release gates below for recording results.

### Working time

By default, spare time counts every hour, day and night. Here you can count working hours only.

- Tick **Count spare time in working hours only**, choose the working days, and when work begins and finishes.
- Example: a release finishes Friday 17:00 and its milestone is Monday 10:00. On the clock that is 65 hours of spare time. In working hours (Monday to Friday, 9 to 5) it is 1 hour.
- Milestones, release details, the what-if box and the CAB agenda all switch together. Amounts read like "2 working days 3h".
- "Tight" then means less than one working day to spare.

### Your data

Choose where your data is kept, download a backup of everything, clear everything, or load the demo.

## Keeping your data in a folder

By default your schedule is stored inside the browser. In Chrome or Edge you can keep it in a folder on your computer instead. No server is needed.

1. Select **Set up**, **Your data**, **Keep my data in a folder…**.
2. Choose a folder. An empty one is best. What you have on screen is written into it.
3. The header now says *Saved in folder "…"*. Every change is saved there straight away.

What you get:

- **It survives clearing the browser.** The files are on your disk.
- **Sub-folders by kind of data:** `schedule`, `setup`, `guardrails`, `milestones`, `dora`, and `backups`.
- **A dated backup every day,** inside `backups`. The newest 14 are kept.
- **Hand edits are caught.** Every file has a fingerprint, and the set is sealed with a key only your browser holds. If a file is changed outside the app, the app refuses to load it, tells you which file, and offers to restore the last backup.

Good to know:

- After you restart the browser it asks you to allow access to the folder again. Select **Allow access to the folder**.
- If you choose a folder the app has already used, that folder's schedule is loaded. What was in the browser is left untouched.
- **Stop using this folder** moves your data back into the browser and leaves the folder as it is.
- If two windows save to the same folder, the second is held back and asks you which version to keep.
- If you also keep a copy on GitHub and that copy stops working, a yellow bar at the top of the app says so and why. Your data on the computer is not affected.

The repository file `docs/FOLDER-STORAGE.md` has the full details, including how to lock the folder down on Linux.

### Restoring a backup from the folder

The folder keeps its own dated copy every day, in `backups`, 14 days deep. You use it when the app refuses to load the folder.

When that happens, the app opens on a page headed **This folder was changed outside the app** in place of the calendar. It lists each changed file by name, for example `schedule/releases.json`. Nothing has been loaded and nothing has been overwritten.

1. Read the list of changed files.
2. Choose one of the buttons:

| Button | What it does | Use it when |
| --- | --- | --- |
| **Restore the backup from <date> (N releases)** | Puts back the newest backup that is intact, and reseals the folder | You did not make the change, or you are not sure |
| **Accept the changed files** | Keeps the files as they are now and reseals the folder | You made the change on purpose and it is correct |
| **Use browser storage instead** | Leaves the folder untouched and goes back to the copy kept in this browser | You want to look at the folder yourself before deciding |

3. The calendar opens. A green line confirms "Restored the backup…".
4. Check the last few changes you made. Anything saved after that backup was taken is not in it.

Good to know:

- The button names the backup's date and how many releases it holds, so you can see what you are getting before you choose.
- If it reads **No intact backup to restore**, every backup in the folder is damaged too. Use a copy kept elsewhere: see Getting your data back after a loss.
- The page headed **This folder was saved by another browser** is different. The files are intact; this browser just cannot check the seal. Select **Trust this folder**.
- You cannot pick an older backup from this page. To go back further, use the root-owned daily copy (`sudo rct-restore <date>`) or the GitHub history.

## Getting your data back after a loss

What you can recover depends on where the data was kept.

| Where your data is | If it is lost | How to get it back |
| --- | --- | --- |
| In the browser only | Clearing the browser's site data deletes it | **Import** a file you saved earlier with **Set up, Your data, Download all data**. Nothing else exists. |
| In a folder | Some files are damaged or hand-edited | Open the app. It names the file and offers to restore the last daily backup from the folder's own `backups`. |
| In a folder | The whole folder is deleted | From a copy kept elsewhere: the private GitHub repository, or the root-owned daily copy on Linux. A folder with neither cannot be recovered. |
| A live copy on your own computer | The tool's folder, the data folder, or both | Each has its own private GitHub repository if you answered yes at setup. Clone it back and start the app. |

After putting a folder back:

1. Start the app.
2. If your data does not open by itself, go to **Set up**, **Your data**, and choose the folder again.
3. If the app asks, select **Trust this folder**. It asks when the browser is not the one that sealed the folder, for example on a new computer.

You lose whatever changed after the copy you restore from was made.

The exact commands are in `docs/LIVE-INSTANCE.md`, section "If a folder is lost or damaged", and in `START-HERE.md` in your live folder. The root-owned daily copy is in `docs/FOLDER-STORAGE.md`.

So that there is always something to restore from, select **Download all data** now and then even if you use a folder.

## Release details

Select any strip to open its details.

- **How it is deployed:** the deployment strategy. See Deployment strategy below.
- **It is behind a feature flag:** an optional tick, with an optional flag name. See Deployment strategy below.
- **It uses its own temporary (ephemeral) environment:** shown for Dev and Staging/UAT releases. See Shared and ephemeral environments below.
- **Release gates:** the result and evidence for each gate. See Release gates below.
- **Post-release review:** shown once Status is Completed. See Post-release review below.
- **How it went:** shown once Status is Completed. When work began, whether it caused a failure in production, and when service was restored. See DORA metrics below.
- **Schedule:** title, product, environment, times, change class, status, and the milestone it must be finished for.
- **Change request:** five fields. A Normal or Emergency change needs a rollback plan and a test plan.
- **Dependencies:** the releases this one waits for. Remove a link, or add one from the list.
- **Systems it touches:** tick the systems this release changes. See Set up, Systems.
- **Milestones and spare time:** shown when the release is needed for a milestone.

To save, select **Preview impact** first, then **Save changes**. This two-step save is deliberate: you always see what a change does before it is stored.

## Milestones and the critical path

### What they are

A milestone is a promise with a date: "the new checkout is live by Saturday 22:00". Some releases must be finished for it. Those releases may wait for others, which wait for others. All of them together are the milestone's **path**.

### Spare time

Spare time answers one question: **how much later could this release finish before the milestone is missed?**

Example: a release finishes at 16:00. Two more releases, two hours each, must run after it. The milestone is due at 22:00. The two later releases need four hours, so this one must finish by 18:00. Its spare time is two hours.

The app assumes that if a release slips, the releases waiting for it slip too, one straight after another.

### Usable spare time

Spare time is plain arithmetic on dates. On its own it does not know that some of those hours are not allowed.

Example from the demo data: "Android App 7.3 → Production" has **5 days 1 hour** of spare time before the "Mobile app marketing launch". But a freeze for the mobile team begins the Monday before, and no mobile release may run during it. Only **2 days 7 hours** can really be used.

The release details show both numbers, and name the rule that takes the rest away. The app finds the usable figure by trying later and later slots for that release and checking each against the windows, the bookings and the overlap rules.

### Critical path

The critical path is the set of releases with the **least** spare time. Any delay to one of them delays the milestone by the same amount. Releases off the critical path have more room.

### Milestone status

| Status | Meaning |
| --- | --- |
| On track | The work finishes at least a day before the due date. |
| Tight | The work finishes on time, with less than a day to spare. |
| Late | As scheduled, the work cannot finish by the due date. |
| Cannot be planned | The releases wait on each other in a circle. See the next section. |
| Nothing assigned | No release has been assigned yet. |

### Using milestones

1. Select **Milestones** in the header.
2. Under **Add a milestone**, type a name, choose the due date and time, and select **Add milestone**.
3. In the milestone's box, use **Assign a release** to choose each release that must be finished for it. You only need to choose the final ones. Everything they wait for is added for you.
4. Read the table: every release on the path, when it is scheduled, and its spare time. Numbered rows are the critical path.
5. Select **Show on calendar** to mark the path in every view. You can also select a milestone's flag, or use **Show path to milestone** in the toolbar.

In the demo data there are three milestones, one in each state: a tight one, one that is on track but loses most of its spare time to a freeze, and a late one.

## Circular dependencies

Normally B waits for A. A circle happens when the data also says A waits for B, often through a longer loop: A waits for C, C waits for B, B waits for A. That is always a mistake in the data, usually from an import. No dates can ever satisfy it.

The app reports a circle once, as a **Dependency order** conflict that names every release in it. To fix it, open one of those releases, go to **Dependencies**, and remove the link that should not be there.

A milestone whose path contains a circle shows **Cannot be planned** until the circle is removed.

## The weekly CAB agenda

**CAB agenda** builds a printable agenda for one week:

- Normal changes to approve, Emergency changes to review, and Standard changes for information.
- For each change: its risk, whether its change request is complete, its conflicts, and any milestone it is needed for. "Critical path" is spelled out.
- Milestones due or in progress that week, with their status.
- Conflicts to resolve, and open risks. A late milestone is listed as a risk.

Use the arrows to change week, and **Print agenda** to print.

## DORA metrics

DORA metrics are four widely used measures of how well a team ships software. Two measure speed and two measure stability. Select **DORA metrics** in the header to open the page.

| Metric | Plain meaning | Better |
| --- | --- | --- |
| Deployment Frequency | How often changes reach production. | Higher |
| Lead Time for Changes | How long a change waits between being written and running in production. | Lower |
| Mean Time to Recovery (MTTR) | How long service takes to come back after a deployment breaks it. | Lower |
| Change Failure Rate | How many deployments out of every hundred cause a failure in production. | Lower |

### Where the numbers come from

Every **Production release whose status is Completed** counts as one deployment. Nothing else is needed for Deployment Frequency. For the other three, record how it went:

1. Open the release after it has run and set **Status** to Completed.
2. Under **How it went**, fill in **Work began**. Lead time runs from there to when the release finished.
3. If it caused a failure in production, tick the box and fill in **Service restored**. Time to recovery runs from when the release finished to there.
4. Preview and save. The DORA page updates straight away.

Releases to Dev or Staging/UAT never count, and neither does a release that is still planned or approved.

### The baseline

A baseline is what your figures are compared with: how things were before you started tracking.

To set it:

1. Select **DORA metrics** in the header.
2. Scroll to **Baseline settings** and select **Show**. (It is already open on a schedule with no baseline.)
3. **Tracking began on:** choose the date from which deployments count as "tracked". Leave it blank to track everything you record.
4. Type the four starting figures, if you know them: **Deployments per week**, **Lead time, in days**, **Failure rate, %**, and **Time to recovery, in hours**. Fill in all four or none.
5. Select **Save baseline settings**.

What happens next:

- Each tile shows your tracked figure, the baseline, and **Better** or **Worse**.
- On the bar graph, grey bars are baseline weeks and blue bars are tracked weeks.
- If you leave the four figures blank and you have deployments from before the tracking date, those earlier deployments become the baseline instead.
- With no figures and no earlier deployments there is nothing to compare with, and the tiles say so.

Where to get the starting figures: count last quarter's production deployments and divide by the weeks; take the incidents caused by changes as a share of those deployments; ask the teams for a typical time from first commit to production and a typical time to restore service. Rough figures are fine. They only set the starting line.

### A deployment that was not on the calendar

There is no separate form for adding a deployment. A deployment is a Production release marked Completed, so add it as one:

1. Select **New release**.
2. Type a title, for example "Payments hotfix 4.0.1".
3. Choose the team and product, and **Production** as the environment.
4. Choose the change class. An urgent fix is **Emergency**.
5. Set **Begins** and **Finishes** to when it really ran, even though that is in the past.
6. Select **Add release**. Its details open.
7. Set **Status** to **Completed**.
8. Under **How it went**, fill in **Work began**. If it caused a failure, tick the box and fill in **Service restored**.
9. Select **Preview impact**, then **Save changes**.

The DORA page counts it straight away. It also appears under **Needs attention** as owing a post-release review, because Normal and Emergency changes to Production always do.

To load many past deployments at once, use **Import** with a JSON file that has a `deployments` list (**Download JSON template** shows the shape). Each needs an `id`, the time it reached production as `at`, `failed` as true or false, and `leadTimeHours` as a number or null. Add `productId` so it counts for a team and product.

### Everything together, one team, or one product

The page opens on **everything together**. Use **Show the metrics for** to pick one team or one product instead: every tile, the bar graph and the pie charts then show only that team's or product's deployments, over the same periods.

The **Compare** table puts them side by side: choose **By team** or **By product** for one row each, with the four metrics and an arrow showing better or worse against that team's or product's own earlier history. Select a name in the table to see its charts.

A deployment belongs to the product of its release, and so to that product's team.

### What you see

- **Four tiles.** Each shows the tracked figure, the baseline, and whether the change is better or worse and by how much.
- **A bar graph,** one bar per week. Choose the metric with the buttons above it. Blue bars are tracked weeks; grey bars are baseline weeks when the baseline comes from history. The dashed line is the baseline. Hover a bar for its exact figure.
- **Pie charts:** how deployments turned out. Succeeded, failed but restored within four hours, or failed and took longer.
- **Save as PDF** opens the print window; choose "Save as PDF" as the printer. The PDF is a report: the date and what it covers, the tiles, all four bar graphs, the pies and the tables.
- **Export to Excel** downloads a formatted workbook with five sheets: Summary, By team, By product, Week by week, and Deployments. Better is shaded green and worse red, with the word in the cell as well. Numbers are real numbers, so you can sort, filter and chart them.
- **A table** of every weekly figure. It is folded away at the bottom of the page: select **Weekly figures as a table** (or its **Show** button) to open it.

In the demo, the deployment history is invented: 12 baseline weeks and 12 tracked weeks. Going live removes it.

## User acceptance testing (UAT)

Before a change goes to Production, real users check that the things they do still work. Each thing they check is a **user journey**, such as "Place an order". This part of the app is your working checklist for collecting those results. The official record stays in your organisation's own system, such as ServiceNow.

### The warning

UAT is expected for every **Normal change to Production** that has not yet run. Until it is signed off, the release shows **UAT not signed off** in the conflict panel and on the CAB agenda.

It is a warning. It is the lowest severity, it says so in its text, and it never stops you scheduling or keeping a release. (Nothing in this app stops a release.) It goes away when you sign off, or when you tick **This release does not need UAT**.

| What it says | Meaning |
| --- | --- |
| Nothing recorded | No journeys have been added yet. |
| Still to run | Some journeys are blocked or not run. |
| Failed | At least one journey failed. This raises the warning to medium. |
| Passed, not signed off | Every journey passed, but nobody has signed off. |
| Signed off | Someone has accepted the results. The warning is gone. |

A sign-off is an acceptance. If you sign off with a failure still on record, the app takes your word for it.

### Recording UAT on a release

Open the release and find **User acceptance testing (UAT)**.

1. Select **Add a journey** and type what the user does. Or use **Copy the journey list from** to take the list from another release.
2. For each journey fill in the tester, the result (Pass, Fail, Blocked, Not run), the date, a reference such as the ServiceNow number, and any notes.
3. When the results are in, fill in **Signed off by** and the date.
4. Preview and save.

### The UAT round page

Select **UAT** in the header. A round is a batch of releases going out together. Choose the round at the top: every release with UAT, the releases going out in one week, or the releases for one milestone.

- **Four totals:** releases signed off, journeys passed, failed, and still to run.
- **Each release** with its journeys. Change a result straight from the list.
- **Results still owed:** every journey that has not passed, grouped by tester, so you can see who to chase.

### Getting results in, three ways

All three start on the **UAT** page (select **UAT** in the header) with the round chosen at the top.

**1. Typed in, when a result reaches you by email or in conversation**

1. Find the release's box and the journey's row.
2. Choose the result in the **Result** drop-down on that row: Pass, Fail, Blocked or Not run.
3. It is saved at once. The totals at the top update.
4. To add the tester, the date, a reference or notes, select **Open release** on that box and fill them in under **User acceptance testing (UAT)**.

**2. The Excel form, when testers fill in a spreadsheet**

1. Select **Download form for testers**. You get `uat-form-<date>.xlsx` with one row per journey in the round.
2. Send it to the testers, or put it on a shared drive.
3. Testers fill in five columns: **Tester**, **Result** (a drop-down: Pass, Fail, Blocked, Not run), **Tested on**, **Reference** and **Notes**. The other four columns (Journey ID, Release, Scheduled, Journey) tell them what to test. They must leave the **Journey ID** column alone: it is how each row finds its journey again.
4. When it comes back, select **Import results** and choose the file.
5. Read the green line: for example "2 results updated from "uat-form-filled.xlsx"". Only rows that changed are counted.

**3. A file from your organisation's system, such as ServiceNow**

1. In that system, export the test tasks as CSV or Excel. Include the task number, its short description, its state, who it is assigned to, and its parent (the release).
2. Select **Import results** and choose the file.
3. Read the line that follows. It says how many results were updated, how many new journeys were added, and lists every row it could not use with the row number and the reason.

What the app recognises in such a file:

| In your file | Read as |
| --- | --- |
| Number | Reference |
| Short description | The journey's name |
| State | Result |
| Assigned to | Tester |
| Parent | The release, by its title |
| Closed Complete | Pass |
| Closed Incomplete | Fail |
| Work in progress, Open, Pending | Not run |

The column names and state words are the common ServiceNow defaults. They are a best guess: if your system uses others, rename the columns in the file to the ones above before importing.

How a row is matched, for both kinds of file:

- By its **Journey ID** if it has one.
- Otherwise by the journey's name, together with the release if that name is used more than once.
- A row that names a release in your schedule and a journey you had not listed **adds** that journey.
- A row that matches nothing is listed as not used. The rest are still imported.
- A file with no recognisable results table is refused with "No results table was found".

**Undo** takes back an import.

### Getting a summary out

- **Export summary to Excel:** three sheets. Summary has one row per release with its status and counts. Journeys lists every journey and result. To chase lists what is still owed, by tester. Attach it to the official record.
- **Save as PDF:** the round as a printable report.

## Deployment strategy

How a change is put into an environment decides how risky it is and how fast it can be undone. In the release details, under **Schedule**, choose **How it is deployed**.

| Strategy | What it means |
| --- | --- |
| All at once | Everything is replaced in one go. Simple, but a failure hits everyone and rollback means deploying again. |
| Rolling | Servers are updated a few at a time, so the service stays up while it changes. |
| Blue/green | A second, identical environment gets the new version. Traffic is switched over, and switched back at once if it fails. |
| Canary | A small share of users gets the new version first. It is widened only if error rates stay healthy. |

The strategy appears on the CAB agenda and in the readiness review. A release with no strategy recorded is marked "Check" there.

### Feature flag

A feature flag is an on/off switch built into the software. The code goes live switched off, the feature is turned on later, and it can be turned off again without a deployment.

1. Open the release.
2. Under **Schedule**, below **How it is deployed**, tick **It is behind a feature flag**.
3. Optionally type the flag's name in **Flag name**.
4. Preview and save.

- Untick it to remove the note. The flag name is cleared with it.
- It is optional. Leaving it blank raises no warning.
- It goes with any strategy: a change can be deployed blue/green and sit behind a flag.
- The CAB agenda and the readiness review show it next to the strategy, for example "Canary, behind a feature flag (new-checkout)".
- With a flag ticked but no strategy chosen, the readiness review reads "Behind a feature flag; strategy not recorded" and still marks the line "Check". The flag does not stand in for a strategy.
- A screen reader hears "behind a feature flag" in the description of the release's strip on the calendar.
- The app only notes that a flag is used. It does not switch flags on or off.

## Shared and ephemeral environments

Test environments are used in one of two ways.

| | Shared | Ephemeral |
| --- | --- | --- |
| What it is | One environment that every team uses in turn | A temporary copy made for one change, then thrown away |
| Can two releases clash? | Yes | No, each has its own |
| Do you book it? | Yes | No |
| What the app does | Flags double-booking | Skips the double-booking check and labels the release. Bookings stay visible. |

You can record it in two places:

- **For a whole environment:** Set up, Environments, tick **Ephemeral**.
- **For one release:** open the release and, under **Schedule**, tick **It uses its own temporary (ephemeral) environment**. Then preview and save. The tick is offered for Dev and Staging/UAT releases while that environment is shared. If the whole environment is already ephemeral, a note says so instead.

Where you see it afterwards:

- The double-booking conflict for that release disappears from the conflict column.
- On the Environments view, the release is no longer red for that reason. Bookings stay drawn.
- The CAB agenda adds "(its own temporary copy)" after the environment's name.

Every other check still applies to these releases: time overlap on the same product, blackouts and freezes, dependency order, and the change request.

## Release gates

Gates are set up once (Set up, Gates) and then recorded on each release.

1. Open the release and find **Release gates**.
2. For each gate choose a result: Not yet, Passed, Failed or Waived.
3. Type where the evidence is: a report, a ticket, a scan run.

Gates are expected of **Normal changes to Production that have not yet run**. While any gate is Not yet or Failed, the release shows **Release gate not passed**. It is a warning: low severity, medium if a gate failed, and it never stops the release. Passed and Waived both count as dealt with.

## The readiness review

A readiness review is the meeting, usually about a week before a go-live, where the people responsible look at the facts and decide: go, no-go, or delay. Select **Readiness** in the header.

### What the page shows

Choose what you are reviewing at the top: every release still to go to Production, the releases going out in one week, or the releases for one milestone.

Each release gets six lines, each marked **Ready** (green tick), **Check** (amber) or **Not ready** (red cross):

| Line | Ready | Check | Not ready |
| --- | --- | --- | --- |
| Schedule | No conflicts | Only lesser conflicts | A critical or high conflict |
| Change request | Complete | | No rollback plan or no test plan |
| UAT | Signed off, or not needed | Still to run, or passed but not signed off | Failed, or nothing recorded |
| Gates | All passed or waived | One not yet passed | One failed |
| Deployment | Strategy recorded | Not recorded | |
| Milestone | Has room, or not tied to one | On the critical path of a tight milestone | The milestone is late |

The release as a whole takes the worst of its six. **What stands in the way** lists every "Not ready" line in the batch.

### Taking the decision

1. Under **Asked in the room**, tick each statement that is true. These are things the calendar cannot know: support briefed, monitoring in place, rollback proven, communications ready.
2. Choose **Go**, **No-go** or **Delay**.
3. Fill in **Decided by** and the reason.
4. Select **Record decision**.

The app does not decide for you and does not stop a Go. If you record a Go while something is "Not ready" or a statement is unticked, it tells you what you are overriding and asks you to say why.

**Decisions on record** keeps every decision with its date, who took it, the reason, and how the releases stood at that moment. **Save as PDF** gives you the page to file or send.

## Post-release review

After a Normal or Emergency change to Production has run, hold a short, blameless look back within 48 hours, while it is fresh.

1. Open the release. Once its **Status** is Completed, **Post-release review** appears.
2. Fill in **Review held on**, **What we learned**, and **What we will change** (including any improvement to the rollback plan).
3. Preview and save.

Until a review is recorded, the release shows **Post-release review due**, with the time it was due by. The release details also say when it is overdue. The CAB agenda lists the week's reviews with what was learned, or says which are not held yet.

## Bringing in your own schedule

1. Select **Import**, then **Download CSV template**.
2. Open the template in Excel or any spreadsheet. Fill in one row per release. Required columns: `title`, `team`, `product`, `environment`, `start`, `end`. Save it as CSV.
3. Select **Choose file** and pick it. "Selected:" shows its name.
4. Under **2. Match your columns**, each field has a drop-down showing which column of your file it will read, with an example value underneath. The app matches columns by name. Correct any it got wrong. Leave optional fields at "Not in file" to skip them. A red line names any required field still unmatched.
5. Under **3. Review**, choose **Add to current data** or **Replace current data**.
6. Read how many rows are ready and how many are rejected. Rejected rows are listed with the row number and the exact reason, for example an end before the start. Good rows are still imported.
7. Select **Import … releases**.
8. Check the result: the **Last change** line above the calendar says what was imported. If it is wrong, select **Undo**.

What importing does:

- Teams, products and systems named in the file are created if they do not exist yet. Names are matched ignoring capital letters, so "Checkout" and "checkout" are the same team, but "Checkout team" would be a new one.
- With **Add**, a row whose `id` matches an existing release updates that release. Rows without an `id` are added as new.
- An update changes only what the file gives. A column that is missing, or a cell left blank, leaves the current value as it is. Gates, UAT results and sign-off, deployment strategy, feature flag, outcome and review are never touched by a schedule file.
- That also means a file cannot empty a field. To clear one, open the release and clear it there.
- A release you added on screen has an `id` made by the app. A file with a different `id` for it adds a second copy.
- With **Replace**, everything you had is removed first. Undo brings it back.
- Imported releases are checked like any others, so new conflicts may appear.

| Column | What to put in it |
| --- | --- |
| `environment` | `dev`, `staging`, `uat`, `qa`, `prod`, `production`, and similar. |
| `start`, `end` | `2026-03-10T14:00Z`, or `2026-03-10 09:00` in your own time zone, or `2026-03-10` for a whole day. |
| `change_class` | `standard`, `normal` (used when blank), or `emergency`. |
| `depends_on` | The IDs or titles of releases that must finish first, separated by `;`. |
| `config_items` | The systems the release touches, separated by `;`. |
| `milestone` | The name of the milestone this release must be finished for. |
| `milestone_due` | When that milestone is due. Needed on at least one row for a new milestone. A plain date means the end of that day. |

The **JSON template** shows the full format, including windows, bookings and milestones. A backup made with **Download all data** is the same format and can be imported the same way.

## Getting the schedule out

- **Set up, Your data, Download all data** saves everything in one file. Use it as a backup, or to move to another browser with Import.
- **Export .ics** downloads a calendar file. See Sending the calendar to Outlook or Google Calendar below.
- **CAB agenda** and **User guide** both have a print button.

### Sending the calendar to Outlook or Google Calendar

1. Select **Export .ics** in the header.
2. Under **Releases to include**, choose **All teams** or one team. The button shows how many releases will be in the file.
3. Select **Download .ics**.
4. Bring the file into your calendar:

| Calendar | Steps |
| --- | --- |
| Outlook (desktop) | File, Open & Export, Import/Export, "Import an iCalendar (.ics) or vCalendar file", choose the file, then Import. |
| Outlook on the web | Calendar, Add calendar, Upload from file, choose the file and a calendar, then Import. |
| Google Calendar | Settings (the cog), Import & export, choose the file and which calendar to add it to, then Import. |
| Apple Calendar | File, Import, choose the file. |

What is in the file:

- Each release as one entry: title, begin and finish time, team, product, environment, change class and status, plus the change request's description and rollback plan when they are filled in. A Planned release shows as tentative.
- Blackouts, freezes and maintenance windows, as entries that do not mark you busy.
- Milestone due dates.

What is not: bookings, conflicts, UAT results, gates and reviews.

It is a snapshot. The calendar app does not update when the schedule changes; export and import again. Importing into a separate calendar (for example one called "Releases") makes it easy to delete the old copy first.

## Keyboard and accessibility

- Every control and every strip can be reached with Tab. Enter opens a strip's details.
- Alt + Left or Right moves a strip on the timeline by 30 minutes. Add Shift for a day.
- Escape closes any dialog or menu and puts focus back where it was.
- Nothing is shown by colour alone. Change class uses a pattern, status uses words, and the critical path uses numbers.

## Limitations

These are the things the app does not do, or does only roughly. Knowing them will stop you trusting a number further than it deserves.

### Your data

- **It lives on this computer only:** in this browser, or in a folder you choose. There are no accounts and nothing is sent to a server. A colleague cannot see your schedule unless you share the folder or a backup file.
- **Folder storage needs Chrome, Edge or another Chromium browser.** Firefox and Safari can only keep data in the browser.
- **Folder protection detects changes; it cannot prevent them.** Anyone who can write to the folder can still edit or delete files. The app notices and offers a backup, but it cannot lock files.
- **The seal belongs to one browser profile.** Open the folder from another browser or computer and the app can check the fingerprints but not the seal, and asks whether to trust it.
- **Files in the folder are readable by anyone who can open it.** Nothing is encrypted.
- **Two people cannot edit the same folder at once.** The second save is caught, not merged.
- **If your data is kept in the browser, clearing the browser's site data deletes it.** Keep it in a folder, or download a backup from Set up, Your data.
- **Undo is short-lived.** It remembers up to 50 changes and forgets them when you reload the page.
- **The demo data moves.** It is rebuilt around the current week each time you load it.

### What you can and cannot edit

- **Repeats are weekly and have an end.** A repeat makes real windows, at most 104 (two years). There is no "every day", "every month" or "forever". When the last one is near, add more.
- **Changing a whole series moves every window by the same amount.** You cannot give week 3 a different rule and keep it in the series; change that one on its own.
- **Bookings do not repeat.** Add each one.
- **Whole-day releases, windows and bookings can only come from Import,** and whole-day windows and bookings cannot be changed on screen. On screen, everything has a time.
- **A system can depend on one other system,** not several.
- **There are exactly three kinds of environment:** Dev, Staging/UAT and Production.
- **Whole-day releases cannot be dragged on the timeline.** Edit their dates in the release details. Completed and cancelled releases cannot be dragged in the month and week views.

### Conflicts and suggestions

- **Nothing reaches you when the app is closed.** There is no email, chat message or desktop pop-up. "Needs attention" is a line on the screen.
- **"Needs attention" looks 7 days ahead.** You cannot change that yet. It always covers every team, whatever the team filter says.
- **It is worked out when the screen is drawn or the data changes**, not on a timer. Reload the page if it has been open overnight.
- **The app warns; it never blocks.** You can save a schedule full of conflicts.
- **Suggestions look 28 days ahead**, in 30-minute steps, and offer at most three slots, each about a day apart. If nothing is free in that time, it says so.
- **A suggestion only moves the one release.** It will not rearrange several releases to make room.
- **Emergency changes are allowed inside windows** with a medium-severity warning, because the app assumes someone signs them off.

### Milestones, spare time and the critical path

- **Spare time counts every hour of the day and night unless you turn on working time** (Set up, Working time).
- **Working time knows nothing about public holidays or leave.** Every chosen weekday counts, with the same hours each day, for everyone.
- **Working time changes how spare time is counted, not the rules.** A release scheduled at 3 a.m. is not flagged for being outside working hours. Suggestions and the usable-spare-time search still step through every hour of the day.
- **Usable spare time checks only the release you are looking at.** It finds the latest slot that release could move to without breaking a rule. It does not check whether the releases waiting for it would then land in a blackout, a freeze or a booked environment. Use What-if to test a real move.
- **Usable spare time looks at most 28 days ahead.**
- **Only the release details show usable spare time.** The Milestones table, the calendar markings and the CAB agenda show plain spare time.
- **Durations are fixed.** The sums assume every release takes exactly as long as scheduled.
- **A dependency means one thing:** B cannot begin until A has finished. There is no "begin together" and no built-in waiting time between them.
- **A release can be assigned to one milestone.** It can still sit on the path of several, by being something their releases wait for.
- **Shared systems are not part of the critical path.** If two releases touch related systems but neither waits for the other, the ripple effect lists them, but the milestone sums ignore them.
- **"Tight" is fixed at less than one day** (one working day when working time is on). You cannot change that threshold.
- **A milestone with a circular dependency cannot be calculated** until the circle is removed.

### User acceptance testing

- **The app cannot send the form or collect replies.** It has no server and no email. You send the file and you import what comes back.
- **It does not connect to ServiceNow or any other system.** Results come in by typing or by a file you export yourself, and the summary goes out as a file you attach yourself.
- **Only Normal changes to Production are expected to have UAT.** Standard and Emergency changes, and releases to Dev or Staging/UAT, are not flagged. You can still record journeys on them.
- **A sign-off is a name and a date you type.** The app does not check who typed it.
- **Importing matches by Journey ID or by name.** If two journeys share a name and the row does not say which release, the row is rejected and tells you so.
- **An imported date must look like 2026-03-10.** Other date styles are left out of that row rather than guessed.
- **A journey belongs to one release.** To check the same journey for two releases, add it to both (the copy list does this).
- **UAT results do not affect spare time, milestones or the DORA metrics.**

### Deployment strategy, gates, reviews and readiness

- **The strategy is a label.** The app does not deploy anything, switch traffic, or turn feature flags on and off.
- **The feature-flag tick is a note.** The app does not know whether the flag exists, or whether it is on or off.
- **Ephemeral is a note too.** The app does not create, start or delete environments, and cannot tell whether a temporary one really exists.
- **Production cannot be ephemeral.**
- **Bookings on an ephemeral environment are still drawn on the Environments view**, but they are not checked for clashes. Untick Ephemeral to check them again.
- **Gates are the same for every Normal change to Production.** There are no gates for one team or one product only. Waive a gate that does not apply.
- **The app does not run the checks behind a gate.** You record the result and where the evidence is. It does not open or verify the evidence.
- **Removing a gate removes its results** from every release. Undo brings them back until you reload.
- **The review warning does not wait 48 hours.** It appears as soon as the release is marked Completed, and says when the review is due. Only the release details say "Overdue".
- **Standard changes are not asked for a review, gates or UAT.**
- **The four "asked in the room" statements are fixed.** You cannot add your own yet.
- **The six readiness lines and what makes each green, amber or red are fixed.**
- **A recorded decision is a snapshot.** It keeps how the releases stood at that moment and is not updated afterwards. Recording a decision changes nothing on the calendar.
- **A decision records a name you type.** The app does not check who typed it.

### Reports

- **Save as PDF uses your browser's print window.** The file name, paper size and margins are whatever you choose there.
- **The Excel files are snapshots.** They do not update when the schedule changes; export again.
- **The first Excel export or import takes a moment.** The part of the app that reads and writes Excel files is loaded only when you first use it.
- **Charts are in the PDF, not in the Excel file.** The workbook has the numbers behind them.

### DORA metrics

- **You record outcomes by hand.** The app cannot see your pipeline or your incidents. A figure is only as good as what was typed into "How it went".
- **A deployment is a completed Production release.** If a release is never marked Completed, it is never counted. If several changes ship in one release, they count as one.
- **Recovery is measured from when the release finished,** not from when the failure was noticed.
- **A release with no "Work began" is left out of lead time,** and a failure with no "Service restored" is left out of time to recovery. Both still count for frequency and failure rate.
- **Early figures jump around.** With one or two deployments, a single failure is a 50% or 100% failure rate. Give it a few weeks.
- **Weeks begin on Monday in UTC.** The current week appears once it has a deployment in it. The bar graph shows at most 24 weeks.
- **Earlier deployment history can only be loaded from a JSON file.** There is no spreadsheet import for it. Typing the four baseline figures is the simple alternative.
- **There are no industry benchmark bands.** The page compares you with your own baseline, not with "elite" or "high" performers.
- **Figures you type in as a baseline describe everything together.** They are not used when you look at one team or product; those compare against their own earlier deployments, if there are any.
- **A team with few deployments has jumpy figures.** One failure out of two is 50%.
- **Deployments loaded without a product** (older imported history) appear in the Compare table as "No product recorded" and count only in the collective view.
- **Lead time uses the middle value and time to recovery uses the average.** One very slow recovery can pull the average up a lot in a week with few failures.

### Time zones

- **Times are shown in your browser's time zone.** Two people in different zones see different clock times for the same release.
- **A whole-day release means your local day.** Someone in another time zone sees it cover a slightly different stretch of time, so a clash can appear for them and not for you.

### Display

- **The month view shows three items per day.** The rest are behind "+ more". A milestone flag counts as one of the three.
- **On a phone, the month and week views become a list.** Dragging is easiest on the timeline, on a larger screen.
- **A milestone's path is marked, not connected.** Releases get a heavy border and a number. No arrows are drawn between them.

### Sharing and integrations

- **The .ics file is a one-off copy.** It does not update when the schedule changes. Export it again.
- **There are no notifications.** Nobody is emailed or messaged about a conflict.
- **Nothing is connected to your delivery tools.** The app does not read from GitHub, Azure DevOps, Jira or ServiceNow.
