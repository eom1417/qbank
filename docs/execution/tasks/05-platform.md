# Task specs: WP15–WP18 (filters, sharing, goals and rounds, retention and performance)

Defaults: risk medium · rollback: redeploy previous `main`; contract fields are additive ·
capability: routine model · KEEP components are verified, not rebuilt (COMPONENTS C24–C31).

## WP15 Classification and cascading filters (train R2)

#### WP15-T01 Verify classification; add the delete test
- **Req:** CLS-01..03 · **Defects:** DF-24. Run existing tag tests; add `DELETE /api/tags/:id` test (links removed, questions kept, saved scopes updated); ✗ another account's tag → 404.

#### WP15-T02 Facets contract and server cascade
- **Req:** FLT-01, FLT-02 · **Defects:** DF-22, DF-23. **Write scope:** `contracts/study.ts` (StudyScope gains `editionYears`, `examYears`, `sourceIds` optional), `questions/adapters/{study-pool,study-facets}.ts`, `/api/study/facets` (existing route; no new endpoint). Each dimension's values and counts computed with all upstream picks, eligibility, `libraryOf`, kind, the learner's own marks and favourites; returns books with edition year; counts labelled "up to"; old saved scopes keep their meaning.
- **Tests:** 2022+2024 books: `editionYears=[2024]` returns only the 2024 book; ✗ invited learner never sees owner marks in facets.

#### WP15-T03 Cascading setup UI
- **Req:** FLT-03. `use-scope-choices.ts` uses server facets only; stale picks removed with a one-line notice; valid picks kept; request sequence numbers ignore out-of-order replies; edition year vs exam year labelled distinctly.

#### WP15-T04 Pool consistency and Incident C regression
- **Req:** FLT-04, FLT-05. Integration: preview count = pool size used by session start for the same scope; requested size smaller than the pool shown as such. E2E: pick 2022 then 2024 → 2022 removed with notice; only 2024 book offered.

## WP16 Shared study and authorization (R1 for T01, R2 for the rest)

#### WP16-T01 Invited learner marks and reports (RC-11)
- **Req:** STU-06, SHR-01 · **Defects:** DF-10. **Write scope:** mark and report use-cases in `questions` (owner check → `libraryOf`-based access for the learner's own mark row). Test-first from the Round 2 reproduction. ✗ learner's mark never visible to the owner; ✗ stranger 404.

#### WP16-T02 Invitation scope by source and year — **Approval A12**
- **Req:** SHR-04. Only if the owner confirms: `CreateInviteRequest` gains optional `sourceIds`/`editionYears`; `libraryOf` and the pool apply them; old invites unchanged. If declined: requirement closed as declined in REQUIREMENTS.

#### WP16-T03 Authorization matrix (G5)
- **Req:** SHR-02, SHR-03. Owner · active learner · revoked learner · stranger × banks, sources, questions, media, sessions, marks, notes, highlights, reports, eliminations, goals, rounds; positive and negative; neutral 404.

#### WP16-T04 Two real accounts on a non-production instance
- **Req:** SHR-05. Invite, accept with code, study, mark, highlight, revoke; record results.

## WP17 Goals, reminders and rounds (train R2)

#### WP17-T01 Resolve open product decisions — **Approval A12**
- Ask the owner, once, the REQUIREMENTS §6 questions (RND-01 set size with the union rule; RND-02 weekly exam; RND-03 pool and blueprint; D4 answered-voided scoring; SHR-04). Record answers as DEC rows. No invented policy.

#### WP17-T02 Unique-question goal and remaining workload
- **Req:** GOL-01, GOL-02 · **Defects:** DF-25, DF-26. `answeredBetween` counts distinct `question_id` (voided excluded); GoalCard shows remaining questions per remaining chosen day in the learner's zone. ✗ answering the same question twice counts once.

#### WP17-T03 Weekly review set rule
- **Req:** RND-01 · **Defects:** DF-27. Implement the decided rule in `round-draw.ts` (proposed: deduplicated union of the consenting learners' selected flags within the round pool, filled from the pool only if the owner allows); set frozen once drawn; nobody learns who flagged what.

#### WP17-T04 Weekly shared examination
- **Req:** RND-02. Only if confirmed: weekly `exam` kind on the same frozen set and versions; results private until both submitted and consented. Reuses `startRound`, no second engine.

#### WP17-T05 Monthly pool and covered-topic blueprint
- **Req:** RND-03. Per decision: draw from the designated assessment pool, proportional to the topics covered in the month's weekly sets; avoid questions any member answered when alternatives exist; same set and versions for all; private results; consent comparison (existing).

#### WP17-T06 Real iPhone push receipt and schedule
- **Req:** GOL-04 · **Defects:** DF-31. Installed PWA on iPhone: permission, test push, a scheduled slot received within its window, sign-out stops reminders; record device and iOS version.

## WP18 Retention, performance, operations

#### WP18-T01 Retention repairs (D2) with fake-clock tests
- **Req:** RET-01..03 · **Defects:** DF-21, DF-32. **Write scope:** CG-RET. Expiry set for every finished outcome (including `partial_failure` and exception-`failed`) to finish + 7 days; abandoned/stalled jobs (no progress for 24 h, not claimed) finished as failed and expire normally; `import_page.content` cleared to page number, status and counts when the original is purged; step cache capped at 7 days from first write (no refresh extension); `pipeline_facts` details carry codes and ids, not source sentences; OS temp dirs `qbank-read-*` older than 1 day swept at worker start. DEC-14 marked superseded by D2.
- **Tests:** fake clock at day 6 (kept) and day 8 (gone) for each artifact; ✗ questions, media, cases, versions, sessions, marks, notes, highlights unchanged.

#### WP18-T02 One-time over-age cleanup in production — **Approval A14**
- After R3 ships, the regular purge runs; record row counts and freed bytes before and after; dry-run count first.

#### WP18-T03 Import performance baseline and measured fixes
- **Req:** PRF-01. Per page: time, peak memory, temp disk, OCR count, repeated renders; on the corpus with the new core; fix only measured hot spots; concurrency limit recorded for the server.

#### WP18-T04 Study performance baseline
- **Req:** PRF-02. p95 for session start, navigation, answer, marks, highlights, media, facets, resume with 2 concurrent learners; no cache that could serve stale authorization.

#### WP18-T05 Progress never 100% while running
- **Req:** PRF-03 · **Defects:** DF-28. Cap a running step's share below 100; unit test for done == total while running.

#### WP18-T06 Isolated backup restore drill — **Approval A16 (read backup archive)**
- **Req:** OPS-01. ACCEPTANCE §12 on a copy of the newest archive in a throwaway local database and volume; never production.
