# Walkthrough: using Release Control Tower from top to bottom

This is a guided tour of the whole tool, in the order a release manager would use it. Every step tells you what to click, shows what you should see, and explains why it matters in the job.

- **Time:** about an hour and a quarter if you follow along in the app.
- **You need:** the app open on its demo data. The pictures were taken on the demo with the date fixed at 7 October 2026, so your dates will differ but the screens will match.
- **Prefer to watch?** [walkthrough/walkthrough.mp4](walkthrough/walkthrough.mp4) is the same tour as a captioned screen recording with no sound.
- **Reference:** the [User guide](USER-GUIDE.md) has every detail and a full list of what the tool cannot do.

Each step ends with **In an interview**: one sentence that says what you do as a release manager, in your own voice, with the tool as your evidence.

There are three ways in: the **Index** (find a task), the **Contents** (every step in order), and the **Video index** (where each step is in the recording).

## Index

| Looking for | Step |
| --- | --- |
| Attention list: clear a line | [6. Deal with a line, and watch it clear](#6-deal-with-a-line-and-watch-it-clear) |
| Attention list: read it | [5. Start the day with what needs attention](#5-start-the-day-with-what-needs-attention) |
| Backup: keep data in a folder | [51. Keep your data in a folder](#51-keep-your-data-in-a-folder) |
| Backup: restore it | [53. Restore the backup](#53-restore-the-backup) |
| Baseline for DORA | [43. Set the DORA baseline](#43-set-the-dora-baseline) |
| Booking: add one | [28. Book a shared environment](#28-book-a-shared-environment) |
| Booking: see what it clashes with | [32. See the booking, and what it now clashes with](#32-see-the-booking-and-what-it-now-clashes-with) |
| CAB agenda | [38. Print the CAB agenda](#38-print-the-cab-agenda) |
| Calendar file for Outlook or Google | [48. Send the calendar to Outlook or Google Calendar](#48-send-the-calendar-to-outlook-or-google-calendar) |
| Change request | [10. Fill in the change request](#10-fill-in-the-change-request) |
| Conflict: read one | [7. Read a conflict](#7-read-a-conflict) |
| Conflict: try a fix first (What-if) | [8. Try a fix before you keep it](#8-try-a-fix-before-you-keep-it) |
| Critical path | [20. Show the path on the calendar](#20-show-the-path-on-the-calendar) |
| Data: where it is kept, and going live | [50. Go live and choose where your data lives](#50-go-live-and-choose-where-your-data-lives) |
| Delete a release | [16. Delete a release](#16-delete-a-release) |
| Dependencies between releases | [14. Say what it waits for, and what it touches](#14-say-what-it-waits-for-and-what-it-touches) |
| Deployment not on the calendar (hotfix) | [44. Record a deployment that was not on the calendar](#44-record-a-deployment-that-was-not-on-the-calendar) |
| Deployment strategy | [12. Choose how it is deployed, and note a feature flag](#12-choose-how-it-is-deployed-and-note-a-feature-flag) |
| DORA metrics: by team, PDF and Excel | [42. Compare teams, and export the report](#42-compare-teams-and-export-the-report) |
| DORA metrics: read them | [41. Read the DORA metrics](#41-read-the-dora-metrics) |
| Environments view | [3. See who has each environment](#3-see-who-has-each-environment) |
| Ephemeral environment: for everyone | [24. Say which environments are shared and which are ephemeral](#24-say-which-environments-are-shared-and-which-are-ephemeral) |
| Ephemeral environment: for one release | [25. Mark one release as using its own temporary environment](#25-mark-one-release-as-using-its-own-temporary-environment) |
| Ephemeral environment: what the view shows | [26. Check the Environments view afterwards](#26-check-the-environments-view-afterwards) |
| Feature flag: note it | [12. Choose how it is deployed, and note a feature flag](#12-choose-how-it-is-deployed-and-note-a-feature-flag) |
| Feature flag: where it shows | [15. See the strategy and the feature flag where decisions are made](#15-see-the-strategy-and-the-feature-flag-where-decisions-are-made) |
| Folder changed outside the app | [52. When a file is changed outside the app](#52-when-a-file-is-changed-outside-the-app) |
| Gates: decide them | [30. Decide the release gates](#30-decide-the-release-gates) |
| Gates: record results on a release | [13. Pass the release gates](#13-pass-the-release-gates) |
| Go/no-go decision | [37. Hold the readiness review](#37-hold-the-readiness-review) |
| Import a schedule: file and columns | [45. Import a schedule: choose the file and match the columns](#45-import-a-schedule-choose-the-file-and-match-the-columns) |
| Import a schedule: review and rejected rows | [46. Import a schedule: review, then import](#46-import-a-schedule-review-then-import) |
| Maintenance window, blackout, freeze | [27. Add a repeating maintenance window](#27-add-a-repeating-maintenance-window) |
| Milestone: add one | [19. Add a milestone of your own](#19-add-a-milestone-of-your-own) |
| Milestones: read them | [18. Open the milestones](#18-open-the-milestones) |
| New release | [9. Add a release](#9-add-a-release) |
| Outcome of a release | [39. Record how a release went](#39-record-how-a-release-went) |
| Post-release review | [40. Hold the post-release review](#40-hold-the-postrelease-review) |
| Products and teams: add | [22. Add a team and a product](#22-add-a-team-and-a-product) |
| Products and teams: rename, move, remove | [23. Rename, move or remove a team or product](#23-rename-move-or-remove-a-team-or-product) |
| Readiness review | [37. Hold the readiness review](#37-hold-the-readiness-review) |
| Screen: what is where | [1. Open the app and read the screen](#1-open-the-app-and-read-the-screen) |
| ServiceNow results | [36. UAT results, way 3: import from ServiceNow or another system](#36-uat-results-way-3-import-from-servicenow-or-another-system) |
| Spare time | [21. See how much spare time is really usable](#21-see-how-much-spare-time-is-really-usable) |
| Systems releases touch | [29. List the systems releases touch](#29-list-the-systems-releases-touch) |
| Team filter | [4. Narrow it to one team](#4-narrow-it-to-one-team) |
| Timeline by team | [2. See it by team](#2-see-it-by-team) |
| UAT results: Excel form for testers | [35. UAT results, way 2: send testers an Excel form](#35-uat-results-way-2-send-testers-an-excel-form) |
| UAT results: from another system | [36. UAT results, way 3: import from ServiceNow or another system](#36-uat-results-way-3-import-from-servicenow-or-another-system) |
| UAT results: type one in | [34. UAT results, way 1: type one in](#34-uat-results-way-1-type-one-in) |
| UAT: on one release | [11. Record user acceptance testing](#11-record-user-acceptance-testing) |
| UAT: the round page | [33. Run a UAT round](#33-run-a-uat-round) |
| Undo | [17. Undo the deletion](#17-undo-the-deletion) |
| Undo an import | [47. Check the import, and undo it if it is wrong](#47-check-the-import-and-undo-it-if-it-is-wrong) |
| User guide inside the app | [49. Find the user guide](#49-find-the-user-guide) |
| Working hours for spare time | [31. Count spare time in working hours](#31-count-spare-time-in-working-hours) |

## Video index

The video is 7:07 long. Each step starts at the time shown. The file also carries these as chapters, so a player with a chapter list (VLC: Playback, Chapter) can jump straight to one.

| Time | Step |
| --- | --- |
| 0:00 | [1. Open the app and read the screen](#1-open-the-app-and-read-the-screen) |
| 0:05 | [2. See it by team](#2-see-it-by-team) |
| 0:11 | [3. See who has each environment](#3-see-who-has-each-environment) |
| 0:16 | [4. Narrow it to one team](#4-narrow-it-to-one-team) |
| 0:25 | [5. Start the day with what needs attention](#5-start-the-day-with-what-needs-attention) |
| 0:30 | [6. Deal with a line, and watch it clear](#6-deal-with-a-line-and-watch-it-clear) |
| 0:40 | [7. Read a conflict](#7-read-a-conflict) |
| 0:45 | [8. Try a fix before you keep it](#8-try-a-fix-before-you-keep-it) |
| 0:53 | [9. Add a release](#9-add-a-release) |
| 1:06 | [10. Fill in the change request](#10-fill-in-the-change-request) |
| 1:14 | [11. Record user acceptance testing](#11-record-user-acceptance-testing) |
| 1:25 | [12. Choose how it is deployed, and note a feature flag](#12-choose-how-it-is-deployed-and-note-a-feature-flag) |
| 1:33 | [13. Pass the release gates](#13-pass-the-release-gates) |
| 1:40 | [14. Say what it waits for, and what it touches](#14-say-what-it-waits-for-and-what-it-touches) |
| 1:50 | [15. See the strategy and the feature flag where decisions are made](#15-see-the-strategy-and-the-feature-flag-where-decisions-are-made) |
| 1:56 | [16. Delete a release](#16-delete-a-release) |
| 2:03 | [17. Undo the deletion](#17-undo-the-deletion) |
| 2:10 | [18. Open the milestones](#18-open-the-milestones) |
| 2:15 | [19. Add a milestone of your own](#19-add-a-milestone-of-your-own) |
| 2:23 | [20. Show the path on the calendar](#20-show-the-path-on-the-calendar) |
| 2:30 | [21. See how much spare time is really usable](#21-see-how-much-spare-time-is-really-usable) |
| 2:37 | [22. Add a team and a product](#22-add-a-team-and-a-product) |
| 2:49 | [23. Rename, move or remove a team or product](#23-rename-move-or-remove-a-team-or-product) |
| 2:58 | [24. Say which environments are shared and which are ephemeral](#24-say-which-environments-are-shared-and-which-are-ephemeral) |
| 3:06 | [25. Mark one release as using its own temporary environment](#25-mark-one-release-as-using-its-own-temporary-environment) |
| 3:16 | [26. Check the Environments view afterwards](#26-check-the-environments-view-afterwards) |
| 3:22 | [27. Add a repeating maintenance window](#27-add-a-repeating-maintenance-window) |
| 3:36 | [28. Book a shared environment](#28-book-a-shared-environment) |
| 3:48 | [29. List the systems releases touch](#29-list-the-systems-releases-touch) |
| 3:57 | [30. Decide the release gates](#30-decide-the-release-gates) |
| 4:06 | [31. Count spare time in working hours](#31-count-spare-time-in-working-hours) |
| 4:14 | [32. See the booking, and what it now clashes with](#32-see-the-booking-and-what-it-now-clashes-with) |
| 4:20 | [33. Run a UAT round](#33-run-a-uat-round) |
| 4:27 | [34. UAT results, way 1: type one in](#34-uat-results-way-1-type-one-in) |
| 4:33 | [35. UAT results, way 2: send testers an Excel form](#35-uat-results-way-2-send-testers-an-excel-form) |
| 4:40 | [36. UAT results, way 3: import from ServiceNow or another system](#36-uat-results-way-3-import-from-servicenow-or-another-system) |
| 4:47 | [37. Hold the readiness review](#37-hold-the-readiness-review) |
| 4:56 | [38. Print the CAB agenda](#38-print-the-cab-agenda) |
| 5:05 | [39. Record how a release went](#39-record-how-a-release-went) |
| 5:14 | [40. Hold the post-release review](#40-hold-the-postrelease-review) |
| 5:22 | [41. Read the DORA metrics](#41-read-the-dora-metrics) |
| 5:28 | [42. Compare teams, and export the report](#42-compare-teams-and-export-the-report) |
| 5:32 | [43. Set the DORA baseline](#43-set-the-dora-baseline) |
| 5:45 | [44. Record a deployment that was not on the calendar](#44-record-a-deployment-that-was-not-on-the-calendar) |
| 6:04 | [45. Import a schedule: choose the file and match the columns](#45-import-a-schedule-choose-the-file-and-match-the-columns) |
| 6:12 | [46. Import a schedule: review, then import](#46-import-a-schedule-review-then-import) |
| 6:19 | [47. Check the import, and undo it if it is wrong](#47-check-the-import-and-undo-it-if-it-is-wrong) |
| 6:26 | [48. Send the calendar to Outlook or Google Calendar](#48-send-the-calendar-to-outlook-or-google-calendar) |
| 6:33 | [49. Find the user guide](#49-find-the-user-guide) |
| 6:39 | [50. Go live and choose where your data lives](#50-go-live-and-choose-where-your-data-lives) |
| 6:46 | [51. Keep your data in a folder](#51-keep-your-data-in-a-folder) |
| 6:52 | [52. When a file is changed outside the app](#52-when-a-file-is-changed-outside-the-app) |
| 6:57 | [53. Restore the backup](#53-restore-the-backup) |

## Contents

- **Part 1. The calendar**
  - [1. Open the app and read the screen](#1-open-the-app-and-read-the-screen)
  - [2. See it by team](#2-see-it-by-team)
  - [3. See who has each environment](#3-see-who-has-each-environment)
  - [4. Narrow it to one team](#4-narrow-it-to-one-team)
- **Part 2. Finding and fixing problems**
  - [5. Start the day with what needs attention](#5-start-the-day-with-what-needs-attention)
  - [6. Deal with a line, and watch it clear](#6-deal-with-a-line-and-watch-it-clear)
  - [7. Read a conflict](#7-read-a-conflict)
  - [8. Try a fix before you keep it](#8-try-a-fix-before-you-keep-it)
- **Part 3. One release, in detail**
  - [9. Add a release](#9-add-a-release)
  - [10. Fill in the change request](#10-fill-in-the-change-request)
  - [11. Record user acceptance testing](#11-record-user-acceptance-testing)
  - [12. Choose how it is deployed, and note a feature flag](#12-choose-how-it-is-deployed-and-note-a-feature-flag)
  - [13. Pass the release gates](#13-pass-the-release-gates)
  - [14. Say what it waits for, and what it touches](#14-say-what-it-waits-for-and-what-it-touches)
  - [15. See the strategy and the feature flag where decisions are made](#15-see-the-strategy-and-the-feature-flag-where-decisions-are-made)
  - [16. Delete a release](#16-delete-a-release)
  - [17. Undo the deletion](#17-undo-the-deletion)
- **Part 4. Milestones and the critical path**
  - [18. Open the milestones](#18-open-the-milestones)
  - [19. Add a milestone of your own](#19-add-a-milestone-of-your-own)
  - [20. Show the path on the calendar](#20-show-the-path-on-the-calendar)
  - [21. See how much spare time is really usable](#21-see-how-much-spare-time-is-really-usable)
- **Part 5. Setting up the rules**
  - [22. Add a team and a product](#22-add-a-team-and-a-product)
  - [23. Rename, move or remove a team or product](#23-rename-move-or-remove-a-team-or-product)
  - [24. Say which environments are shared and which are ephemeral](#24-say-which-environments-are-shared-and-which-are-ephemeral)
  - [25. Mark one release as using its own temporary environment](#25-mark-one-release-as-using-its-own-temporary-environment)
  - [26. Check the Environments view afterwards](#26-check-the-environments-view-afterwards)
  - [27. Add a repeating maintenance window](#27-add-a-repeating-maintenance-window)
  - [28. Book a shared environment](#28-book-a-shared-environment)
  - [29. List the systems releases touch](#29-list-the-systems-releases-touch)
  - [30. Decide the release gates](#30-decide-the-release-gates)
  - [31. Count spare time in working hours](#31-count-spare-time-in-working-hours)
  - [32. See the booking, and what it now clashes with](#32-see-the-booking-and-what-it-now-clashes-with)
- **Part 6. Before the release: UAT, readiness and the CAB**
  - [33. Run a UAT round](#33-run-a-uat-round)
  - [34. UAT results, way 1: type one in](#34-uat-results-way-1-type-one-in)
  - [35. UAT results, way 2: send testers an Excel form](#35-uat-results-way-2-send-testers-an-excel-form)
  - [36. UAT results, way 3: import from ServiceNow or another system](#36-uat-results-way-3-import-from-servicenow-or-another-system)
  - [37. Hold the readiness review](#37-hold-the-readiness-review)
  - [38. Print the CAB agenda](#38-print-the-cab-agenda)
- **Part 7. After the release: measuring it**
  - [39. Record how a release went](#39-record-how-a-release-went)
  - [40. Hold the post-release review](#40-hold-the-postrelease-review)
  - [41. Read the DORA metrics](#41-read-the-dora-metrics)
  - [42. Compare teams, and export the report](#42-compare-teams-and-export-the-report)
  - [43. Set the DORA baseline](#43-set-the-dora-baseline)
  - [44. Record a deployment that was not on the calendar](#44-record-a-deployment-that-was-not-on-the-calendar)
- **Part 8. Using it for real**
  - [45. Import a schedule: choose the file and match the columns](#45-import-a-schedule-choose-the-file-and-match-the-columns)
  - [46. Import a schedule: review, then import](#46-import-a-schedule-review-then-import)
  - [47. Check the import, and undo it if it is wrong](#47-check-the-import-and-undo-it-if-it-is-wrong)
  - [48. Send the calendar to Outlook or Google Calendar](#48-send-the-calendar-to-outlook-or-google-calendar)
  - [49. Find the user guide](#49-find-the-user-guide)
  - [50. Go live and choose where your data lives](#50-go-live-and-choose-where-your-data-lives)
  - [51. Keep your data in a folder](#51-keep-your-data-in-a-folder)
  - [52. When a file is changed outside the app](#52-when-a-file-is-changed-outside-the-app)
  - [53. Restore the backup](#53-restore-the-backup)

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

### 6. Deal with a line, and watch it clear

**Do this**

1. On the **Overdue** line for “Identity Service 2.3 → Staging/UAT”, select **Open release**.
2. The line says its finish time has passed and it is still marked Planned.
3. Set **Status** to **Completed** if it ran, or **Cancelled** if it did not.
4. Select **Preview impact**, then **Save changes**.
5. Look at the line again: the count has dropped by one and “overdue” reads 0.

![Deal with a line, and watch it clear](walkthrough/06-attention-fix.png)

**What you are looking at**

- The release details open straight from the line. You do not have to find the release on the calendar.
- Each kind of line is cleared by doing the thing it names: record the outcome, record the review, fix what is not ready, or re-plan the milestone.
- A **Late** or **Tight** line has **Open milestones** instead, which opens the milestone list.
- When nothing is left, the line reads “nothing overdue, and nothing in the next 7 days that is not ready”.

**Why a release manager cares.** An exceptions list is only useful if clearing an item is one click away and the list updates by itself. Otherwise people stop trusting it and go back to scanning the whole calendar.

> **In an interview:** “My morning routine is to clear the overdue list first: every release that ran gets its outcome recorded the same day, so the metrics and the reviews are never built on stale data.”

### 7. Read a conflict

**Do this**

1. Look at the top entry in the right-hand column.
2. Read its label (which check), its severity, and the sentence explaining it.
3. Select **Show on calendar** to jump to the releases involved.

![Read a conflict](walkthrough/07-conflicts.png)

**What you are looking at**

- **Guardrail violation, Critical:** a release falls inside a freeze.
- Under **Suggested**, up to three **Move to…** buttons: slots that clear every time-based check.
- The eight checks are: time overlap, environment double-booking, guardrail, dependency order, incomplete change request, UAT not signed off, release gate not passed, post-release review due.

**Why a release manager cares.** Blackouts and freezes exist to protect the business at risky moments, such as a financial close or an app-store review. A release inside one is the most serious thing the calendar can show.

> **In an interview:** “Guardrails like freezes and blackouts are on the calendar itself, so a risky date is flagged the moment someone picks it.”

### 8. Try a fix before you keep it

**Do this**

1. Find the **Time overlap** conflict for Checkout Web.
2. Select its first **Move to…** suggestion.
3. Read the **What-if** box that appears above the calendar.
4. Select **Keep change** to save, or **Discard** to throw it away.

![Try a fix before you keep it](walkthrough/08-whatif.png)

**What you are looking at**

- **New conflicts** the move would cause, and conflicts it would **resolve**.
- **Ripple effect:** other releases affected further down the line.
- Nothing is saved until you choose **Keep change**. **Undo** reverses it afterwards.

**Why a release manager cares.** Moving one release can break three others. Seeing the effect first is the difference between fixing a problem and moving it.

> **In an interview:** “Before I move any release I look at the ripple effect, so I never fix one team’s problem by creating another’s.”

## Part 3. One release, in detail

Select any strip to open its details. This is where a release is planned and, later, where you record how it went.

### 9. Add a release

**Do this**

1. Select **New release** in the toolbar.
2. Type a title. Choose a team and product, or choose **New team…** and type names.
3. Choose the environment, the change class, and when it begins and finishes.
4. Select **Add release**.

![Add a release](walkthrough/09-new-release.png)

**What you are looking at**

- A short form. Teams, products and environments that do not exist yet are created for you.
- The release appears on the calendar and its details open.

**Why a release manager cares.** A change calendar is only as good as how easy it is to get a change onto it. If adding one takes a minute, teams will do it.

> **In an interview:** “I keep the process lightweight: one short form puts a change on the calendar, so teams adopt it instead of working around it.”

### 10. Fill in the change request

**Do this**

1. In the release details, scroll to **Change request**.
2. Fill in the five fields.
3. A Normal or Emergency change is flagged until it has a **rollback plan** and a **test plan**.

![Fill in the change request](walkthrough/10-rfc.png)

**What you are looking at**

- Description, Impact and risk, Implementation plan, Rollback plan, Test plan.
- A yellow note and “(required)” while a plan is missing.
- At the top, the list of this release’s current problems.

**Why a release manager cares.** These five fields are the minimum a Change Advisory Board needs to approve a change. The rollback plan matters most: it is what you do when the change fails.

> **In an interview:** “My request-for-change template has five fields: description, impact and risk, implementation plan, rollback plan and test plan. No rollback plan, no approval.”

### 11. Record user acceptance testing

**Do this**

1. Scroll to **User acceptance testing (UAT)**.
2. Select **Add a journey** and type what the user does, such as “Earn points on an order”.
3. Fill in the tester and the result. Add more journeys the same way.
4. When the results are in, fill in **Signed off by**.

![Record user acceptance testing](walkthrough/11-uat-release.png)

**What you are looking at**

- A status box: Nothing recorded, Still to run, Failed, Passed not signed off, or Signed off.
- One block per journey: tester, result, date, reference, notes.
- A tick box for a release that does not need UAT.

**Why a release manager cares.** UAT must test what real users do, not what developers unit-tested. A Normal change to Production without signed-off UAT carries a warning. It is a warning, not a block.

> **In an interview:** “I work with product owners so UAT scripts follow real user journeys, and I make sign-off a visible gate with clear go/no-go criteria.”

### 12. Choose how it is deployed, and note a feature flag

**Do this**

1. Under **Schedule**, choose **How it is deployed**. Read the line under it: it says what the choice means.
2. If the change has one, tick **It is behind a feature flag**. You can type the flag’s name.
3. Leave the tick blank if there is no flag. Nothing is flagged for that.

![Choose how it is deployed, and note a feature flag](walkthrough/12-strategy.png)

**What you are looking at**

- Four strategies: all at once, rolling, blue/green, canary.
- A feature flag is a separate tick, because it goes with any strategy.
- The app notes that a flag is used. It does not switch the flag on or off.
- Both appear on the CAB agenda and the readiness review, for example “Blue/green, behind a feature flag (loyalty-points)”.

**Why a release manager cares.** Blue/green, canary and feature flags make a failure small and quick to undo, which is safer than relying on a rollback. A flag separates deploying the code from releasing the feature, so the risky moment can be chosen.

> **In an interview:** “I reduce risk at the deployment level with feature flags, blue/green and canary releases, so a bad change is switched off in seconds instead of rolled back.”

### 13. Pass the release gates

**Do this**

1. Scroll to **Release gates**.
2. For each gate choose the result, and type where the evidence is.

![Pass the release gates](walkthrough/13-gates.png)

**What you are looking at**

- Three gates in the demo: Accessibility, Data privacy, Security scan. Gates are defined once under **Set up → Gates**.
- A gate that is not passed or waived shows as a warning. It never stops the release.

**Why a release manager cares.** Gates turn legal and security obligations into evidence you can point to, instead of something everyone assumes someone else checked.

> **In an interview:** “I make accessibility, privacy and security scans required evidence before any go/no-go.”

### 14. Say what it waits for, and what it touches

**Do this**

1. Scroll to **Dependencies**.
2. Use **Add a release this one waits for** to choose a release that must finish first.
3. Under **Systems it touches**, tick the systems this release changes.
4. Select **Preview impact**, then **Save changes**.

![Say what it waits for, and what it touches](walkthrough/14-dependencies.png)

**What you are looking at**

- “Waits for” links, each with a Remove button.
- A tick list of systems, such as Orders Database.
- Saving is two steps on purpose: you always see the effect before it is stored.

**Why a release manager cares.** Dependencies are how one late release delays another. Shared systems are how two unrelated teams break each other: both changing the same database at once.

> **In an interview:** “I map dependencies between releases and the systems they share, because most deployment collisions come from two teams touching the same thing.”

### 15. See the strategy and the feature flag where decisions are made

**Do this**

1. Select **Readiness** in the header.
2. Find “Loyalty API 1.0 → Production”, the release you just saved.
3. Read its **Deployment** line.
4. Select **Back to calendar**.

![See the strategy and the feature flag where decisions are made](walkthrough/15-flag-shown.png)

**What you are looking at**

- **Deployment: Blue/green, behind a feature flag (loyalty-points)**, marked Ready.
- A release with a flag ticked but no strategy reads “Behind a feature flag; strategy not recorded” and is marked Check.
- A release with neither reads “Strategy not recorded”.
- The same words appear on the **CAB agenda**, on the line that begins “Deployment:”.
- On the calendar, the strip’s spoken description adds “behind a feature flag”.

**Why a release manager cares.** The people approving a change need to know how it can be undone. “Behind a flag” tells them the feature can be switched off in seconds without another deployment, which changes how much risk they are accepting.

> **In an interview:** “On every change I can tell the CAB how it will be deployed and how it will be undone: switched back, rolled back, or flagged off.”

### 16. Delete a release

**Do this**

1. Open the release. Here, select **Open release** beside “Loyalty API 1.0 → Production”. From the calendar you would select its strip.
2. Scroll to the very bottom of the release details.
3. Select **Delete release**, the red button on the right.
4. There is no second question. The details close and the release is gone from every view.

![Delete a release](walkthrough/16-delete.png)

**What you are looking at**

- The red **Delete release** button, apart from the others so it is not hit by accident.
- Deleting takes with it the change request, the UAT journeys, and its links to other releases.
- Any milestone it was on is worked out again without it.
- For a release that was called off, set **Status** to **Cancelled** instead: it stays on record and stops being checked.
- For a release that ran, never delete it: set **Status** to **Completed**, or it drops out of the DORA metrics.

**Why a release manager cares.** A calendar fills up with entries made by mistake or duplicated in an import. Removing them keeps the conflict list about real work. But deleting a real release erases history, so cancelled and completed are statuses, not deletions.

> **In an interview:** “I delete only what was entered in error. Anything that was really planned is cancelled or completed, so the record of what happened stays intact.”

### 17. Undo the deletion

**Do this**

1. Read the **Last change** line above the calendar. It names the release that was deleted.
2. Select **Undo**, on that line or in the header.
3. The release is back, with its change request, UAT journeys and links.

![Undo the deletion](walkthrough/17-delete-undo.png)

**What you are looking at**

- “Last change: Delete …” with an **Undo** button.
- The conflict count has changed, because the deleted release is no longer checked.
- Undo steps back through every change made since the page was loaded, newest first.
- After the page is reloaded there is nothing to undo. Take a backup with **Download all data** before a big clean-up.

**Why a release manager cares.** A delete button with no undo makes people afraid to tidy up. One step back is what makes it safe.

> **In an interview:** “Every destructive action in my process has a way back, whether that is an undo, a rollback plan or a restore.”

## Part 4. Milestones and the critical path

A milestone is a promise with a date, such as a go-live. The app works out which releases it depends on and which of them have no room to slip.

### 18. Open the milestones

**Do this**

1. Select **Milestones** in the header.
2. Read the first one: its status, its due date, and the table of releases.
3. Numbered rows are the **critical path**.

![Open the milestones](walkthrough/18-milestones.png)

**What you are looking at**

- **Tight:** it finishes on time with less than a day to spare.
- Three production releases numbered 1, 2, 3 with 2 hours of spare time each.
- Earlier staging releases with 12 days of spare time: they have room.

**Why a release manager cares.** The critical path is the chain where any delay moves the finish date. It tells you where to spend your attention, and where you can relax.

> **In an interview:** “For every go-live I know the critical path: the few releases with no slack, which are the only ones that can make us late.”

### 19. Add a milestone of your own

**Do this**

1. Still in **Milestones**, scroll to **Add a milestone**.
2. Type a **Name** and choose when it is **Due**.
3. Select **Add milestone**.
4. To tie a release to it, open the release and choose it under **Milestone this must be finished for**.
5. Use **Edit** to change its name or date, and **Delete** to remove it.

![Add a milestone of your own](walkthrough/19-milestone-add.png)

**What you are looking at**

- A new milestone reads **Nothing assigned** until a release is tied to it.
- Once releases are tied to it, the app adds everything they wait for and works out the critical path.
- If its releases wait for each other in a circle, it reads **Cannot be planned** and names the circle.

**Why a release manager cares.** A go-live date is a promise to the business. Writing it down as a milestone is what lets the calendar tell you, weeks ahead, whether the promise is still safe.

> **In an interview:** “Every business commitment gets a milestone with a date, and the releases it needs are tied to it, so I can show at any moment whether we are on track, tight or late.”

### 20. Show the path on the calendar

**Do this**

1. In the milestone’s box, select **Show on calendar**.
2. Select **Timeline by team**.
3. Releases on the path have a heavy border. Critical ones carry their number.

![Show the path on the calendar](walkthrough/20-path.png)

**What you are looking at**

- A dark flag with a diamond at the milestone’s due date.
- A dashed line down the timeline at that moment.
- Strips numbered 1, 2, 3 stacked against the deadline.

**Why a release manager cares.** A list of dates does not show risk. Seeing three back-to-back production releases pressed against a deadline does.

> **In an interview:** “I show leadership the path to a go-live on the calendar, so the risk is obvious without reading a status report.”

### 21. See how much spare time is really usable

**Do this**

1. In the toolbar, set **Show path to milestone** to “Mobile app marketing launch”.
2. Select the strip “Android App 7.3 → Production”.
3. Scroll to **Milestones and spare time**.

![See how much spare time is really usable](walkthrough/21-spare.png)

**What you are looking at**

- **Spare time: 5d 1h.** How much later it could finish before the milestone is missed.
- **Usable: 2d 7h.** A freeze for the mobile team takes the rest away.
- The yellow note names the rule that is in the way.

**Why a release manager cares.** Spare time on paper is not the same as spare time you can use. A freeze, a blackout or a booked environment can swallow most of it.

> **In an interview:** “I separate theoretical slack from usable slack, because a freeze window can turn five days of float into two.”

## Part 5. Setting up the rules

Set up holds everything around the releases: who owns what, how each environment is used, the windows, the bookings, the systems, the gates, and how spare time is counted.

### 22. Add a team and a product

**Do this**

1. Select **Set up** in the header. It opens on **Teams and products**.
2. Scroll to the bottom. Type a name under **New team** and select **Add team**.
3. Type a name under **New product**.
4. Choose the team under **Owned by**.
5. Select **Add product**.

![Add a team and a product](walkthrough/22-teams.png)

**What you are looking at**

- Every team as a box, with its products listed inside.
- The new team “Partnerships” with “Partner Portal” under it.
- You can also create a team and product while adding a release: choose **New team…** there.
- A name already in use is refused with “Another team already has that name.”

**Why a release manager cares.** The calendar is only as good as its list of who owns what. Teams and products are how every view is grouped and filtered, and how the DORA metrics are split.

> **In an interview:** “I keep one agreed list of teams and the products they own, because every report and every escalation depends on knowing who owns a change.”

### 23. Rename, move or remove a team or product

**Do this**

1. Select **Rename** next to a team. Type the new name and select **Save**.
2. Select **Change** next to a product to rename it or move it to another team.
3. Select **Remove** to delete a product that has no releases, or a team that has no products.

![Rename, move or remove a team or product](walkthrough/23-teams-rename.png)

**What you are looking at**

- The name changes everywhere at once: calendar, timeline, conflicts, CAB agenda and metrics.
- Every release, milestone and metric stays attached. Nothing is lost by renaming or moving.
- **Remove** is greyed out while something still depends on it. Hover over it and it says why: “Remove or move its products first” or “It still has releases”.
- **Undo** in the header takes back a rename or a removal.

**Why a release manager cares.** Teams get reorganised and products get renamed. If that means re-entering the schedule, the calendar dies at the first reorganisation.

> **In an interview:** “When teams are reorganised I move products between them in one place and the history follows, so the metrics stay comparable before and after.”

### 24. Say which environments are shared and which are ephemeral

**Do this**

1. Still in **Set up**, select **Environments**.
2. Read the three boxes: Dev, Staging/UAT and Production.
3. Leave the box unticked if every team shares that environment. This is how it starts.
4. Tick **Ephemeral** if every change gets its own temporary copy of it.
5. Untick it to go back to shared. Select **Done**.

![Say which environments are shared and which are ephemeral](walkthrough/24-env-setup.png)

**What you are looking at**

- Each environment with how many releases go there, and how many of those already use a temporary copy of their own.
- **Shared (unticked):** the app flags two releases, or a release and a booking, that want it at the same time.
- **Ephemeral (ticked):** a note appears: releases and bookings there are not checked for double-booking, and bookings still show on the Environments view.
- **Production** has no tick box. It is always shared, because there is one Production.
- This is a record of how you work. The app does not create or delete environments.

**Why a release manager cares.** Teams queuing for one staging environment is a classic bottleneck. Short-lived environments, one per change, remove the queue. The calendar should check for clashes only where an environment really is shared.

> **In an interview:** “Where teams keep colliding in a shared test environment I look at ephemeral environments, one per change, and I keep the calendar honest about which is which.”

### 25. Mark one release as using its own temporary environment

**Do this**

1. Use this when only some teams have ephemeral environments.
2. In the conflict column, find **Environment double-booking** for “Search Indexer 2.0 → Staging/UAT” and select the release’s name.
3. Under **Schedule**, tick **It uses its own temporary (ephemeral) environment**.
4. Select **Preview impact**, then **Save changes**.

![Mark one release as using its own temporary environment](walkthrough/25-env-release.png)

**What you are looking at**

- The conflict said Staging/UAT was double-booked: this release overlapped the QA Guild’s regression test cycle.
- The tick is offered only for Dev and Staging/UAT releases, and only while that environment is shared.
- After saving, the double-booking conflict is gone and the count drops by one.
- Every other check still applies to this release: time overlap, blackouts and freezes, dependency order, the change request.
- If the whole environment is set to ephemeral, the tick is replaced by a note saying so.

**Why a release manager cares.** A clash warning is only worth reading if it is true. A team testing in its own short-lived copy is not in anyone’s way, so warning about it trains people to ignore warnings.

> **In an interview:** “I keep the conflict list honest: if a team has its own ephemeral environment I record that, so the only double-booking warnings left are real ones.”

### 26. Check the Environments view afterwards

**Do this**

1. Select **Environments**.
2. Look at the Staging/UAT row around 15 October.
3. The grey dashed box is the QA Guild’s booking. It is still there.
4. The Search Indexer strip sits on top of it and is no longer red.

![Check the Environments view afterwards](walkthrough/26-env-view.png)

**What you are looking at**

- Bookings are always drawn on this view, on shared and ephemeral environments alike.
- Only the clash check changes: a release with its own copy is left out of it.
- An environment set to ephemeral in Set up shows the word **Ephemeral** under its name on the left.
- Bookings appear on this view only. Month, Week and Timeline by team show releases and windows.

**Why a release manager cares.** Hiding information to silence a warning is how things get missed. The booking stays visible so everyone can still see the test cycle is running; the tool just stops calling it a clash.

> **In an interview:** “I separate what is shown from what is flagged: people can always see who has an environment, and they are only warned when there is a real collision.”

### 27. Add a repeating maintenance window

**Do this**

1. Select **Set up**, then **Windows**.
2. Choose the kind, type a name, and set from and until.
3. Tick **Repeat every week** and say for how many weeks.
4. Select **Add … windows**.

![Add a repeating maintenance window](walkthrough/27-windows.png)

**What you are looking at**

- **Maintenance window:** the only time a Normal change to Production is allowed.
- **Blackout** and **Freeze:** times when no release may run.
- Each window in the list has **Change** and **Remove**. A series can be changed or removed together.

**Why a release manager cares.** Maintenance windows tell teams when they may change production. Blackouts tell them when they must not. Putting both on the calendar removes the need to ask.

> **In an interview:** “I publish maintenance windows and blackout periods on the change calendar, so teams self-serve instead of asking permission for every date.”

### 28. Book a shared environment

**Do this**

1. Still in **Set up**, select **Bookings**.
2. Under **Add a booking**, type what it is for in **What for** and who it is for in **Booked by**.
3. Choose the **Environment**.
4. Set **From** and **Until**.
5. Select **Add booking**.
6. To alter one later, select **Change** next to it, edit, and select **Save changes**. **Remove** deletes it.

![Book a shared environment](walkthrough/28-bookings.png)

**What you are looking at**

- The list of every booking: what for, who, which environment, and when.
- The new “Performance test” booking for Site Reliability on Staging/UAT.
- “It must end after it begins.” if the times are the wrong way round.
- Whole-day bookings (brought in by import) cannot be changed here; **Change** is greyed out and says so.
- A booking is not a release: it has no change request, no UAT and no gates. It only holds the environment.

**Why a release manager cares.** A test cycle needs the environment to stay still. Booking it makes that visible to every team before they schedule on top of it.

> **In an interview:** “I make test cycles first-class bookings on the calendar, so nobody deploys over a regression run by accident.”

### 29. List the systems releases touch

**Do this**

1. Still in **Set up**, select **Systems**.
2. Type a name under **New system**, for example a database or a service.
3. If it relies on another system, choose that under **Depends on**. Otherwise leave it at Nothing.
4. Select **Add system**.
5. Then, in a release’s details, tick it under **Systems it touches**.
6. **Change** renames a system or changes what it depends on. **Remove** deletes it.

![List the systems releases touch](walkthrough/29-systems.png)

**What you are looking at**

- Every system, and what each depends on.
- The new “Loyalty Database”.
- Two releases that touch the same system at the same time are flagged as a **Time overlap**, even when they are different products from different teams.
- So are two releases that touch systems where one depends on the other.
- When you try out a move, the ripple effect lists releases to systems that depend on the one you moved.
- **Remove** is greyed out while a release touches the system or another system depends on it.

**Why a release manager cares.** Two teams can break each other without touching the same product, for example by both changing a shared database. Listing systems is how the calendar sees that.

> **In an interview:** “I map releases to the systems they touch, so collisions on shared components show up even across teams that never talk.”

### 30. Decide the release gates

**Do this**

1. Still in **Set up**, select **Gates**.
2. On a new schedule the list is empty. Select **Add these three** for Accessibility, Data privacy and Security scan.
3. To add your own, type a **Gate name** and, under **What passing means**, one line saying what counts as a pass.
4. Select **Add gate**.
5. **Change** edits a gate. **Remove** deletes it.
6. Then record results on each release, under **Release gates** in the release details.

![Decide the release gates](walkthrough/30-gates-setup.png)

**What you are looking at**

- The gates every Normal change to Production is asked for, each with how many releases have a result recorded.
- A fourth gate, “Performance test”, just added.
- Adding a gate means every Normal change to Production that has not run yet now shows **Release gate not passed** until that gate is passed or waived. It is a warning and never stops a release.
- With no gates set up, no release is asked for any.
- Removing a gate removes the results recorded against it. **Undo** brings them back.
- Standard changes, and releases to Dev or Staging/UAT, are not asked for gates.

**Why a release manager cares.** Gates only work if they are the same for everyone and written down. Deciding them once, in one place, stops each team inventing its own bar.

> **In an interview:** “I agree the release gates once with security, privacy and accessibility leads, then every production change is held to the same evidence.”

### 31. Count spare time in working hours

**Do this**

1. Still in **Set up**, select **Working time**.
2. Tick **Count spare time in working hours only**.
3. Choose the working days and hours, then **Save working time**.

![Count spare time in working hours](walkthrough/31-working-time.png)

**What you are looking at**

- Days of the week and a begin and finish time.
- After saving, every spare-time figure reads like “2 working days 3h”.

**Why a release manager cares.** A release that finishes Friday evening with a milestone on Monday morning has 65 hours on the clock but about one hour that anyone is at work.

> **In an interview:** “I measure slack in working hours, not clock hours, because a weekend is not time a team can use.”

### 32. See the booking, and what it now clashes with

**Do this**

1. Select **Done** to close Set up, then select **Environments**.
2. Find the Staging/UAT row on 13 October.
3. The new grey dashed box is the “Performance test” booking.
4. Read the conflict column: any release that overlaps it on that shared environment is now listed as **Environment double-booking**.
5. Move the release with a **Move to…** suggestion, or change the booking’s times in Set up.

![See the booking, and what it now clashes with](walkthrough/32-bookings-view.png)

**What you are looking at**

- The booking drawn across the hours it holds the environment.
- Releases that overlap it turn red.
- Each conflict names both sides: the release and the booking, with who booked it.
- Two bookings that overlap each other are flagged too, with the advice to move one of them.
- A release marked as using its own temporary environment is not flagged.

**Why a release manager cares.** This is the collision the calendar exists to prevent: a deployment landing in the middle of someone else’s test run and invalidating a day of results.

> **In an interview:** “When a booking and a release collide I see it the moment either is entered, and I resolve it before the day, not during it.”

## Part 6. Before the release: UAT, readiness and the CAB

Three things happen before a change goes to production: users test it, the people responsible decide whether it is ready, and the Change Advisory Board reviews it.

### 33. Run a UAT round

**Do this**

1. Select **UAT** in the header.
2. Choose a round at the top: every release, one week, or one milestone.
3. Change a result straight from the list when one arrives by email.
4. Look at **Results still owed** at the bottom to see who to chase.

![Run a UAT round](walkthrough/33-uat.png)

**What you are looking at**

- Four totals: releases signed off, journeys passed, failed, still to run.
- Each release with its journeys and a status box.
- **Download form for testers** makes an Excel form. **Import results** reads it back. **Export summary to Excel** is for the official record.

**Why a release manager cares.** Collecting UAT results is chasing. One page that batches the releases going out together and lists who still owes a result turns that into a checklist.

> **In an interview:** “I batch UAT by release train and track every user journey to sign-off, so the go/no-go decision is based on evidence, not on who replied to an email.”

### 34. UAT results, way 1: type one in

**Do this**

1. Use this when a result reaches you by email or in conversation.
2. On the **UAT** page, find the release’s box and the journey’s row.
3. Choose the result in the **Result** drop-down on that row: Pass, Fail, Blocked or Not run.
4. It is saved at once. There is no save button.
5. For the tester, date, reference or notes, select **Open release** on that box and fill them in under **User acceptance testing (UAT)**.

![UAT results, way 1: type one in](walkthrough/34-uat-typed.png)

**What you are looking at**

- One box per release in the round, with its journeys listed.
- A drop-down on every row.
- The totals at the top change as soon as you choose.
- The release’s status line changes too, for example from “1 failed” to “waiting for sign-off”.

**Why a release manager cares.** Most results arrive as a one-line email. If recording one takes more than a click, it does not get recorded, and the release manager is back to keeping a private list.

> **In an interview:** “I record every UAT result the moment I hear it, in one place, so the status I report is the status that is true.”

### 35. UAT results, way 2: send testers an Excel form

**Do this**

1. Use this when several testers fill in a spreadsheet.
2. On the **UAT** page, select **Download form for testers**. You get a file named `uat-form-<date>.xlsx`.
3. Send it to the testers or put it on a shared drive.
4. They fill in **Tester**, **Result** (a drop-down), **Tested on**, **Reference** and **Notes**. They leave **Journey ID** alone.
5. When it comes back, select **Import results** and choose the file.
6. Read the green line that appears.

![UAT results, way 2: send testers an Excel form](walkthrough/35-uat-form.png)

**What you are looking at**

- “2 results updated from “uat-form-filled.xlsx”.”
- Only rows that changed are counted, so importing the same file twice changes nothing.
- The journeys now show the tester, the date and the reference from the file.
- The form has one row per journey in the round you chose, so choose the round first.
- **Undo** takes back an import.

**Why a release manager cares.** Business testers will not log in to a release tool, but they will fill in a spreadsheet. A form that goes out and comes back in without retyping removes the slowest, most error-prone part of UAT.

> **In an interview:** “I give testers a form they already know how to use, and read it back in, so results are captured without anyone retyping them.”

### 36. UAT results, way 3: import from ServiceNow or another system

**Do this**

1. Use this when testing is tracked as tasks in your organisation’s system.
2. In that system, export the test tasks as CSV or Excel. Include the number, short description, state, who it is assigned to, and the parent (the release).
3. On the **UAT** page, select **Import results** and choose the file.
4. Read the line that appears. It counts what was updated and added, and lists any row it could not use.

![UAT results, way 3: import from ServiceNow or another system](walkthrough/36-uat-system.png)

**What you are looking at**

- “0 results updated, 1 new journey added from “servicenow.csv”. 1 row could not be used:” followed by the row number and the reason.
- **Number** is read as the reference, **Short description** as the journey, **State** as the result, **Assigned to** as the tester, **Parent** as the release.
- **Closed Complete** is a pass, **Closed Incomplete** a fail, **Work in progress** not run.
- A row naming a release in your schedule and a journey you had not listed adds that journey.
- A row that matches no release is listed and skipped. The rest are still imported.
- These column names are common ServiceNow defaults and are a best guess. If yours differ, rename the columns in the file first.

**Why a release manager cares.** When the organisation already tracks testing in a system of record, the release calendar should read from it, not ask people to enter results twice.

> **In an interview:** “Where UAT lives in ServiceNow I import the task export, so the calendar reflects the system of record and I can still see at a glance what is unsigned.”

### 37. Hold the readiness review

**Do this**

1. Select **Readiness** in the header.
2. Choose what you are reviewing: every release, one week, or one milestone.
3. Read each release: six lines, each Ready, Check or Not ready.
4. Tick what is true under **Asked in the room**, choose Go, No-go or Delay, and select **Record decision**.

![Hold the readiness review](walkthrough/37-readiness.png)

**What you are looking at**

- Three totals: Ready, Check, Not ready.
- For each release: schedule, change request, UAT, gates, deployment, milestone.
- **What stands in the way:** every “Not ready” line in the batch.
- **Decisions on record:** each decision with its date, who took it and why.

**Why a release manager cares.** A go-live decision should be taken with every fact on one page, by named people, and written down. If the standards are not met, the right decision is to delay, and the record shows it was a decision and not an accident.

> **In an interview:** “A week before go-live I convene a readiness review: one page showing every release against schedule, paperwork, UAT, gates and the critical path. We record go, no-go or delay, and we delay if the standards are not met.”

### 38. Print the CAB agenda

**Do this**

1. Select **CAB agenda** in the header.
2. Use the arrows to choose the week.
3. Select **Print agenda**.

![Print the CAB agenda](walkthrough/38-cab.png)

**What you are looking at**

- The four roles that must attend: Change Manager, Operations, Development, Business / Product.
- Normal changes to approve, Emergency changes to review, Standard changes for information.
- For each change: risk, how it is deployed, whether its request is complete, its UAT and gates, and any milestone it is critical to.
- Milestones, conflicts to resolve, and open risks.

**Why a release manager cares.** A Change Advisory Board does not need to be a heavy committee. Four roles and a one-page agenda built from the calendar is enough to make good decisions quickly.

> **In an interview:** “I start with a minimum viable CAB: a change manager plus operations, development and product, working from an agenda generated straight from the calendar.”

## Part 7. After the release: measuring it

Once a release has run, you record how it went and hold a review. Those records become the four DORA metrics.

### 39. Record how a release went

**Do this**

1. Open a Production release that has run.
2. Set **Status** to **Completed**.
3. Under **How it went**, fill in when work began.
4. If it caused a failure, tick the box and fill in when service was restored.
5. Preview and save.

![Record how a release went](walkthrough/39-outcome.png)

**What you are looking at**

- **Work began** gives the lead time.
- **It caused a failure in production** gives the failure rate.
- **Service restored** gives the time to recovery.

**Why a release manager cares.** You cannot improve what you do not measure. Three facts per release, recorded honestly, are enough to produce all four metrics.

> **In an interview:** “After every production release I record three facts: when work started, whether it failed, and when service was restored. That is all DORA needs.”

### 40. Hold the post-release review

**Do this**

1. Still in the release details, scroll to **Post-release review**. It appears once the release is Completed.
2. Fill in when the review was held.
3. Write what was learned, and what will change, including any improvement to the rollback plan.
4. Preview and save.

![Hold the post-release review](walkthrough/40-review.png)

**What you are looking at**

- When the review is due: 48 hours after the release finished.
- A note saying it is not held yet, or overdue.
- Until it is recorded, the release shows **Post-release review due** in the conflict column.

**Why a release manager cares.** The review is where a failure becomes an improvement. Holding it within two days, without blame, and writing down what will change is what stops the same incident happening twice.

> **In an interview:** “Within 48 hours of every production release I run a blameless post-mortem, record the lessons, and update the rollback plan for the next cycle.”

### 41. Read the DORA metrics

**Do this**

1. Select **DORA metrics** in the header.
2. Read the four tiles: the current figure, the baseline, and better or worse.
3. Use the buttons above the bar graph to switch metric.
4. Grey bars are the baseline weeks, blue bars are the weeks since.

![Read the DORA metrics](walkthrough/41-dora.png)

**What you are looking at**

- **Deployment Frequency:** how often changes reach production. Higher is better.
- **Lead Time for Changes:** how long a change waits to reach production. Lower is better.
- **Mean Time to Recovery:** how long service takes to come back. Lower is better.
- **Change Failure Rate:** how many deployments cause a failure. Lower is better.

**Why a release manager cares.** Two of the four measure speed and two measure stability. Watching them together stops you buying speed with outages, or stability with stagnation.

> **In an interview:** “I measure the release process with the four DORA metrics, against a baseline, so I can show leadership both velocity and stability improving.”

### 42. Compare teams, and export the report

**Do this**

1. Scroll to **Compare** and choose **By team** or **By product**.
2. Select a team’s name to see its own tiles and charts.
3. Select **Save as PDF** for a report, or **Export to Excel** for a formatted workbook.

![Compare teams, and export the report](walkthrough/42-dora-teams.png)

**What you are looking at**

- One row per team with the four metrics and an arrow against that team’s own history.
- The PDF has all four charts. The workbook has five sheets with colour-coded verdicts.

**Why a release manager cares.** An average hides the team that is struggling. Comparing teams shows where to help, and a report you can hand over makes the improvement visible to people who never open the tool.

> **In an interview:** “I break the metrics down by team to find where coaching is needed, and I report them to leadership monthly in a format they can read in two minutes.”

### 43. Set the DORA baseline

**Do this**

1. On the **DORA metrics** page, scroll to **Baseline settings** and select **Show**.
2. **Tracking began on:** choose the date from which deployments count as tracked.
3. Type the four starting figures: **Deployments per week**, **Lead time, in days**, **Failure rate, %**, **Time to recovery, in hours**.
4. Fill in all four or none.
5. Select **Save baseline settings**.

![Set the DORA baseline](walkthrough/43-dora-baseline.png)

**What you are looking at**

- The tiles now compare your tracked figures with these numbers and say **Better** or **Worse**.
- On the bar graph, grey bars are baseline weeks and blue bars are tracked weeks.
- If you leave the four figures blank, deployments from before the tracking date are used as the baseline instead.
- To get starting figures: count last quarter’s production deployments and divide by the weeks; take change-caused incidents as a share of them; ask teams for a typical commit-to-production time and a typical time to restore.
- Rough figures are fine. They only set the starting line.

**Why a release manager cares.** A metric with nothing to compare against is just a number. The baseline is what turns “we deploy 4.5 times a week” into “we deploy 60% more often than before”.

> **In an interview:** “Before changing a process I fix the baseline, so that months later I can show the improvement in numbers, not opinion.”

### 44. Record a deployment that was not on the calendar

**Do this**

1. There is no separate form for a deployment. A deployment is a Production release marked Completed, so add it as one.
2. Select **New release**. Type a title, choose the team and product, and **Production**.
3. Choose the change class. An urgent fix is **Emergency**.
4. Set **Begins** and **Finishes** to when it really ran, even though that is in the past. Select **Add release**.
5. In its details, set **Status** to **Completed**.
6. Under **How it went**, fill in **Work began**. If it caused a failure, tick the box and fill in **Service restored**.
7. Select **Preview impact**, then **Save changes**.

![Record a deployment that was not on the calendar](walkthrough/44-dora-hotfix.png)

**What you are looking at**

- The hotfix, dated two days ago, marked Completed.
- The DORA page counts it straight away: one more deployment, and its lead time.
- It appears under **Needs attention** as owing a post-release review, as every Normal and Emergency change to Production does.
- To load many past deployments at once, use **Import** with a JSON file that has a `deployments` list. **Download JSON template** shows the shape.

**Why a release manager cares.** Hotfixes and out-of-hours changes are exactly the deployments that fail most and get recorded least. If they are left out, the failure rate looks better than it is.

> **In an interview:** “Unplanned changes go on the record after the fact, because metrics that leave out the emergencies are flattering and useless.”

## Part 8. Using it for real

The demo is for learning. For your own work, you clear it and keep your data somewhere safe.

### 45. Import a schedule: choose the file and match the columns

**Do this**

1. Select **Import** in the header.
2. If you are starting from nothing, select **Download CSV template**, open it in Excel, and fill in one row per release.
3. The columns you must have are: title, team, product, environment, start, end.
4. Select **Choose file** and pick your CSV.
5. Under **2. Match your columns**, check each field shows the right column from your file. Change any that are wrong.

![Import a schedule: choose the file and match the columns](walkthrough/45-import.png)

**What you are looking at**

- “Selected:” and your file’s name.
- How many rows were found.
- One drop-down per field. Under each, an example value from your file, so you can see it matched the right column.
- Fields marked **(required)**. Until each has a column, a red line says which are missing.
- Optional fields left at **Not in file** are simply skipped.
- Times with no time zone are read in the zone shown under the app’s title.

**Why a release manager cares.** Nobody starts from nothing. The schedule already exists in a spreadsheet or a ticket export, and re-typing it is where errors come from.

> **In an interview:** “I bring the existing schedule in from wherever it lives, so day one starts with real data instead of a blank calendar.”

### 46. Import a schedule: review, then import

**Do this**

1. Scroll to **3. Review**.
2. Choose **Add to current data** to keep what you have, or **Replace current data** to start again from this file.
3. Read how many rows are ready and how many are rejected.
4. Read the reason beside each rejected row. Fix those in your file later and import it again.
5. Select **Import … releases**.

![Import a schedule: review, then import](walkthrough/46-import-review.png)

**What you are looking at**

- “2 rows ready to import, 1 rejected”.
- The rejected row with its row number and the exact reason: here, it ends before it begins.
- Good rows are still imported. A bad row never blocks the rest.
- With **Add**, a row whose ID matches an existing release updates it instead of adding a second one.
- Teams, products and systems named in the file are created if they do not exist.
- A JSON file is treated as a full schedule: it replaces everything. **Set up → Your data → Download all data** makes one, which is how you back up and restore.

**Why a release manager cares.** An import that fails on the first bad row, or silently drops rows, cannot be trusted. Saying exactly which rows were left out and why is what makes it safe to use on real data.

> **In an interview:** “When I load a schedule I get a line-by-line account of what was rejected and why, so nothing goes missing between the spreadsheet and the calendar.”

### 47. Check the import, and undo it if it is wrong

**Do this**

1. Read the **Last change** line above the calendar: it says what was just imported.
2. Look for the new releases on the calendar and any new entries in the conflict column.
3. If it is not what you wanted, select **Undo**, on that line or in the header.

![Check the import, and undo it if it is wrong](walkthrough/47-undo.png)

**What you are looking at**

- The imported releases on their dates, checked against everything else like any other release.
- **Undo** takes back the last saved change of any kind: an import, an edit, a deletion, a change in Set up.
- Undo works back through the changes made since the page was loaded. After a reload there is nothing to undo.
- To delete one release instead, open it and select **Delete release** at the bottom.

**Why a release manager cares.** People only try things in a tool when a mistake is cheap. One-click undo is what makes it safe to import first and inspect afterwards.

> **In an interview:** “Every change to the calendar can be reversed in one step, which is why people are willing to keep it up to date.”

### 48. Send the calendar to Outlook or Google Calendar

**Do this**

1. Select **Export .ics** in the header.
2. Under **Releases to include**, choose **All teams** or one team.
3. Select **Download .ics**. The button shows how many releases will be in the file.
4. **Outlook:** File, Open & Export, Import/Export, “Import an iCalendar (.ics) file”, choose the file, then “Import”.
5. **Google Calendar:** Settings (the cog), Import & export, choose the file and which calendar to add it to, then Import.
6. **Apple Calendar:** File, Import, choose the file.

![Send the calendar to Outlook or Google Calendar](walkthrough/48-export.png)

**What you are looking at**

- A file named for the team, ending in .ics.
- Each release becomes one calendar entry with its title, begin and finish time, team, product, environment, change class and status.
- Blackouts, freezes and maintenance windows are included as entries that do not block your time.
- Milestone due dates are included.
- It is a snapshot. If the schedule changes, export again and re-import; the calendar app does not update by itself.
- Bookings, conflicts, UAT results and gates are not in the file.

**Why a release manager cares.** People live in their own calendars. Putting release dates there means they see them without opening another tool.

> **In an interview:** “I publish the release calendar into the calendars people already use, because a schedule nobody sees does not prevent anything.”

### 49. Find the user guide

**Do this**

1. Select **User guide** in the header.
2. Use the contents list to jump to a section.
3. Read **Limitations** before relying on the tool for something new.

![Find the user guide](walkthrough/49-guide.png)

**What you are looking at**

- The full guide, inside the app, with no internet needed.
- It is the same text as `docs/USER-GUIDE.md` in the repository.
- A **Limitations** section saying plainly what the app does not do.

**Why a release manager cares.** A tool people rely on needs its rules written down where they work, including what it cannot do.

> **In an interview:** “I document how the process works and where its limits are, so the team is never guessing what a warning means.”

### 50. Go live and choose where your data lives

**Do this**

1. Select **Set up**, then **Your data**.
2. To start your own schedule, select **Go live: clear demo data**.
3. To keep your data in a folder on your computer, select **Keep my data in a folder…**.
4. Select **Download all data** now and then for a backup.

![Go live and choose where your data lives](walkthrough/50-data.png)

**What you are looking at**

- Where your data is kept right now.
- A folder keeps a dated backup every day and notices if a file is changed outside the app.
- The line under the app’s title always says where your data is.

**Why a release manager cares.** A calendar people rely on has to be trustworthy. That means it survives a browser clean-out, it is backed up, and tampering is noticed.

> **In an interview:** “I treat the release calendar as a system of record: backed up daily, with an audit trail, so its history can be trusted in a post-incident review.”

### 51. Keep your data in a folder

**Do this**

1. Still in **Set up → Your data**, select **Keep my data in a folder…**.
2. Choose a folder on your computer. An empty one is best.
3. Allow the browser to edit files in it when it asks.
4. Read the line under the app’s title: it now says **Saved in folder “…”**.

![Keep your data in a folder](walkthrough/51-folder.png)

**What you are looking at**

- What is on screen is written into the folder straight away, and every change after that.
- Sub-folders by kind of data: schedule, setup, guardrails, milestones, dora, uat, readiness, and backups.
- A dated copy every day inside **backups**. The newest 14 are kept.
- Every file has a fingerprint, and the set is sealed with a key only this browser holds.
- This works in Chrome and Edge. In the pictures the folder is called “plans”.

**Why a release manager cares.** Data that lives only inside a browser disappears when the browser is cleaned. A folder on disk can be backed up, copied to GitHub, and restored.

> **In an interview:** “I keep the release record somewhere that survives a laptop rebuild, with daily copies, because a calendar that can vanish is not a system of record.”

### 52. When a file is changed outside the app

**Do this**

1. This is what you see if a file in the folder is edited by hand, damaged, or replaced.
2. Open the app as usual.
3. In place of the calendar, a page headed **This folder was changed outside the app** appears.
4. Read the list of changed files.

![When a file is changed outside the app](walkthrough/52-folder-changed.png)

**What you are looking at**

- The name of each changed file, here `schedule/releases.json`.
- Nothing has been loaded and nothing has been overwritten.
- **Restore the backup from … (N releases):** puts back the newest intact backup. The button tells you its date and how many releases it holds.
- **Accept the changed files:** keeps the files as they are and reseals the folder. Use it only if you made the change on purpose.
- **Use browser storage instead:** leaves the folder untouched and goes back to the copy kept in this browser.
- If the button reads **No intact backup to restore**, use a copy kept elsewhere: GitHub or the root-owned daily copy.

**Why a release manager cares.** A schedule that can be quietly edited in a text editor cannot be trusted in a post-incident review. Refusing to load a changed folder, and saying exactly what changed, is what makes the record evidence.

> **In an interview:** “My release record is tamper-evident: if a file is altered outside the tool, it tells me which one before I rely on it.”

### 53. Restore the backup

**Do this**

1. Select **Restore the backup from …**.
2. The calendar opens with the data as it was when that backup was taken.
3. Read the green line confirming the restore.
4. Check your most recent changes. Anything saved after the backup was taken is not in it.

![Restore the backup](walkthrough/53-folder-restore.png)

**What you are looking at**

- “Restored the backup…” above the calendar.
- The header says **Saved in folder “plans”** again: the folder has been resealed.
- The release that was altered by hand has its real name back.
- To go back further than the newest backup, use the root-owned daily copy on Linux (`sudo rct-restore <date>`) or the GitHub history.
- If the whole folder is lost, see “Getting your data back after a loss” in the User guide.

**Why a release manager cares.** A backup nobody has restored from is a hope, not a backup. Knowing the restore takes one click, and having done it, is what lets you rely on the tool.

> **In an interview:** “I rehearse the restore, not just the backup, the same way I expect a rollback to be rehearsed before a release.”

## Where to go next

- Do the tour once more without the guide, on the demo.
- Then go live: clear the demo and build a small schedule of your own (three teams, a maintenance window, one milestone).
- Read the limitations in the [User guide](USER-GUIDE.md#limitations). Knowing what a tool cannot do is part of knowing it.
- To rebuild this walkthrough after the tool changes: `node scripts/walkthrough.mjs`.
