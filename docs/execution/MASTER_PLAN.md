# QBank recovery: master execution plan

**Revision:** R1 (draft, 2026-12-19) · **Status:** awaiting independent review and owner approval.
**Mode now:** PLANNING ONLY. No task may start until `STATE.md` records the owner's approval of R1.

Canonical files (one fact, one home):

| File | Owns |
| --- | --- |
| `docs/execution/MASTER_PLAN.md` | mission, scope, stages, dependencies, modes, coordination, release, completion |
| `docs/execution/REQUIREMENTS.md` | owner decisions D1–D11, requirement ids, status, links to tasks and tests |
| `docs/execution/DEFECTS.md` | confirmed and suspected defects, root cause, fixing task, regression test |
| `docs/execution/TASKS.md` | task index, status protocol, handoff format; specs in `docs/execution/tasks/*.md` |
| `docs/execution/ACCEPTANCE.md` | gates G1–G8, metrics, negative controls, checklists, rollback rules |
| `docs/execution/STATE.md` | live state: baseline, current stage, ready tasks, approvals, next step |
| `docs/execution/evidence/<TASK-ID>.md` | one evidence report per task (created when the task runs) |

Existing documents keep their roles: `docs/DECISIONS.md` (decision record; D1–D11 are
transcribed by `S01-T03`), `BLUEPRINT.md` (owner map), `docs/traceability/` (spec rows; gains a
`surface` column in `S04-T05`), `docs/PLAN.md` (M0–M51 history, not changed by this plan).

## 1. Mission

Bring QBank to verified conformance with every approved requirement: faithful imports with honest
readiness, the approved Design Lab study experience on one engine, correct cascading filters,
working shared study, goals, reminders and assessments, seven-day temporary retention, all with
objective evidence, ending in an owner-accepted, production-verified release. Finite tests do not
prove the absence of undiscovered defects; known limitations are reported, never hidden.

## 2. Scope and boundaries

**In scope:** everything in `REQUIREMENTS.md` and `DEFECTS.md`. **Out of scope:** new features not
listed there; infrastructure changes (Proxmox, Ubuntu, Remote, Caddy, networking); a second
extraction pipeline, study engine or classification system; vector stores, agent platforms,
permanent archives, new queues or microservices; peer answer-choice statistics (deferred, D6).

**Architecture boundaries (non-negotiable):**

1. One extraction pipeline: native MuPDF reading → one evolved `DocumentMap` (structure map) →
   detection and linking guided by it → validator → readiness → save. AI only proposes structure
   referencing source element ids; question text always comes from source elements.
2. One canonical question model (`question`, `question_case`, `media`, `question_version`);
   additive nullable columns only.
3. One study engine (`exam-ui/QuestionCard` and the server-owned session) for Tutor, Exam and
   take, across four skins that change tokens and layout only (DEC-32).
4. One filtering contract: the existing `studyPool`/`poolQuery` and the existing facets/preview
   routes, extended.
5. One media path and one media viewer (`MediaViewer` + `Dialog`, extended).
6. Genesis limits everywhere (400 lines per file, 50 per function, complexity 10, no copies, no
   bypass markers); guards are never weakened.
7. No book-specific logic: PREP books are test material only.

## 3. Stages

| Stage | Objective | Tasks | Hard dependencies | Approval gate | Parallel |
| --- | --- | --- | --- | --- | --- |
| S01 | Approve and freeze the plan; record decisions | 3 | — | Plan R1 | no |
| S02 | Temporary PREP 2024 incident evidence (D1) | 4 | S01 | Script run, deletion | no |
| S03 | Independent ground truth and sealed holdout | 6 | S02 (for 2024), S01 | Holdout sealing | partly |
| S04 | Enforceable fidelity gate and governance | 6 | S01; T01/T02 need S03-T03 | Hook/CI change | partly |
| S05 | Containment of confirmed corrupted content (D4, D11) | 5 | S03, S04-T01 | Batch application | partly |
| S06 | Reading engine: native lines, reading order, tables, verification | 9 | S04-T01 | — | partly |
| S07 | Document map: identity, ownership, relations, validator | 6 | S06-T01 | — | partly |
| S08 | Question detection and boundaries | 5 | S07-T02 | Migration | partly |
| S09 | Answer, explanation, case and reference linking | 4 | S08-T01 | — | partly |
| S10 | Educational media vs decorative content | 5 | S07-T01 | Cleanup batch | partly |
| S11 | AI inventory, accounting, bounded pilot (≤30) | 7 | S03-T04, S07-T01 | Pilot run, adoption | partly |
| S12 | Readiness and clinical-content integrity | 4 | S06-T07, S08, S09, S10 | DEC-54 amendment text | partly |
| S13 | Safe reread, repair and recovery | 4 | S12, S05-T01 | Re-screening batch | partly |
| S14 | Design Lab contract and test fixtures | 4 | S01 | Contract (D5 gestures) | yes |
| S15 | Study presentation and tools | 15 | S14-T01 | Migration | yes |
| S16 | Question navigator and pre-finish review | 6 | S14-T01, S05-T02 | — | yes |
| S17 | Classification verification and cascading filters | 6 | S01 | — | yes |
| S18 | Shared study and authorization | 5 | S01 | — | yes |
| S19 | Goals, reminders and shared assessments | 7 | S01 | Open product decisions | yes |
| S20 | Performance, storage and seven-day retention | 6 | S01; T01 after S06 | Retention cleanup | yes |
| S21 | Integration, regression and independent acceptance | 6 | all stages in scope | Holdout run | partly |
| S22 | Release, owner acceptance, production verification | 7 | S21 | Merge, deploy, cleanup | no |

**Total: 22 stages, 133 tasks.** Entry and exit criteria per task are in `docs/execution/tasks/`.
Stage exit = every task in it VERIFIED and its gate evidence recorded.

## 4. Dependency graph (stage level)

```mermaid
graph TD
  S01 --> S02 --> S03
  S01 --> S14 --> S15 --> S16
  S01 --> S17
  S01 --> S18
  S01 --> S19
  S01 --> S20
  S03 --> S04 --> S06 --> S07 --> S08 --> S09 --> S12
  S03 --> S05
  S04 --> S05
  S05 --> S16
  S07 --> S10 --> S12
  S07 --> S11
  S03 --> S11
  S11 -. adoption decision .-> S07
  S06 --> S12
  S12 --> S13
  S05 --> S13
  S06 --> S15
  S13 --> S21
  S15 --> S21
  S16 --> S21
  S17 --> S21
  S18 --> S21
  S19 --> S21
  S20 --> S21
  S21 --> S22
```

No cycles: the dotted S11 → S07 edge is a later, optional revision of S07 behaviour through task
`S11-T07`, which depends on the adoption decision `S11-T06`, not on S07 completing again.

**Critical path:** S01 → S02 → S03-T02 → S04-T01 → S06-T01 → S06-T02 → S06-T03 → S07-T01 →
S07-T02 → S08-T01 → S09-T02 → S12-T01 → S13-T03 → S21-T03 → S22. Everything else runs beside it.

**Integration barriers:** (B1) contracts frozen before fan-out: `src/contracts/study.ts` by
S16-T01/S17-T02, `src/contracts/document-map.ts` by S07-T01, `src/contracts/questions.ts` by
S08-T03; (B2) migrations are applied one at a time through the coordinator, in task order;
(B3) the fidelity scorer and negative controls (S04-T01/T02) exist before any import change is
VERIFIED; (B4) the holdout runs only at S21-T03.

## 5. Release trains (never mix import and study changes in one release)

| Train | Content | Earliest after |
| --- | --- | --- |
| R0 Safety | S04 gate, S05 voiding (D4) and containment code | S05-T02 VERIFIED |
| R1 Study | S14–S16, S18-T01 (invited-learner marks) | S16 VERIFIED |
| R2 Filters and sharing | S17, S18, S19 fixes | their stages VERIFIED |
| R3 Retention | S20-T02/T03 | S20-T03 VERIFIED |
| R4 Import fidelity | S06–S13, S10 cleanup | S21-T03 holdout pass |

Each train climbs the ACCEPTANCE §1 ladder separately; the owner decides each merge to `main`.
S22 runs once per train; the final completion claim (§10) needs all five trains.

## 6. Conflict groups (one writer at a time per group)

| Group | Write scope |
| --- | --- |
| CG-READ | `src/server/capabilities/sources/adapters/{stext,readers,placed-images}.ts`, `sources/domain/{lines,columns,page}.ts`, `sources/detection/lines/*` |
| CG-MAP | `sources/domain/document-map/*`, `src/contracts/document-map.ts`, `sources/use-cases/{map-document,map-first}.ts` |
| CG-DETECT | `sources/detection/roles/*`, `sources/detection/link/*`, `sources/detection/checks/*`, `sources/domain/{running-lines,labels,key-lines}.ts` |
| CG-MEDIA | `sources/domain/{media-links,media-regions,media-limits}.ts`, `sources/domain/pipeline/{filler,placement,image-class}.ts`, `sources/adapters/page-regions.ts`, `sources/use-cases/keep-media.ts` |
| CG-READY | `src/server/capabilities/questions/domain/{imported,triaged}.ts`, `sources/domain/{screening,defects}.ts`, `sources/domain/pipeline/statuses.ts` |
| CG-WRITES | `questions/adapters/{question-writes,reread-aside}.ts`, batch tooling `scripts/batches/*` |
| CG-AI | `sources/domain/pipeline/{lessons/*,approved-models.ts}`, `sources/use-cases/run-lesson.ts`, `providers/domain/permitted-ai.ts` |
| CG-SCHEMA | `migrations/*`, `src/server/platform/db/schema.ts` (coordinator-serialized) |
| CG-C-STUDY / CG-C-Q | `src/contracts/study.ts` / `src/contracts/questions.ts` (frozen by the owning task) |
| CG-STUDY-SRV | `src/server/capabilities/study/*` (except rounds) |
| CG-ROUNDS | `study/use-cases/round-*.ts`, `study/domain/round-*.ts` |
| CG-Q-SRV | `questions/http/*`, `questions/use-cases/{question-actions,notes}.ts`, `questions/adapters/{study-pool,study-facets,library-choices}.ts` |
| CG-EXAM-UI / CG-STUDY-WEB | `src/web/capabilities/exam-ui/*` / `src/web/capabilities/study/*` |
| CG-DS | `src/web/design-system/*` |
| CG-I18N | `src/web/platform/i18n/catalog-*.ts` (append-only blocks, merged by the coordinator) |
| CG-REM | `src/server/capabilities/reminders/*`, `src/web/capabilities/reminders/*` |
| CG-RET | `sources/worker.ts`, `sources/adapters/{import-repository,import-blocks,step-cache}.ts`, `platform/storage/*` |
| CG-GOV | `scripts/release-evidence/*`, git hooks, CI, `.genesis/*` (owner approval) |
| CG-EXEC | `docs/execution/{TASKS,STATE,REQUIREMENTS,DEFECTS}.md` (coordinator only) |

## 7. Execution modes (same requirements and gates in every mode)

**Mode A, Economy.** One implementation agent, sequential, reusing context; an independent
reviewer only for S04, S07-T01, S12-T01 and each release candidate. Targeted tests while working,
`G check --full` at the end of each stage. Order:

| Wave | Tasks |
| --- | --- |
| A1 | S01 → S02 → S03 (T01, T02, T03, T06; T04/T05 when the owner supplies books) |
| A2 | S04 → S05 (R0) |
| A3 | S18-T01 → S14 → S15 → S16 (R1) |
| A4 | S17 → S18 rest → S19 (R2) → S20-T02/T03 (R3) |
| A5 | S06 → S07 → S08 → S09 → S10 → S11 (pilot when approved) → S12 → S13 → S20-T01 (R4) |
| A6 | S21 → S22 per train |

**Mode B, Balanced.** A coordinator plus three or four workers in isolated worktrees
(`.claude/worktrees/`; see memory note on eslint and worktrees: commit from `/workspace` only
after worktrees are gone):

| Lane | Tasks | Conflict groups |
| --- | --- | --- |
| Import (critical path) | S02→S03→S04→S06→S07→S08→S09→S12→S13 | CG-READ, CG-MAP, CG-DETECT, CG-READY, CG-WRITES |
| Study | S14→S15→S16 | CG-EXAM-UI, CG-STUDY-WEB, CG-DS |
| Platform | S18→S17→S19 | CG-Q-SRV, CG-STUDY-SRV, CG-ROUNDS, CG-REM |
| Support (when free) | S05, S10, S11, S20 | CG-MEDIA, CG-AI, CG-RET |

**Mode C, Maximum safe parallelism.** Fan out only READY tasks whose conflict groups are
disjoint; contracts frozen first (barrier B1); one integration authority merges in dependency
order and runs the integration gate after each merge. Practical ceiling: the number of disjoint
conflict groups with READY tasks (about 8–12 at peak: CG-READ, CG-MEDIA, CG-AI, CG-EXAM-UI,
CG-DS, CG-Q-SRV, CG-ROUNDS, CG-REM, CG-RET, CG-STUDY-SRV) and the server's test capacity
(integration and e2e suites contend for Postgres and browsers; run at most two full suites at
once). Speedup is not linear: integration, migrations and shared catalogs serialize.

The owner may switch modes at any wave boundary; task specs, evidence and gates do not change.

## 8. Coordination and context efficiency

- **Task package** (all a worker receives): the task spec from `tasks/*.md`; the requirement and
  defect rows it cites; the decisions it cites; frozen contract files; the files in its write
  scope; prior findings referenced in the spec; required tests; the evidence template
  (ACCEPTANCE §11). Workers do not read the whole repository or past conversations.
- **Coordinator:** selects READY tasks, assigns one conflict group per worker, freezes contracts,
  serializes migrations and the i18n catalogs, reviews evidence, updates `TASKS.md`/`STATE.md`,
  merges in dependency order. Workers never edit `docs/execution/{TASKS,STATE}.md` or another
  group's files; they write only their evidence report.
- **Efficiency rules:** reuse findings recorded in `DEFECTS.md` instead of re-investigating;
  targeted tests during a task; the full gate at integration boundaries only; reuse evidence
  only for an unchanged fingerprint; cheaper models for bounded routine tasks, stronger models
  for S04, S06-T02/T03, S07, S08-T01, S12-T01 and integration. Development-agent tokens and
  QBank runtime AI requests are reported separately in evidence; no invented estimates.

## 9. Resume protocol (any new agent)

1. Read `AGENTS.md`, then `docs/execution/STATE.md`, then this file's current revision.
2. `git status` and `git worktree list`; note uncommitted work and never discard it.
3. Check `STATE.md` → approvals and the approved mode.
4. Pick the task named in `STATE.md` → "Next task", or another READY task in a free conflict group.
5. Read only that task's spec and the rows it cites. Execute only what is authorized.
6. Write `evidence/<TASK-ID>.md`; the coordinator updates status and the next task.

**Owner's continuation instruction (reusable):** "Continue QBank from `docs/execution/STATE.md`.
Respect the approved execution mode, dependencies and authorization boundaries. Resume the next
unblocked task. Do not redesign the plan or repeat completed work."

**Plan revisions:** a change to requirements, tasks or dependencies gets a revision id (R2, R3, …)
recorded in §12 with reason, evidence, affected requirements and tasks, dependency impact and
whether owner approval is needed. Approved requirements are never rewritten silently.

## 10. Completion definition

Complete only when: every requirement in `REQUIREMENTS.md` is ACCEPTED; every confirmed critical
defect is resolved or contained per owner policy; G1–G8 pass; D7 thresholds pass per book
including the sealed holdout; Design Lab parity is verified on the study surfaces; seven-day
retention is verified; user data is intact; resources are measured and acceptable; the owner
accepted; production is deployed and verified for all five trains. Remaining limitations are
listed in `STATE.md`.

## 11. Approval register (each needs the owner's explicit word for that exact action)

| # | Operation | Task |
| --- | --- | --- |
| A1 | Approve plan R1 and the execution mode | S01-T02 |
| A2 | Run the PREP 2024 evidence script in the `backup` container | S02-T02 |
| A3 | Delete the temporary incident evidence (deadline in S02-T04) | S02-T04 |
| A4 | Seal the holdout books; supply representative books | S03-T05 |
| A5 | Change git hooks or CI for the release gate | S04-T04 |
| A6 | Apply a containment batch to production | S05-T04 |
| A7 | Approve the transferred study contract and model-specific gestures | S14-T01 |
| A8 | Each migration reaching production (via its release) | S22-T04 |
| A9 | Run the ≤30-request AI pilot; adopt or reject its result | S11-T05, S11-T06 |
| A10 | Apply a decorative-media cleanup batch | S10-T05 |
| A11 | Apply a re-screening batch | S13-T04 |
| A12 | Resolve open product questions in S19 (listed in `REQUIREMENTS.md` §5) | S19-T01 |
| A13 | Merge `develop` → `main` and deploy, per train («هل ندمج develop في main؟») | S22-T04 |
| A14 | Retention cleanup of existing over-age artifacts in production | S20-T03 |

## 12. Risk register

| Risk | Control |
| --- | --- |
| Content corruption reaches learners | R0 containment first; G2 with zero critical errors; negative controls |
| Loss of user data | Additive migrations; reversible batches; backup verified before release; ACCEPTANCE §13 |
| Authorization leak | G5 matrix with two real accounts and a stranger; neutral 404 |
| Regression of working features | G3 study-surface tests; screenshot baselines; traceability surface column |
| Retention failure (too early or too late) | Fake-clock tests; production row-count checks |
| Migration incompatibility | Old code must run on the new schema; tested before release |
| AI fabrication | Element-id outputs only; validator rejects unknown ids; no generated text |
| Excess resource use | Measured baselines; concurrency limits; dispatch cap counted per dispatch |
| Agent conflicts | Conflict groups; frozen contracts; single coordinator |
| False completion claims | Ladder; evidence per task; failed records kept; owner acceptance |

## 13. Revision log

| Rev | Date | Change | Approval |
| --- | --- | --- | --- |
| R1 | 2026-12-19 | First canonical plan from Rounds 1–2, review corrections and D1–D11 | pending |
