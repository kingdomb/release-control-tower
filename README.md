# Release Control Tower

An **integrated release calendar** that puts every team's releases on one timeline and flags problems before they happen: overlapping work on the same system, double-booked environments, changes inside blackout or freeze windows, releases scheduled before the work they depend on, change requests with no rollback or test plan, and production changes whose user acceptance testing or release gates are not signed off, and releases that ran without a review afterwards. It does not block anything. It flags the problem and suggests the next window that clears every rule.

Give it a **milestone** (a go-live date and the releases that must be finished for it) and it shows the **critical path**: which releases have no room to slip, how much spare time the others have, and how much of that spare time a freeze or blackout takes away.

Filter it to one team and it becomes a **regular release calendar**. Both are the same data and the same evaluation, so they never disagree.

**Live:** https://kingdomb.github.io/release-control-tower/

**Learn it in 30 minutes:** the [Walkthrough](docs/WALKTHROUGH.md) tours the whole tool with a screenshot for every step, and the same tour as a [3-minute video](docs/walkthrough/walkthrough.mp4).

**How to use it:** [User guide](docs/USER-GUIDE.md), in plain language, including an honest list of [limitations](docs/USER-GUIDE.md#limitations). The same guide opens inside the app from **User guide** in the header.

Built to demonstrate release-management practice: ITIL change classes, a minimum viable CAB, guardrail windows, and a project that ships under the same release discipline it models (gated CI, semantic versions, a changelog, a go/no-go checklist, and a rollback runbook).

> **Demo or live.** The app opens on a demo. **Go live: clear demo data** in the banner removes all of it, and from then on everything on screen, including the DORA metrics, comes from what you enter or import.
>
> The demo loads **synthetic data** for a fictional online retailer. No team, product, or release refers to a real organisation or person. A banner says so whenever it is loaded, with one click to clear it and start empty.

![Integrated month view with the conflict panel](docs/screenshots/integrated-month.png)

## What it does

| Feature | Where |
| --- | --- |
| Month, week, and swimlane timeline by team; conflicts in red with a count and tooltip | Month · Week · Timeline by team |
| Regular calendar: one click filters to a team (and optionally one product) | Regular calendar toggle, Team filter |
| Per-environment booking lanes, including non-release bookings such as QA cycles | Environments |
| Blackout, freeze, and maintenance windows drawn as shaded bands | All views |
| Sortable conflict panel with rule, releases, severity, and 1–3 suggestions; click to focus | Right column (slide-over on small screens) |
| What-if: drag a release (or Alt+←/→ on the timeline) to see the conflict diff and ripple effect before you keep it; one-click undo | What-if bar |
| Milestones: dated goals, the releases each needs, spare time per release, and the critical path; on track, tight, or late | Milestones, Show path to milestone |
| Usable spare time: how much of a release's spare time survives windows and bookings, and which rule takes the rest | Release details |
| ITIL change class badge (Standard, Normal, Emergency) with its meaning on hover or focus | Release details |
| Release drawer: edit the five RFC fields with completeness warnings; add or remove dependencies; choose a milestone | Click any release |
| `.ics` export for all teams or one team | Export .ics |
| Printable weekly CAB agenda for a Minimum Viable CAB | CAB agenda |
| CSV and JSON import with column mapping, per-row errors, and templates | Import |
| Add and delete releases on screen; set up and change teams, products, systems, bookings, and windows, including weekly repeating windows; back up and restore everything | New release, Set up |
| Spare time counted round the clock or in working hours only | Set up → Working time |
| Needs attention: one line listing what is overdue (outcomes and reviews not recorded) and what is not ready in the next 7 days, each with a button that opens it | Above the calendar |
| Keep live data in a local folder (no server): sub-folders by kind, daily backups, and fingerprints plus a seal so changes made outside the app are caught ([details](docs/FOLDER-STORAGE.md)) | Set up → Your data |
| DORA metrics from your own releases: Deployment Frequency, Lead Time for Changes, MTTR, and Change Failure Rate against a baseline, for everything together, one team, or one product, with a comparison table, a weekly bar graph and outcome pie charts | DORA metrics, How it went in release details |
| DORA report as a PDF (all four charts) and as a formatted Excel workbook (summary, by team, by product, weekly, deployments; colour-coded) | DORA metrics → Save as PDF, Export to Excel |
| UAT tracking: user journeys per release, a round page batching releases going out together, an Excel form for testers that is read back in, CSV/Excel import from other systems, and a summary to attach to the official record | UAT, release details |
| Readiness review: every release still to go to Production against schedule, paperwork, UAT, gates, deployment and critical path; questions for the room; a recorded go/no-go | Readiness |
| Release gates (accessibility, privacy, security scan, or your own) with a result and evidence per release | Set up → Gates, release details |
| Deployment strategy per release (all at once, rolling, blue/green, canary), and an optional note that it is behind a feature flag | Release details |
| Shared or ephemeral environments: mark an environment, or one release, as using a temporary copy of its own, and it is left out of the double-booking check | Set up → Environments, release details |
| Post-release review within 48 hours: what was learned and what will change | Release details, CAB agenda |
| User guide inside the app, from the same file as the repository copy | User guide |

| | |
| --- | --- |
| ![Timeline by team](docs/screenshots/timeline-by-team.png) | ![Environment lanes](docs/screenshots/environments.png) |
| ![What-if after dragging a release into a blackout](docs/screenshots/what-if-blackout.png) | ![Phone layout](docs/screenshots/phone.png) |
| ![A milestone's path on the timeline, critical-path releases numbered](docs/screenshots/milestone-path.png) | ![Milestones dialog: status, spare time, critical path](docs/screenshots/milestones.png) |
| ![Release details: spare time, and how much of it a freeze leaves usable](docs/screenshots/spare-time.png) | ![Weekly CAB agenda](docs/screenshots/cab-agenda.png) |
| ![Needs attention: what is overdue or not ready this week](docs/screenshots/needs-attention.png) | ![Deployment strategy, feature flag and temporary environment on a release](docs/screenshots/deployment-and-flag.png) |
| ![Release gates with a result and evidence for each](docs/screenshots/release-gates.png) | ![How a release went, and its post-release review](docs/screenshots/post-release-review.png) |
| ![Set up: which environments are shared and which are ephemeral](docs/screenshots/setup-environments.png) | ![Set up: maintenance windows, blackouts and freezes](docs/screenshots/setup-windows.png) |
| ![Set up: the gates every Normal change to Production must pass](docs/screenshots/setup-gates.png) | ![Import: rows ready, and rejected rows with the reason](docs/screenshots/import-review.png) |
| ![DORA metrics compared by team](docs/screenshots/dora-by-team.png) | ![A data folder changed outside the app is refused, with a backup to restore](docs/screenshots/folder-protection.png) |

![DORA metrics: four tiles, weekly bar graph, and outcome pie charts for baseline and tracked periods](docs/screenshots/dora.png)

![UAT round: totals, journeys per release with results, and results still owed](docs/screenshots/uat.png)

![Readiness review: each release marked Ready, Check or Not ready on six lines, and what stands in the way](docs/screenshots/readiness.png)

![User guide inside the app, opening with an A to Z index](docs/screenshots/guide-index.png)

## The eight checks

All checks are pure functions in [`src/engine/`](src/engine), each with unit tests. Times are half-open ranges, so a release that ends at 14:00 does not clash with one that starts at 14:00. All-day items are resolved in the viewer's time zone, including on DST change days.

| # | Rule | Fires when | Severity |
| --- | --- | --- | --- |
| 1 | Time overlap | Two releases touch the same product or the same configuration item at overlapping times | High if production is involved, else medium |
| 2 | Environment double-booking | Two occupants of one shared environment overlap (releases, or a release and a booking such as a QA cycle); ephemeral environments are left out | Production high, staging medium, dev low |
| 3 | Guardrail violation | A release overlaps a blackout or freeze in its scope; or a **Normal** change to production is not fully inside an approved maintenance window (back-to-back windows count as one) | Critical; Emergency changes medium (allowed with ECAB sign-off) |
| 4 | Dependency order | A release starts before a release it depends on has finished; or releases wait on each other in a circle (reported once, with the link to remove) | High |
| 5 | Completeness | A Normal or Emergency change has no rollback plan or no test plan | Normal high, Emergency medium |
| 6 | UAT sign-off | A Normal change to Production has no user acceptance testing signed off | Low (a warning); medium if a journey failed |
| 7 | Release gates | A Normal change to Production has a gate not yet passed or waived | Low (a warning); medium if a gate failed |
| 8 | Post-release review | A Normal or Emergency change to Production has run and no review is recorded | Low (a warning); medium if it caused a failure |

**Suggestions.** For rules 1–4 the engine searches forward in 30-minute steps (whole days for all-day items) for up to three slots, a day apart, that clear *every* time-based rule for that release, not just the one that fired. It never moves an upstream release past the releases that depend on it. Completeness conflicts get actions ("Add a rollback plan") because no time slot fixes them.

**Ripple effect.** Moving a release lists everything downstream: releases that depend on it (transitively), and releases that touch configuration items depending on the ones it touches (App A depends on Database B), scheduled at or after it. Releases the move now blocks are marked.

**Milestones and the critical path.** A milestone needs its assigned releases and everything they wait for. A forward pass finds when each can really finish (a release scheduled before something it waits for is pushed back). A backward pass from the due date finds the latest each may finish. The difference is its spare time; the releases with the least are the critical path, and that amount is the milestone's slack. *Usable* spare time then steps back from the latest slot in 30-minute steps until the release breaks no guardrail, booking, or overlap rule. See [`src/engine/milestones.ts`](src/engine/milestones.ts) and the [limitations](docs/USER-GUIDE.md#limitations).

## Architecture

```mermaid
flowchart LR
  subgraph Sources["Event sources"]
    UI["Calendar UI<br/>drag, edit, import"]
    GH["GitHub webhooks<br/>(Phase 2)"]
    ADO["Azure DevOps service hooks<br/>(Phase 2)"]
  end

  subgraph Listeners["Event-driven listeners"]
    DS["DataSource interface<br/>Phase 1: browser storage<br/>Phase 2: Supabase + Edge Functions"]
  end

  subgraph Model["Portfolio model"]
    REL["Releases, environments,<br/>bookings, windows"]
    CI["Configuration-item map<br/>App A → Database B"]
    DEP["Release dependencies"]
    MS["Milestones"]
  end

  subgraph Engine["Rule evaluation loop (pure, src/engine)"]
    R1["1 Time overlap"]
    R2["2 Environment double-booking"]
    R3["3 Guardrails"]
    R4["4 Dependency order + ripple"]
    R5["5 Completeness"]
    CP["Milestones<br/>spare time, critical path"]
    SUG["Slot finder<br/>next window clearing all rules"]
  end

  subgraph Routing["Alert and mitigation routing"]
    PANEL["Conflict panel + red strips"]
    WHATIF["What-if diff and ripple"]
    CAB["Weekly CAB agenda"]
    ICS[".ics feed"]
    NOTIFY["Notifications by severity<br/>(Phase 2)"]
  end

  UI --> DS
  GH --> DS
  ADO --> DS
  DS --> REL
  DS --> CI
  DS --> DEP
  DS --> MS
  REL & DEP & MS --> CP
  CP --> WHATIF
  CP --> CAB
  REL & CI & DEP --> R1 & R2 & R3 & R4 & R5
  R1 & R2 & R3 & R4 --> SUG
  R1 & R2 & R3 & R4 & R5 --> PANEL
  SUG --> PANEL
  PANEL --> WHATIF
  WHATIF -- "keep change" --> DS
  PANEL --> CAB
  REL --> ICS
  PANEL -.-> NOTIFY
```

Every change, whether from the UI today or a webhook in Phase 2, goes through the `DataSource`. The full dataset is re-evaluated, and conflicts are routed to the panel, the what-if preview, the CAB agenda, and (in Phase 2) notifications. Conflict IDs are stable, so the what-if diff can say exactly which problems a change adds and which it resolves.

```
src/
  domain/        types, time handling (half-open ranges, IANA time zones, DST)
  engine/        five rules, ripple effect, slot finder, milestones + critical path, evaluate + diff  (pure, unit-tested)
  data/          DataSource interface, LocalDataSource, folder storage (fingerprints, seal, backups), seed generator, CSV/JSON import
  export/        .ics feed, CAB agenda model, Excel workbooks (DORA, UAT)
  dora/          the four DORA metrics and the report built from completed releases (pure, unit-tested); demo history
  state/         store: committed data, what-if draft, undo history
  views/         calendar (FullCalendar MIT plugins), swimlane timeline, lanes
  components/    header, conflict panel, what-if bar, release drawer, dialogs, milestones, user guide
e2e/             Playwright: acceptance flows, layout QA at 14 widths, axe checks
docs/            walkthrough (guide, screenshots, video), user guide, live copy setup (Linux and Windows), folder storage, Phase 2 design, release checklist, rollback runbook, go/no-go
```

FullCalendar's resource-timeline is a premium plugin whose free licences are GPL or non-commercial only, so the swimlane timeline is built in-house.

## Run it

Requires **Node 20.19 or later** (`node --version` to check). With an older Node, `npm run dev`, `build`, `test` and `live:setup` stop straight away with a message saying so and how to fix it.

```bash
npm ci
npm run dev          # http://localhost:5173/release-control-tower/
```

| Command | What it does |
| --- | --- |
| `npm test` | Unit tests: every rule and edge case, seed, import, `.ics`, CAB agenda |
| `npm run lint` / `npm run typecheck` | ESLint, TypeScript |
| `npm run build` | Production build into `dist/` |
| `npm run e2e` | Playwright against the built site: acceptance flows, layout QA, axe |
| `npm run qa` | Layout QA only: 14 viewport widths, prints a summary table, writes screenshots to `qa-output/` |

## Run a live copy on your own computer

The hosted site and `npm run dev` open on the demo. For real use, set up a live copy that opens empty and saves into a folder you choose. It works on Linux, Windows and macOS:

```
npm ci
npm run live:setup
```

It asks where the app and your data should go, and whether to keep a private copy of your data on GitHub (sign-in is `gh auth login`; you never paste a token). It writes a `START-HERE.md` for your computer into the live folder. Full steps for both systems: [Running a live copy](docs/LIVE-INSTANCE.md). How the data folder is laid out and protected: [Folder storage](docs/FOLDER-STORAGE.md).

## Import your own schedule

1. Open **Import**, then **Download CSV template** (or the JSON template, which also shows how to define blackout, freeze, and maintenance windows).
2. Fill one row per release. Required columns: `title`, `team`, `product`, `environment`, `start`, `end`.
3. Choose your file. Columns are matched by name; fix any that are wrong in the mapping step.
4. Review: valid rows are counted, and each bad row is listed with its row number and the exact problem. Choose **Add to current data** (rows with a matching `id` are updated) or **Replace current data**, then import. Undo is one click.

| Column | Accepts |
| --- | --- |
| `environment` | `dev`, `development`, `test`; `staging`, `uat`, `qa`, `preprod`; `prod`, `production`, `live` |
| `start`, `end` | `2026-03-10T14:00Z` or any ISO offset; `2026-03-10 09:00` (read in your time zone); `2026-03-10` for all-day (end is the last day, inclusive) |
| `change_class` | `standard`, `normal` (default), `emergency` |
| `status` | `planned` (default), `approved`, `in-progress`, `completed`, `cancelled` |
| `depends_on` | IDs or titles of releases that must finish first, separated by `;` |
| `config_items` | Systems the release touches, separated by `;` |
| `milestone`, `milestone_due` | Name of the milestone the release must be finished for, and when it is due (needed on one row per new milestone; a plain date means the end of that day) |
| `description`, `impact_risk`, `implementation_plan`, `rollback_plan`, `test_plan` | The five RFC fields |

Teams, products, environments, configuration items, and milestones named in the file are created if they do not exist. A JSON file can be an array of row objects (same columns) or a full dataset, as in the JSON template.

Your schedule stays on your computer, in your browser (`localStorage`) or in a folder you choose ([how](docs/FOLDER-STORAGE.md)); it is never uploaded. The page itself loads its fonts from Google Fonts.

## Phase 2

Phase 1 is fully client-side. Phase 2 swaps `LocalDataSource` for a Supabase implementation of the same interface: Postgres for the model, Edge Functions as webhook receivers for GitHub and Azure DevOps, server-side evaluation with the same engine, and severity-based notifications. See [docs/PHASE-2.md](docs/PHASE-2.md) for the schema and the webhook flow.

## How this project is released

- Every push to `main` and every pull request runs lint, type-check, unit tests, build, end-to-end tests, layout QA at 14 widths, axe accessibility checks, and a live-setup check, plus a Windows job (type-check, unit tests, build, live setup) ([ci.yml](.github/workflows/ci.yml)).
- Deploys happen only from a `vX.Y.Z` tag, only after the same gates pass on that commit, and only if the tag matches `package.json` ([deploy.yml](.github/workflows/deploy.yml)). The deploy job then checks that the live page, its script bundle, and its stylesheet all load, and that the bundle contains the rule engine.
- [CHANGELOG.md](CHANGELOG.md), [Release checklist](docs/RELEASE-CHECKLIST.md), [Go/no-go](docs/GO-NO-GO.md), [Rollback runbook](docs/ROLLBACK-RUNBOOK.md).

## Accessibility

Keyboard: every control and every release strip is reachable; Enter opens details; Alt+←/→ (Shift for a day) moves a strip on the timeline as a what-if; Escape closes any overlay and returns focus. Focus is always visible (3px outline). Change class is shown by pattern as well as colour. Tap targets are at least 44×44px everywhere except inside the month grid, where release strips are 44px tall on touch screens and the "+N more" link meets the WCAG 2.2 AA minimum of 24×24px. CI runs axe (WCAG 2.2 AA rules) on every view and dialog at desktop and phone widths, and checks that Tab reaches the timeline strips.

In the month grid, a blackout, freeze, or maintenance window that covers only part of a day shades only that part of the cell (left edge 00:00, right edge 24:00); hover a band for its exact times.
