# Release Control Tower: user guide

This guide explains how to use the app, in plain terms, and is honest about what it cannot do. The same text opens inside the app from **User guide** in the header.

## What the app is for

Many teams ship software changes ("releases") into the same systems. Release Control Tower puts every team's releases on one calendar and warns you about clashes before they happen.

It only warns. It never stops you from saving a change. For each warning it suggests the next free time that breaks no rule.

## Quick start

1. Open the app. The first time, it loads made-up demo data for a fictional online shop. A banner at the top says so.
2. Look at the right-hand column. It lists every problem the app found (a "conflict").
3. Select **Show on calendar** on a conflict to jump to the releases involved.
4. Select one of the **Move to …** suggestions to try a fix. Nothing is saved yet: the app shows a preview.
5. Select **Keep change** to save the fix, or **Discard** to throw it away.
6. Select **Clear and start empty** in the banner when you are ready to load your own schedule with **Import**.

## Words used in this guide

| Word | Meaning |
| --- | --- |
| Release | One planned change to one product in one environment, with a begin time and a finish time. |
| Environment | Where a release goes: Dev, Staging/UAT, or Production. |
| Conflict | A problem the app found, such as two releases needing the same environment at once. |
| Window | A period with a special rule: a blackout or freeze (no releases), or a maintenance window (the only time some releases are allowed). |
| Booking | An environment reserved for something that is not a release, such as a week of testing. |
| Dependency | One release that cannot begin until another has finished. The app says the first release "waits for" the second. |
| Milestone | A dated goal, such as a go-live. Certain releases must be finished by then. |
| Spare time | How much later a release could finish before its milestone is missed. |
| Critical path | The releases with the least spare time. If one of them runs late, the milestone moves. |
| CAB | Change Advisory Board: the meeting that approves changes. |

## The screen

- **Header.** Undo, Import, Export .ics, CAB agenda, Milestones, DORA metrics, User guide, Load demo data, Clear all data. On smaller screens these are inside the menu button.
- **Toolbar.** Choose a view, filter to one team, and choose a milestone to show its path.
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

## The five rules

| Rule | The app warns when |
| --- | --- |
| Time overlap | Two releases touch the same product, or the same underlying system, at overlapping times. |
| Environment double-booking | Two things need the same environment at once: two releases, or a release and a booking. |
| Guardrail violation | A release falls inside a blackout or freeze. Or a Normal change to Production is not completely inside a maintenance window. |
| Dependency order | A release is scheduled before the release it waits for has finished. Also raised when releases wait on each other in a circle. |
| Incomplete change request | A Normal or Emergency change has no rollback plan or no test plan. |

Times that only touch do not clash. A release that finishes at 14:00 does not overlap one that begins at 14:00.

Each conflict has a severity: critical, high, medium, or low. Production problems rank highest.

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

## Release details

Select any strip to open its details.

- **Schedule:** title, product, environment, times, change class, status, and the milestone it must be finished for.
- **Change request:** five fields. A Normal or Emergency change needs a rollback plan and a test plan.
- **Dependencies:** the releases this one waits for. Remove a link, or add one from the list.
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

The page compares two periods:

- **Baseline:** the 12 weeks before releases were planned on a shared calendar.
- **Tracked:** the 12 weeks since.

What you see:

- **Four tiles.** Each shows the tracked figure, the baseline figure, and whether the change is better or worse and by how much.
- **A bar graph,** one bar per week for all 24 weeks. Choose which metric to chart with the buttons above it. Grey bars are baseline weeks and blue bars are tracked weeks. The dashed line is the baseline average. Hover a bar for its exact figure.
- **Two pie charts:** how deployments turned out in each period. Succeeded, failed but restored within four hours, or failed and took longer.
- **A table** of every weekly figure, under "Weekly figures as a table".

**Every number on this page is mock data.** It is invented to show what improvement looks like. See the limitations below.

## Bringing in your own schedule

1. Select **Import**, then **Download CSV template**.
2. Fill in one row per release. Required columns: `title`, `team`, `product`, `environment`, `start`, `end`.
3. Choose your file. The app matches columns by name. Correct any it got wrong.
4. Review the result. Rows with a problem are listed with the row number and the exact reason. Good rows are still imported.
5. Choose **Add to current data** or **Replace current data**, then import.

| Column | What to put in it |
| --- | --- |
| `environment` | `dev`, `staging`, `uat`, `qa`, `prod`, `production`, and similar. |
| `start`, `end` | `2026-03-10T14:00Z`, or `2026-03-10 09:00` in your own time zone, or `2026-03-10` for a whole day. |
| `change_class` | `standard`, `normal` (used when blank), or `emergency`. |
| `depends_on` | The IDs or titles of releases that must finish first, separated by `;`. |
| `config_items` | The systems the release touches, separated by `;`. |
| `milestone` | The name of the milestone this release must be finished for. |
| `milestone_due` | When that milestone is due. Needed on at least one row for a new milestone. A plain date means the end of that day. |

The **JSON template** shows the full format, including windows, bookings and milestones. A JSON file is the only way to load windows and bookings.

## Getting the schedule out

- **Export .ics** downloads a calendar file for all teams or one team. Open it in Outlook, Google Calendar or Apple Calendar. It contains the releases, the windows and the milestone due dates.
- **CAB agenda** and **User guide** both have a print button.

## Keyboard and accessibility

- Every control and every strip can be reached with Tab. Enter opens a strip's details.
- Alt + Left or Right moves a strip on the timeline by 30 minutes. Add Shift for a day.
- Escape closes any dialog or menu and puts focus back where it was.
- Nothing is shown by colour alone. Change class uses a pattern, status uses words, and the critical path uses numbers.

## Limitations

These are the things the app does not do, or does only roughly. Knowing them will stop you trusting a number further than it deserves.

### Your data

- **It lives in this browser only.** There are no accounts and nothing is sent to a server. A colleague cannot see your schedule, and another browser or computer will not have it.
- **Clearing your browser's site data deletes it.** There is no backup. Keep the file you imported.
- **Undo is short-lived.** It remembers up to 50 changes and forgets them when you reload the page.
- **The demo data moves.** It is rebuilt around the current week each time you load it.

### What you can and cannot edit

- **New releases come from Import only.** You can edit, move and link releases on screen, but not create or delete one.
- **Windows, bookings, teams, products and environments come from Import only.** Windows and bookings need a JSON file.
- **There are exactly three kinds of environment:** Dev, Staging/UAT and Production.
- **Whole-day releases cannot be dragged on the timeline.** Edit their dates in the release details. Completed and cancelled releases cannot be dragged in the month and week views.

### Conflicts and suggestions

- **The app warns; it never blocks.** You can save a schedule full of conflicts.
- **Suggestions look 28 days ahead**, in 30-minute steps, and offer at most three slots, each about a day apart. If nothing is free in that time, it says so.
- **A suggestion only moves the one release.** It will not rearrange several releases to make room.
- **Emergency changes are allowed inside windows** with a medium-severity warning, because the app assumes someone signs them off.

### Milestones, spare time and the critical path

- **Spare time counts every hour of the day and night.** It does not know about working hours, weekends or holidays. "2 days" means 48 hours on the clock.
- **Usable spare time checks only the release you are looking at.** It finds the latest slot that release could move to without breaking a rule. It does not check whether the releases waiting for it would then land in a blackout, a freeze or a booked environment. Use What-if to test a real move.
- **Usable spare time looks at most 28 days ahead.**
- **Only the release details show usable spare time.** The Milestones table, the calendar markings and the CAB agenda show plain spare time.
- **Durations are fixed.** The sums assume every release takes exactly as long as scheduled.
- **A dependency means one thing:** B cannot begin until A has finished. There is no "begin together" and no built-in waiting time between them.
- **A release can be assigned to one milestone.** It can still sit on the path of several, by being something their releases wait for.
- **Shared systems are not part of the critical path.** If two releases touch related systems but neither waits for the other, the ripple effect lists them, but the milestone sums ignore them.
- **"Tight" is fixed at less than one day.** You cannot change that threshold.
- **A milestone with a circular dependency cannot be calculated** until the circle is removed.

### DORA metrics

- **The DORA page shows mock data only.** It is invented sample history. It is not worked out from your schedule, and it does not change when you edit, import or clear releases.
- **You cannot load your own deployment history yet.** The sums are real and tested, but there is no import for them.
- **The periods are fixed:** 12 baseline weeks and 12 tracked weeks, ending with last week. Weeks begin on Monday in UTC.
- **There are no industry benchmark bands.** The page compares you with your own baseline, not with "elite" or "high" performers.
- **It is one figure for the whole organisation.** There is no breakdown by team or product.
- **Lead time uses the middle value and MTTR uses the average.** One very slow recovery can pull MTTR up a lot in a week with few failures.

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
