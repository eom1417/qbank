# Task registry

Owner of this file: task ids, status protocol, handoff format and the task index. Full specs are in
`docs/execution/tasks/`. Only the coordinator edits this file and `STATE.md`.

## 1. Status protocol

`NOT_STARTED` → `READY` (all hard dependencies VERIFIED and approvals recorded) → `IN_PROGRESS` →
`IMPLEMENTED` (code and tests written) → `VERIFIED` (task tests + `G check` green, evidence file
reviewed) → `INTEGRATED` (merged into `develop`, integration gate green) → `ACCEPTED` (its train
passed owner acceptance). `BLOCKED` at any point, with the reason. A failed attempt is recorded in
the evidence file and never erased. Progress is counted from these states, reported separately as
implementation, verification, integration and acceptance progress.

## 2. Spec format and package defaults

Each spec in `tasks/*.md` gives: objective · requirements · defects · dependencies (hard; soft in
brackets) · inputs and reuse · write scope · non-goals · steps · tests (negative tests marked ✗) ·
acceptance · evidence · effort and cost · next tasks. These fields are **inherited from the package
header unless the task overrides them**: risk, rollback, conflict group, parallel, agent capability,
approval. Every task produces `docs/execution/evidence/<TASK-ID>.md` (ACCEPTANCE §11).

Class: **I** implementation · **F** defect repair · **V** verification · **G** integration ·
**D** data protection · **A** acceptance · **O** optional (never on the critical path).
Effort: S ≤ ½ day · M ≈ 1–2 days · L ≈ 3–5 days of agent work (relative, not dates).
Cost: relative development-agent tokens and compute (low / med / high).

## 3. Handoff package (what a worker receives, nothing more)

Task spec · cited requirement and defect rows · cited decisions · frozen contract files · files in
its write scope · findings referenced by the spec · required tests · evidence template. The worker
returns the evidence file and a branch `wp/<TASK-ID>`; it never edits `TASKS.md`, `STATE.md` or files
outside its write scope.

## 4. Index (96 tasks in 21 work packages)

| Task | Title | Cl | Hard deps | Conflict group | ∥ | Approval | Eff/Cost |
| --- | --- | --- | --- | --- | --- | --- | --- |
| WP00-T01 | Record D1–D11 and SR as decisions | I | — | CG-EXEC | no | — | S/low |
| WP00-T02 | Independent review and owner approval of plan R2 and mode | A | WP00-T01 | CG-EXEC | no | A1 | S/low |
| WP00-T03 | Freeze baseline and open the batch branch | G | WP00-T02 | CG-EXEC | no | — | S/low |
| WP01-T01 | Revise and review the PREP 2024 evidence script | D | WP00-T02 | none (scratch) | yes | — | S/low |
| WP01-T02 | Run the evidence script once in the `backup` container | D | WP01-T01 | prod read | no | A2 | S/low |
| WP01-T03 | Move evidence off the server, verify manifest, store privately | D | WP01-T02 | none | no | — | S/low |
| WP01-T04 | Delete temporary evidence by its deadline | D | WP19-T02 or deadline | none | no | A3 | S/low |
| WP02-T01 | Truth schema, private render tool and critical-token list | I | WP00-T03 | CG-BENCH | yes | — | M/med |
| WP02-T02 | PREP 2024: visual truth for all 18 questions | V | WP02-T01, PDF available | CG-BENCH | yes | — | M/high |
| WP02-T03 | PREP 2022: visual truth for all questions | V | WP02-T01 | CG-BENCH | yes | — | L/high |
| WP02-T04 | Truth for the 8 pilot pages | V | WP02-T02, WP02-T03 | CG-BENCH | yes | — | S/med |
| WP02-T05 | Representative books and sealed holdout | A | WP00-T02 | none | yes | A4 | S/low |
| WP02-T06 | Committed hashes and non-content verdict format | I | WP02-T01 | CG-BENCH | yes | — | S/low |
| WP03-T01 | Fidelity scorer (rebuild) | I | WP02-T01, WP02-T03 | CG-BENCH | no | — | M/med |
| WP03-T02 | Negative controls NC-01..NC-10 | V | WP03-T01 | CG-BENCH | no | — | S/med |
| WP03-T03 | Release evidence record and implementation fingerprint | I | WP03-T01 | CG-GOV | yes | — | S/low |
| WP03-T04 | Block merge to `main` without passing evidence | I | WP03-T03 | CG-GOV | yes | A5 | S/low |
| WP03-T05 | Traceability for M43–M51 and a surface column | I | WP00-T03 | CG-TRACE | yes | — | M/low |
| WP04-T01 | Void corrupted items in unfinished sessions (D4) | I | WP00-T03 | CG-STUDY-SRV, CG-SCHEMA | yes | — | M/med |
| WP04-T02 | Read-only production inventory and dry run | D | WP02-T02, WP03-T01 | prod read | no | A6a | S/med |
| WP04-T03 | Reversible status batch tool | I | WP04-T01 | CG-WRITES | yes | — | M/med |
| WP04-T04 | Apply the containment batch | D | WP04-T02, WP04-T03, R0 released | prod write | no | A6 | S/low |
| WP04-T05 | Verify containment and session impact | V | WP04-T04 | none | no | — | S/low |
| WP05-T01 | Freeze the import-core and structure-map contracts | I | WP03-T02 | CG-C-CORE | no | — | M/high |
| WP05-T02 | Temporary old-vs-new comparison harness | I | WP05-T01 | CG-BENCH | yes | — | S/med |
| WP05-T03 | Core skeleton behind the existing seam, dev/test only | I | WP05-T01 | CG-CORE-USE | yes | — | S/low |
| WP06-T01 | Native elements with stable ids | I | WP05-T01 | CG-CORE-READ | no | — | M/med |
| WP06-T02 | Reading order per page | I | WP06-T01 | CG-CORE-READ | no | — | L/high |
| WP06-T03 | Ruled-table cells from trace rulings | I | WP06-T01 | CG-CORE-TABLE | yes | — | M/high |
| WP06-T04 | OCR routing onto elements | I | WP06-T01 | CG-CORE-OCR | yes | — | S/med |
| WP06-T05 | Second-engine critical-token check | I | WP06-T02 | CG-CORE-VERIFY | yes | — | M/med |
| WP07-T01 | Document survey and furniture | I | WP06-T01 | CG-CORE-MAP | yes | — | M/high |
| WP07-T02 | Question regions and boundaries | I | WP06-T02, WP07-T01 | CG-CORE-MAP | no | — | L/high |
| WP07-T03 | Numbering model | I | WP07-T02 | CG-CORE-MAP | no | — | M/med |
| WP07-T04 | Structure-map validator | I | WP05-T01 | CG-CORE-VALID | yes | — | M/med |
| WP08-T01 | Answer and explanation linking | I | WP07-T03 | CG-CORE-LINK | no | — | L/high |
| WP08-T02 | Cases, references, objectives, peer statistics | I | WP07-T02 | CG-CORE-LINK2 | yes | — | M/med |
| WP08-T03 | One media classification and ownership | I | WP07-T01 | CG-CORE-MEDIA | yes | — | M/high |
| WP08-T04 | Assembly into `PipelineReading` | I | WP08-T01, WP08-T02, WP08-T03 | CG-CORE-USE | no | — | M/med |
| WP09-T01 | Layered readiness and review reasons | I | WP08-T04, WP07-T04 | CG-READY | no | — | M/high |
| WP09-T02 | Clinical-integrity check | I | WP06-T05 | CG-READY2 | yes | — | M/med |
| WP09-T03 | Corpus gate run per book (G2) | V | WP09-T01, WP09-T02, WP06-T03 | CG-BENCH | no | — | M/high |
| WP09-T04 | Switch-over and DEC-54 amendment | G | WP09-T03 | CG-CORE-USE | no | A15 | S/med |
| WP09-T05 | Remove the old import internals | F | WP09-T04 | CG-OLD-IMPORT | no | — | M/med |
| WP10-T01 | Verify AI inventory and per-dispatch accounting | V | WP00-T03 | CG-AI | yes | — | S/med |
| WP10-T02 | AI structure proposals by element id (off by default) | I | WP05-T01, WP07-T04 | CG-AI | yes | — | M/med |
| WP10-T03 | Pilot protocol and privacy review | A | WP02-T04, WP10-T02 | none | yes | — | S/low |
| WP10-T04 | Run the ≤ 30-request pilot | V | WP10-T03 | none | no | A9 | S/med |
| WP10-T05 | Adoption decision | A | WP10-T04 | CG-AI | no | A9b | S/low |
| WP11-T01 | Reread matching by location and content | F | WP09-T04 | CG-WRITES | no | — | M/med |
| WP11-T02 | Unmatched and expired-original handling | F | WP11-T01 | CG-WRITES | no | — | S/med |
| WP11-T03 | Verify the six recovery operations stay distinct | V | WP11-T02 | none | yes | — | S/low |
| WP11-T04 | Production re-screening: dry run, then batch | D | WP11-T02, WP04-T03, R4 released | prod | no | A11, A10 | M/med |
| WP12-T01 | Study contract from Design Lab v2 | I | WP00-T03 | CG-PRODUCT | yes | A7 | M/med |
| WP12-T02 | Realistic synthetic study fixtures | I | WP00-T03 | CG-FIXTURES | yes | — | S/low |
| WP12-T03 | Screenshot baselines (Playwright, no new dependency) | I | WP12-T02 | CG-E2E-VIS | yes | — | S/med |
| WP13-T01 | Question and option rendering | F | WP12-T01, WP12-T02 | CG-EXAM-UI | no | — | M/med |
| WP13-T02 | Header flag, favourite, report | F | WP13-T01, WP16-T01 | CG-EXAM-UI | no | — | S/low |
| WP13-T03 | Media viewer in study | F | WP12-T01 | CG-DS | yes | — | M/med |
| WP13-T04 | Highlights | I | WP12-T01 | CG-HL | yes | — | L/high |
| WP13-T05 | Elimination | I | WP12-T01, WP13-T01 | CG-EXAM-UI | no | — | M/med |
| WP13-T06 | Notes, report detail, text size, keyboard, touch tools | I | WP13-T02 | CG-EXAM-UI | no | — | M/med |
| WP13-T07 | Real iPhone Safari verification | A | WP13-T03..T06 | none | no | — | S/low |
| WP14-T01 | Navigation contract and server data | I | WP12-T01, WP04-T01 | CG-C-STUDY | no | — | S/med |
| WP14-T02 | Navigator for Tutor and Exam | I | WP14-T01, WP13-T01 | CG-STUDY-WEB | no | — | M/med |
| WP14-T03 | Pre-finish review | I | WP14-T02 | CG-STUDY-WEB | no | — | M/med |
| WP15-T01 | Verify classification; add the delete test | V | WP00-T03 | CG-LIB | yes | — | S/low |
| WP15-T02 | Facets contract and server cascade | F | WP00-T03 | CG-C-STUDY, CG-Q-SRV | no | — | M/med |
| WP15-T03 | Cascading setup UI | F | WP15-T02 | CG-STUDY-WEB | no | — | M/med |
| WP15-T04 | Pool consistency and Incident C regression | V | WP15-T03 | none | yes | — | S/low |
| WP16-T01 | Invited learner marks and reports (RC-11) | F | WP00-T03 | CG-Q-SRV | yes | — | S/low |
| WP16-T02 | Invitation scope by source and year | I | decision A12 | CG-INVITE | yes | A12 | M/med |
| WP16-T03 | Authorization matrix tests (G5) | V | WP16-T01, WP13-T04 | none | yes | — | M/med |
| WP16-T04 | Two real accounts on a non-production instance | A | WP16-T03 | none | no | — | S/low |
| WP17-T01 | Resolve open product decisions for goals and rounds | A | WP00-T02 | none | yes | A12 | S/low |
| WP17-T02 | Unique-question goal and remaining workload | F | WP00-T03 | CG-REM | yes | — | S/low |
| WP17-T03 | Weekly review set rule | F | WP17-T01 | CG-ROUNDS | no | — | S/low |
| WP17-T04 | Weekly shared examination | I | WP17-T01 | CG-ROUNDS | no | — | M/med |
| WP17-T05 | Monthly pool and covered-topic blueprint | I | WP17-T01 | CG-ROUNDS | no | — | M/med |
| WP17-T06 | Real iPhone push receipt and schedule | A | WP17-T02 | none | yes | — | S/low |
| WP18-T01 | Retention repairs (D2) with fake-clock tests | F | WP00-T03 | CG-RET | yes | — | M/med |
| WP18-T02 | One-time over-age cleanup in production | D | WP18-T01, R3 released | prod | no | A14 | S/low |
| WP18-T03 | Import performance baseline and measured fixes | V | WP09-T04 | CG-CORE-* (read only) | yes | — | M/med |
| WP18-T04 | Study performance baseline | V | WP14-T03 | none | yes | — | S/low |
| WP18-T05 | Progress never 100% while running | F | WP00-T03 | CG-SRC-WEB | yes | — | S/low |
| WP18-T06 | Isolated backup restore drill | V | WP00-T03 | none | yes | A16 | S/low |
| WP19-T01 | Integrated regression G1–G7 per train | G | train tasks VERIFIED | CG-EXEC | no | — | M/med |
| WP19-T02 | Holdout run (R4 only) | A | WP09-T03, WP02-T05 | CG-BENCH | no | — | S/med |
| WP19-T03 | Full product journey on real content | A | WP19-T01 | none | no | — | M/med |
| WP19-T04 | Independent review (`boundary-review`) | V | WP19-T01 | none | yes | — | S/med |
| WP19-T05 | Release candidate freeze | G | WP19-T01..T04 | CG-EXEC | no | — | S/low |
| WP20-T01 | Backup verification before release | V | WP19-T05 | none | no | — | S/low |
| WP20-T02 | Owner acceptance checklist (G8) | A | WP20-T01 | none | no | A13a | S/low |
| WP20-T03 | Merge `develop` → `main` and deploy | G | WP20-T02 | CG-EXEC | no | A13 | S/low |
| WP20-T04 | Production verification | A | WP20-T03 | none | no | — | S/low |
| WP20-T05 | Post-release cleanup | D | WP20-T04 | CG-EXEC | no | A3 if evidence | S/low |

WP19 and WP20 run once per release train (MASTER_PLAN §5); their evidence files are suffixed
with the train (`WP20-T03-R1.md`).

## 5. Integration-first amendment (2026-12-19): status overrides

| Tasks | Status | Why |
| --- | --- | --- |
| WP05-T01..T03, WP06-T01..T05 | PENDING-EVAL | An engine may replace the physical reading; if adopted, WP06 becomes one adapter task (+ WP06-T05 re-assessed) |
| WP07-T01..T04, WP08-T01..T04, WP09-T01..T05, WP10-T02 | PENDING-EVAL | Scope depends on insertion level L2 vs L3 (`DOC_ENGINE_EVALUATION.md` §A) |
| WP12-T01..T03, WP13-T01..T07, WP14-T01..T03 | PENDING-MCQ-EVAL | Opportunity B, separate round; no research yet |

New evaluation tasks (Opportunity A; specs in `DOC_ENGINE_EVALUATION.md` §E):

| Task | Title | Cl | Hard deps | Approval |
| --- | --- | --- | --- | --- |
| EV-T01 | Isolated 8 GiB / 4 vCPU environment; pinned install and model download, then offline | V | owner environment | B2, B3 |
| EV-T02 | Physical screening on 16 pages (Docling, MinerU basic; docling.rs resource-only if licences confirmed) | V | EV-T01, PDFs (B1, B4) | — |
| EV-T03 | Whole-book resource run of survivors under the limit | V | EV-T02 | — |
| EV-T04 | L2 adapter in a dev-only harness + fidelity scorer vs current core | V | EV-T03, WP02-T02/T03, WP03-T01 | — |
| EV-T05 | Adoption decision (INTEGRATE engine, L2 or L3) and revision of WP05–WP10 | A | EV-T04 | owner |
