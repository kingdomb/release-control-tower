# Go / no-go

Decided by the release manager before tagging. Any **No** on a must-have stops the release.
Record the outcome and the date in the release pull request.

| # | Criterion | Must-have | Evidence |
| --- | --- | --- | --- |
| 1 | CI green on the exact commit to be tagged (lint, types, unit, build, e2e, layout QA, axe) | Yes | Link to the CI run |
| 2 | Seed data shows exactly the eight planted conflicts, one per expected rule | Yes | `generate.test.ts` and `acceptance.spec.ts` in the CI run |
| 3 | No open critical or high defects against this version | Yes | Issue tracker filter |
| 4 | Version, tag, and changelog agree | Yes | `package.json`, `CHANGELOG.md`; the deploy workflow also enforces tag = version |
| 5 | Stored-data compatibility checked: existing browser data loads, or is reset with the version guard | Yes | Manual check with data saved by the previous release |
| 6 | Layout QA screenshots reviewed by a person | Yes | Notes in the PR |
| 7 | No real employer, client, or person in data, copy, or screenshots | Yes | Seed vocabulary test; screenshot review |
| 8 | Rollback path confirmed: previous tag exists and its deploy succeeded | Yes | Link to the previous deploy run |
| 9 | Release falls outside any personal blackout (do not ship before being unavailable) | No | Calendar |
| 10 | README and docs updated for any user-visible change | No | Diff |

**Decision:** Go / No-go — name — date

## Release record

| Version | Date | Decision | Notes |
| --- | --- | --- | --- |
| v0.1.0 | 2026-10-07 | Go | First release. Decision taken on CI run 37586468077 (merge commit); the tag was then placed on the following docs-only commit, whose gates passed in the deploy run 37588476673. Criterion 8 not applicable (no previous tag). Deviations: no pull request (milestones merged locally), so criteria 5 and 6 evidence is in the release report, not PR notes. |
| v0.1.1 | 2026-10-07 | Go | Fixes from the v0.1.0 release review. CI on the merge: run 37589958382 (151 unit, 17 e2e). The tag goes on the commit containing this record once CI passes on it; the deploy run re-runs every gate on that commit. Criterion 8: v0.1.0 deploy succeeded (run 37588476673). |
| v0.2.0 | 2026-12-25 | Go | Milestones and critical path, DORA metrics from real releases, use from an empty start, folder storage with tamper detection, live copy setup for Linux and Windows. Decision by the repository owner. CI on the release commit's parent: run 51736500276 (217 unit, 30 e2e, layout QA, axe, live-setup check; Windows job green). The tag goes on the commit containing this record once CI passes on it; the deploy run re-runs every gate. Includes the v0.1.1 fixes, which were recorded as Go but never tagged, so the site moves from v0.1.0. Criterion 8: v0.1.0 deploy succeeded (run 37588476673). Deviations: no pull request (branches merged locally); criterion 5 is covered by automated upgrade tests for data saved by schema versions 1 and 2, not a manual check; criterion 6 screenshots were reviewed during development by the AI assistant that built the change, not separately by a person. Deployed by run 51737430602 (gates on Linux and Windows, build, deploy, live smoke test all green). Known gap: reopening a real folder after a browser restart is not covered by automated tests (the test browser cannot show the permission prompt); it was exercised by hand on Linux Mint with Chrome. |
| v0.2.1 | 2026-12-25 | Go | Node.js and sync problems now announce themselves; phone list header fix. Decision by the repository owner ("if you need to change anything then push and deploy it"). CI on the merge: run 51740142747 (222 unit, 31 e2e, live-setup check; Windows job green). The tag goes on the commit containing this record once CI passes on it; the deploy run re-runs every gate. Criterion 8: v0.2.0 deploy succeeded (run 51737430602). Same deviations as v0.2.0: no pull request, screenshots reviewed by the AI assistant that built the change. Not exercised on a real Windows desktop: start.cmd, sync.cmd and the Task Scheduler entry (the Windows CI job covers build, tests and setup only). |
| v0.3.0 | 2026-12-25 | Go | Repeating and editable windows, editable bookings, renaming teams and products, systems on screen, spare time in working hours, DORA by team and by product. Decision by the repository owner ("when you are done push and deploy everything"). CI on the release commit's parent: run 51747704869 (240 unit, 36 e2e, live-setup check; Windows job green). The tag goes on the commit containing this record once CI passes on it; the deploy run re-runs every gate. Criterion 8: v0.2.1 deploy succeeded (run 51741032404). An earlier push of this work (run 51746398294) failed one end-to-end test whose expected guide wording had changed; it was corrected before tagging, and the same review found and fixed an ordering weakness in folder saves (backup now written before the manifest). Stored data moves to schema version 4, covered by automated upgrade tests for versions 1 to 3 and for data folders written by 0.2.x. Same deviations as v0.2.0: no pull request, screenshots reviewed by the AI assistant that built the change. |
