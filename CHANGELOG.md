# Changelog

All notable changes to this project are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow
[Semantic Versioning](https://semver.org/).

## [0.4.0] - 2026-12-27

Reports you can hand to someone, and UAT tracking.

### Added
- **DORA report as PDF.** Save as PDF produces a report with the date and what it covers, the
  tiles, all four weekly bar graphs, the pies and the tables.
- **DORA export to Excel.** A formatted workbook: Summary, By team, By product, Week by week and
  Deployments, with colour-coded verdicts, real numbers, frozen headers and filters.
- **User acceptance testing.** Journeys per release with tester, result, date, reference and
  notes; sign-off; a UAT page that batches the releases going out together (all, one week, or one
  milestone) with totals and a list of results still owed by tester.
- **UAT in and out.** An Excel form for testers with a drop-down for the result, read back in with
  Import results; CSV and Excel exports from other systems are read too, recognising common column
  names and status words; a three-sheet Excel summary and a PDF to attach to the official record.
- **A sixth check, UAT not signed off.** A Normal change to Production without signed-off UAT gets
  a warning at the lowest severity (medium if a journey failed). It never stops a release, and
  clears on sign-off or when the release is marked as not needing UAT. Shown on the CAB agenda.
- Demo data: UAT for every Normal production change, signed off, with one gap planted (nine
  planted conflicts, was eight).

### Changed
- Stored data is schema version 5 (UAT journeys and sign-off). Earlier schedules and data folders
  upgrade on load; data folders gain a `uat` sub-folder.
- Adds the `exceljs` library, loaded only when an Excel file is written or read.

### Fixed
- The live start command now says what it did and prints the address to open, including when the
  app is already running.

## [0.3.0] - 2026-12-25

Five things that got in the way of daily use.

### Added
- **Repeating windows.** One form makes a weekly series of windows (2 to 104 weeks) at the same
  time of day. A series can be changed together or removed together.
- **Changing windows and bookings** on screen, instead of removing and re-adding them.
- **Renaming teams and products,** and moving a product to another team.
- **Systems on screen.** Set up the systems releases touch and what each depends on; tick them in
  a release's details. Before, this could only be imported.
- **Spare time in working hours.** Choose working days and hours; milestones, release details, the
  what-if box and the CAB agenda then count only those hours ("2 working days 3h").
- **DORA by team and by product.** Show the metrics for everything together, one team, or one
  product, and compare teams or products side by side. Deployments carry their product.

### Changed
- Stored data is schema version 4 (settings, window series, deployment product). Earlier schedules
  and data folders are upgraded on load.
- The Set up dialog's empty-windows note wrongly said every Normal production change is flagged
  until a maintenance window exists. The rule applies only once at least one exists; the text and
  the guide now say so.

## [0.2.1] - 2026-12-25

Problems now announce themselves, and a phone layout fix.

### Fixed
- Phone list view: a release scrolled over the sticky date header instead of under it.

### Added
- **Node.js checks that explain themselves.** `npm run dev`, `build`, `test` and `live:setup` stop
  at once on a Node.js older than 20.19 with the version found, where it is, and the commands to
  fix it. The live start command does the same when Node.js is missing.
- **A failing GitHub copy shows up in the app.** The scheduled sync leaves a note in the data
  folder; the app shows a yellow bar with the reason when the last copy failed, or when it has
  not run for three days.
- Start, sync and update commands find Node.js each time they run, so a Node.js update does not
  break the daily schedule.
- `docs/LIVE-INSTANCE.md`: a Node.js section and a table of every message with its cause and fix.

## [0.2.0] - 2026-12-25

Milestones and the critical path, DORA metrics from your own releases, everything needed to run a
schedule from an empty start, an in-app user guide, and a larger demo.

### Added
- **Milestones.** A dated goal with the releases that must be finished for it. The app adds
  everything those releases wait for, works out each one's spare time, marks the critical path,
  and reports the milestone as on track, tight (under a day to spare), or late.
- **Usable spare time.** Release details show how much of a release's spare time survives the
  blackout, freeze, maintenance-window, booking and overlap rules, and name the rule that takes
  the rest.
- Milestones dialog (add, edit, delete, assign releases), milestone flags in every view, and
  "Show path to milestone", which marks the path and numbers the critical-path releases.
- What-if box: spare time before and after the move for every milestone that needs the release.
- CAB agenda: a Milestones section, a critical-path marker on each change, and a late milestone
  listed as an open risk.
- Release details: add and remove the releases a release waits for; choose its milestone.
- Import: `milestone` and `milestone_due` columns; milestones in the JSON dataset format.
  `.ics` export includes milestone due dates.
- **Usable from an empty start.** New release (creating its team, product and environment on the
  way), delete release, and a Set up dialog for teams, products, maintenance windows, blackouts,
  freezes and bookings. Before, all of these could only come from an import.
- **Go live.** The demo banner clears every piece of demo data, including the invented deployment
  history, and the empty schedule explains the first steps.
- **DORA metrics page, from real data.** Deployment Frequency, Lead Time for Changes, Mean Time to
  Recovery, and Change Failure Rate. Every completed Production release counts as a deployment;
  "How it went" in the release details records when work began, whether it failed, and when
  service was restored. Four tiles with the change against baseline, a weekly bar graph for any
  of the four, pie charts of deployment outcomes, and a table of every figure.
- **DORA baseline.** Type the four figures from before you began, or let deployments from before a
  tracking date be the baseline. The demo ships 12 baseline and 12 tracked weeks of invented history.
- **Backup.** Set up, Your data downloads everything as one JSON file that Import restores.
- **Folder storage.** In Chromium browsers, live data can be kept in a folder on the computer with
  no server: sub-folders by kind of data, a dated backup each day, and a SHA-256 fingerprint of
  every file sealed with a key held only in the browser. Files changed outside the app are not
  loaded; the app names them and offers to restore the last intact backup. A save is held back if
  another window changed the folder first. See `docs/FOLDER-STORAGE.md`, which also covers
  locking the folder down on Linux.
- **Live copy setup for Linux, Windows and macOS.** `npm run live:setup` builds a copy that opens
  empty, writes start and update commands and a START-HERE page for that computer, creates the
  data folder, and optionally makes it a private GitHub repository with a daily scheduled copy
  (systemd timer or Windows Task Scheduler). Sign-in is `gh auth login`; no token is ever asked
  for. See `docs/LIVE-INSTANCE.md`.
- **Linux audit script** (`scripts/linux/rct-audit-setup`) to log every change to the data folder.
- CI: a Windows job, and a live-setup check on both systems.
- **Linux backup scripts** (`scripts/linux/`): a daily root-owned copy of the data folder with
  retention set in a settings file (30 days, newest 2 always kept), and a restore command.
- **User guide** (`docs/USER-GUIDE.md`), written in plain language with a full list of
  limitations. The same file opens inside the app from the header.
- Demo data: 80 releases (was 60), three milestones (one tight, one on track, one late), and an
  all-day release.

### Changed
- **Circular dependencies** (A waits for B, B waits for A) are now reported once by the
  dependency-order rule, with an instruction to remove a link. Before, they showed as ordinary
  ordering conflicts whose suggested moves could never work.
- Stored data is now schema version 3. A schedule saved by an earlier version is upgraded on load;
  stored demo data is replaced by the new demo.
- The header actions move into the menu below 1280px (was 1024px). "Load demo data" and "Clear all
  data" moved into Set up, Your data.

## [0.1.1] - 2026-10-07

Fixes from the independent review of v0.1.0.

### Fixed
- Month view shaded the whole day for a window that starts or ends mid-day (for example a blackout
  from 19:00); it now shades only the covered part of each day, with exact times on hover.
- Clicking outside a menu or dialog did not return focus to the control that opened it.
- Phone agenda wrapped each time range onto three lines.
- The "+N more" link in the month grid was clipped on touch screens at tablet widths.
- Seed data gave some pre-approved Standard changes a "Medium" risk statement.

### Changed
- Deploy smoke test now checks that the script bundle and stylesheet load and that the bundle contains
  the rule engine, not just that the HTML page returns 200.
- README: corrected the CI trigger description and the data-privacy statement (fonts load from Google Fonts).

### Added
- Tests: Tab reaches the timeline strips with a visible focus outline; dialogs close on Escape and
  outside click and return focus; partial-day guardrail shading.

## [0.1.0] - 2026-10-07

First public release.

### Added
- Rule engine with five pure, unit-tested rules: time overlap (product or configuration item),
  environment double-booking (releases and bookings), guardrails (blackout, freeze, maintenance
  window for Normal production changes), dependency order, and RFC completeness.
- Slot finder that suggests up to three alternative windows clearing every time-based rule, and a
  ripple-effect traversal over dependencies and configuration-item mapping.
- Integrated calendar (month, week, swimlane timeline by team), regular single-team view over the
  same data, environment booking lanes, and shaded guardrail bands. Agenda list on phones.
- Conflict panel (sortable, click to focus, apply a suggestion), what-if preview with conflict diff
  and ripple, keep or discard, one-click undo.
- Release drawer with the five RFC fields, completeness warnings, and ITIL change-class badge.
- `.ics` export for all teams or one team; printable weekly Minimum Viable CAB agenda.
- CSV and JSON import with column mapping, per-row errors, and downloadable templates.
- Deterministic synthetic seed (15 teams, 60 releases, 8 weeks, 8 planted conflicts) with a demo banner.
- CI: lint, type-check, unit tests, build, Playwright end-to-end, layout QA at 14 widths, axe
  (WCAG 2.2 AA rules). Tag-only deploy to GitHub Pages with a live smoke test.

[0.4.0]: https://github.com/kingdomb/release-control-tower/releases/tag/v0.4.0
[0.3.0]: https://github.com/kingdomb/release-control-tower/releases/tag/v0.3.0
[0.2.1]: https://github.com/kingdomb/release-control-tower/releases/tag/v0.2.1
[0.2.0]: https://github.com/kingdomb/release-control-tower/releases/tag/v0.2.0
[0.1.1]: https://github.com/kingdomb/release-control-tower/releases/tag/v0.1.1
[0.1.0]: https://github.com/kingdomb/release-control-tower/releases/tag/v0.1.0
