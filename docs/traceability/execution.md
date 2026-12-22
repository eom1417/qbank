# Execution requirements: status and evidence (2026-12-22)

One row per id of `docs/execution/REQUIREMENTS.md`, checked against the release candidate.
**Status:** `verified` built, with the test that proves it · `built` built, no test proves all of
it · `partial` part of it is missing · `open` not built · `owner` waits for an owner decision,
book or device. File names are under `tests/`; `i/` = `integration/`, `u/` = `unit/`.

## Study, navigation, filters, sharing, goals

| Id     | Status   | Evidence or what is missing                                                                                            |
| ------ | -------- | ---------------------------------------------------------------------------------------------------------------------- |
| STU-01 | partial  | No `study-contract.md` with SC ids; the accepted prototype is the contract, compared screen by screen                  |
| STU-02 | verified | `u/web/study-question-view.test.ts`                                                                                    |
| STU-03 | verified | `u/web/study-question-view.test.ts`                                                                                    |
| STU-04 | verified | `i/study-highlights.test.ts`, `i/study-highlight-edits.test.ts`, `u/web/highlight-sync.test.ts`; real iPhone is STU-10 |
| STU-05 | verified | `i/study-elimination.test.ts`                                                                                          |
| STU-06 | verified | `i/study-item-marks.test.ts`                                                                                           |
| STU-07 | verified | `i/study-item-notes.test.ts`, `i/study-item-marks.test.ts`                                                             |
| STU-08 | built    | `design-system/components/xr/study` viewer; gestures need the real iPhone                                              |
| STU-09 | built    | Text size saved to the account (`i/account.test.ts`); shortcuts in the study workspace                                 |
| STU-10 | owner    | Real iPhone Safari check                                                                                               |
| STU-11 | verified | One engine and one workspace for Tutor, Exam and links: `u/web/xr-take-view.test.ts`                                   |
| STU-12 | verified | Counts only from real answers of three or more members: `i/study-rounds.test.ts`                                       |
| STU-13 | verified | `i/study-exam.test.ts`, `i/study-session-map.test.ts`                                                                  |
| NAV-01 | partial  | Voided and selected-not-submitted have no mark of their own in the navigator                                           |
| NAV-02 | verified | `i/study-session-map.test.ts`                                                                                          |
| NAV-03 | partial  | Totals, unanswered and flagged are shown; voided is not (see CNT-01)                                                   |
| NAV-04 | verified | `i/study-exam.test.ts`, `i/study-progress.test.ts`                                                                     |
| CLS-01 | verified | `i/study-categories.test.ts`                                                                                           |
| CLS-02 | verified | `i/tag-management.test.ts`, `i/taxonomy.test.ts`                                                                       |
| CLS-03 | verified | `i/ai-classes-any-field.test.ts`                                                                                       |
| FLT-01 | verified | `i/study-cascade.test.ts`, `i/question-exam-year.test.ts`                                                              |
| FLT-02 | verified | `i/study-categories.test.ts`, `i/study-builder.test.ts`                                                                |
| FLT-03 | verified | `i/study-cascade.test.ts`, `u/web/study-scope.test.ts`                                                                 |
| FLT-04 | verified | `i/study-builder.test.ts`, `i/study-cascade.test.ts`                                                                   |
| FLT-05 | verified | `i/study-cascade.test.ts`                                                                                              |
| SHR-01 | verified | `i/study-item-marks.test.ts`, `i/study-item-notes.test.ts`, `i/study-shared-question.test.ts`                          |
| SHR-02 | verified | `i/study-invites.test.ts`, `i/study-shared-question.test.ts`                                                           |
| SHR-03 | verified | `i/study-revocation.test.ts`, `i/study-highlights.test.ts`                                                             |
| SHR-04 | verified | Edition years: `i/study-invite-years.test.ts`; a single source is reached by its year only                             |
| SHR-05 | verified | Two test accounts on an isolated database in every sharing test above                                                  |
| GOL-01 | verified | `i/weekly-goals.test.ts`, `i/goal-schedule.test.ts`                                                                    |
| GOL-02 | verified | `u/web/goal-pace.test.ts`                                                                                              |
| GOL-03 | verified | `i/goal-schedule.test.ts`, `i/weekly-goals.test.ts`                                                                    |
| GOL-04 | owner    | Reminder received on a real iPhone                                                                                     |
| RND-01 | verified | `i/study-rounds-union.test.ts`                                                                                         |
| RND-02 | verified | `i/study-rounds-union.test.ts`                                                                                         |
| RND-03 | owner    | Monthly assessment works (`i/study-rounds.test.ts`); the independent pool and blueprint are undefined                  |

## Import fidelity, readiness, recovery, AI

The import core rebuild (WP05 to WP09) is not part of this release: the reader is the one already in
production. Wrong text in ready questions of PREP 2022 and PREP 2024 is **not** resolved.

| Id                             | Status   | Evidence or what is missing                                                                           |
| ------------------------------ | -------- | ----------------------------------------------------------------------------------------------------- |
| IMP-01, IMP-02, IMP-05, IMP-07 | open     | WP06, WP07                                                                                            |
| IMP-03                         | partial  | Table rows without headers are held: `u/sources/defects.test.ts`                                      |
| IMP-04                         | verified | `i/ocr-gaps.test.ts`, `i/reading-poor-scans.test.ts`                                                  |
| IMP-06                         | partial  | Map before reading: `i/import-map-first.test.ts`; no validated structure map                          |
| IMP-08, IMP-09                 | partial  | Known leaks are held: `u/sources/defects.test.ts`; DF-01, DF-03, DF-06 open                           |
| IMP-10                         | open     | DF-09                                                                                                 |
| IMP-11                         | verified | `i/study-pictures.test.ts`                                                                            |
| IMP-12, IMP-13                 | open     | DF-07, DF-08                                                                                          |
| IMP-14, IMP-15                 | open     | Needs independent truth (GOV-04) and the rebuilt core                                                 |
| RDY-01                         | partial  | Reasons settled one by one: `i/question-resolve.test.ts`; DF-04 open                                  |
| RDY-02, RDY-04                 | open     | WP09                                                                                                  |
| RDY-03                         | verified | `i/ai-off.test.ts`                                                                                    |
| RDY-05                         | verified | `i/reimport-edited.test.ts`                                                                           |
| CNT-01                         | partial  | Rule and columns: `i/study-voided.test.ts`; nothing voids items until a containment batch is approved |
| CNT-02, REC-04                 | owner    | Production dry run and batch need separate approval (D11)                                             |
| REC-01                         | verified | `i/reread.test.ts`, `i/ai-enhance.test.ts`                                                            |
| REC-02                         | partial  | Unmatched held questions set aside: `i/reread.test.ts`; DF-11 open                                    |
| REC-03                         | verified | `i/reread.test.ts`                                                                                    |
| AI-01                          | built    | No test covers every dispatch, retry and fallback                                                     |
| AI-02                          | open     | WP10                                                                                                  |
| AI-03                          | verified | `i/ai-off.test.ts`, `i/ai-consent.test.ts`                                                            |
| AI-04                          | owner    | Paid pilot not authorized                                                                             |
| AI-05                          | verified | `i/provider-isolation.test.ts`                                                                        |

## Governance, retention, performance, release

| Id                                     | Status   | Evidence or what is missing                                                                            |
| -------------------------------------- | -------- | ------------------------------------------------------------------------------------------------------ |
| GOV-01, GOV-02                         | partial  | Release directive of 2026-12-22 approves the work; D1 to D11 are not DEC rows yet                      |
| GOV-03, GOV-05                         | owner    | Evidence access; sealed holdout books                                                                  |
| GOV-04, GOV-07, GOV-08, GOV-09, GOV-10 | open     | WP02, WP03 (fidelity gate)                                                                             |
| GOV-06                                 | verified | Secret scan and git-ignored `.data`                                                                    |
| GOV-11                                 | partial  | This file; FR, UI, JY and UAT rows by `u/docs/traceability.test.ts`                                    |
| RET-01, RET-02                         | partial  | Units and original forgotten after 7 days: `i/import-blocks.test.ts`; DF-21 open for partly read files |
| RET-03                                 | verified | `i/reread.test.ts` (original gone, questions and owner work kept)                                      |
| RET-04                                 | owner    | One-time production cleanup                                                                            |
| RET-05                                 | owner    | Follows GOV-03                                                                                         |
| PRF-01                                 | open     | WP18                                                                                                   |
| PRF-02                                 | built    | Measured on the release candidate only, no gate                                                        |
| PRF-03                                 | verified | `u/web/import-progress.test.ts`                                                                        |
| OPS-01                                 | verified | Isolated restore rehearsed 2026-12-22 from a production backup; `i/backups.test.ts`                    |
| OPS-02                                 | verified | No infrastructure file changed                                                                         |
| REL-01                                 | partial  | Release checks run by hand; no per-train ladder                                                        |
| REL-02                                 | verified | Additive migrations, rehearsed down and up on populated copies                                         |
| REL-03                                 | partial  | End-to-end journeys on synthetic books, not on the owner's real ones                                   |
