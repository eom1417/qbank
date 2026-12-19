# Component strategy matrix (Selective Rebuild, owner decision 2026-12-19)

Owner of this file: the KEEP / REPAIR / REBUILD / REMOVE decision for every subsystem the recovery
touches, with evidence. Tasks in `TASKS.md` follow these decisions; changing one is a plan revision
(MASTER_PLAN §13). Effort and cost are **relative estimates** (S < M < L < XL), not measurements.
Labels: **[V]** verified in code or tests at `b9651eb` · **[P]** decision proposed in plan R2.

Decision rules used: KEEP when no confirmed defect and tests exist; REPAIR when defects are local
to one owner and its contract is sound; REBUILD only when root causes span the component's own
internal contract so a patch would have to re-tune everything downstream; REMOVE when dead,
duplicated or replaced, after a dependency check (`npx knip`, `depcruise`) proves it unused.

## 1. The import core: one REBUILD decision

**Boundary [V].** Everything between the page reader and the existing seam
`readWithPipeline(deps, input) → PipelineReading` (`sources/use-cases/read-with-pipeline.ts:341`):
questions, media, extras (cases, tags), blocks, issues, map, family, usage, stopped. Upload, job
queue, worker, persistence, question storage, triage after save and the study side all consume
`PipelineReading` or the saved rows, not the internals, so they are untouched.

**What is inside today [V]:** about 9,000 of the capability's 19,134 lines: `detection/` (41 files,
4,108 lines: lines, roles, link, checks, assist), `domain/pipeline/` (27 files, 3,148 lines:
units, lessons, filler, placement, value filter), `domain/document-map/` (8 files, 717 lines),
plus `domain/{lines,columns,running-lines,labels,key-lines,media-links,media-regions,screening}.ts`
and the shim `use-cases/detection-compat.ts` that rebuilds "units" for "the retired parser".

**Why REBUILD, not REPAIR [V evidence, P judgment]:**

| Evidence | Consequence for a repair |
| --- | --- |
| Native MuPDF lines are re-grouped by `groupLines`/`toLine`, scrambling table cells (DF-02) | Every downstream signal (roles, geometry, gaps, labels) is tuned on re-grouped lines; switching to native lines re-tunes all of them anyway |
| Furniture removal is a global page-band rule (`dropRunningLines`, DF-03) | Furniture must become a map region; the map does not own regions today |
| Unlabelled starts walk backwards and absorb the previous explanation; numbers are inferred as previous + 1 (DF-01) | Boundaries need region ownership and a numbering model; both are new concepts |
| The document map is advisory; `D0.map` has no approved model so it never runs (DF-14) | "Map-driven" detection does not exist to be repaired |
| Two media paths with different checks; `between()` links an image to the next question at any distance (DF-07, DF-08) | Needs one classification fed by regions, i.e. the same new map |
| Readiness is structural only (DF-04); explanation cut at 400 words without a record (DF-09) | Readiness inputs (fidelity, integrity) do not exist in the current outputs |
| Coexisting paths: M39 detection + M34 pipeline units + compat shim; dead `linkKeys`, uninvoked D1.2 (DF-15) | Repair keeps two half-paths alive; complexity grows |

Five root causes sit in five different layers that share one internal contract (re-grouped lines).
Repairing them one by one touches most of the ~9,000 lines with the highest regression risk and
leaves the duplicated paths. A rebuild behind the existing seam writes one map-driven core
(estimate 3,000–4,000 lines, Genesis-sized modules), removes the old internals, and needs no
change to persistence. **Relative total cost: repair XL with high residual risk; rebuild L–XL with
lower risk.** The deciding factor is that the fidelity gate (WP03) must pass per book in both
cases, and only the rebuild removes the mechanisms rather than their symptoms.

**Temporary comparison:** during WP05–WP09 the old and new cores run side by side only inside the
development harness (WP05-T02) and tests. Production keeps the old core until the switch-over
(WP09-T04); the old core is deleted in WP09-T05. No permanent second engine.

## 2. Matrix

| # | Component | Current implementation [V] | Confirmed defects | Decision | Evidence / repair vs replace | Reusable assets | Data and compatibility impact | Effort / token+compute | Acceptance |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| C01 | Upload, job queue, worker, claims, step cache | `start-import`, `import-queue`, `worker.ts`, `claim-fence` | DF-21 (retention only) | KEEP | No fidelity defect traced here | all | none | S / low | existing integration tests stay green |
| C02 | PDF and OCR tools | `adapters/{stext,run-tool,ocr-tool,raster,pdf-inspect,placed-images,png-encode}.ts`; mutool, pdftotext, tesseract in the image | none | KEEP | Tools are sound; misuse is upstream | all; add `mutool draw -F trace` reader for rulings | none; no new dependency | S / low | WP06 tests |
| C03 | Line building and reading order | `parseStext` → `groupLines`/`toLine`, `domain/{lines,columns}.ts`, `detection/lines/*` | DF-02 | REBUILD (part of core) | §1 | stext adapter | none | M / med | 0 CE-03/CE-05 on tuning and regression books |
| C04 | Table reconstruction | none (tables flattened) | DF-02 | REBUILD (new in core) | ruling grid from trace proved on PREP 2022 p70/80/128/159/194 in Round 2 | trace output | table kept as text cells or as native image | M / med | ruled-table pages in truth |
| C05 | Running lines and furniture | `domain/running-lines.ts` band rule | DF-03, DF-05 | REBUILD → map furniture | §1 | fingerprints | none | S / low | NC-09 red; CE-02 = 0 |
| C06 | Document map | `domain/document-map/*`, `contracts/document-map.ts` | DF-14 | REBUILD → structure map | advisory only; physical vs logical absent | survey signals, section patterns | `pipeline_facts.map` shape changes (job-scoped, not read by study) | L / high | WP07 validator tests |
| C07 | Roles, question detection, boundaries | `detection/roles/*` incl. `unlabelled.ts` | DF-01, DF-05, DF-06 | REBUILD → map regions | §1 | label patterns from `domain/labels.ts` | none | L / high | detection recall ≥ 99%, CE-01/CE-11 = 0 |
| C08 | Assembly, answer and explanation linking | `detection/link/*`, `domain/{answer-keys,key-lines}.ts` | DF-01, DF-09 | REBUILD → map relations | proximity and inferred numbers | answer-mark parsing (`answer-marks.ts`) | none | M / med | answer and explanation linking ≥ 99% |
| C09 | Media classification and ownership | units filler path + `page-regions` path + `media-links.ts` | DF-07, DF-08 | REBUILD → one classification | two paths, unbounded link | image extraction, crops, png encode | stored media rows unchanged; decorative rows already saved handled by WP11-T04 | M / med | media linking ≥ 99%, CE-09/CE-10 = 0 |
| C10 | Import checks | `detection/checks/*` | DF-04 | REBUILD → validator, reusing option/file checks | checks read old line model | `option-checks`, `file-checks` logic | none | S / low | WP07-T04 |
| C11 | Readiness for imports | `eligibilityOf`, `domain/{screening,defects}.ts` | DF-04 | REBUILD layer, KEEP storage | inputs (fidelity, integrity) are new | `question.status`, `review_reasons` | new review-reason values only (additive) | M / med | G2 incl. false-hold report |
| C12 | AI reading lessons | `domain/pipeline/lessons/*`, `approved-models.ts` | DF-14, DF-15 | REBUILD as structure proposals; REMOVE dead lessons | lessons target the old units | `permittedAi`, dispatch cap and ledger, `run-lesson` runner | none (off by default) | M / med | pilot protocol; validator rejects unknown ids |
| C13 | AI after save (organize, spelling, polish, classify, verify, findAnswer) | `use-cases/triage-*`, `enrich-questions` | none confirmed | KEEP | uses saved text only (verified) | all | none | S / low | existing tests |
| C14 | Explanation word cap | `domain/pipeline/value-filter.ts:8` (400 words) | DF-09 | REMOVE | contradicts D3 | — | none | S / low | NC-08 red |
| C15 | Persistence and question model | `question-writes`, `import-repository`, schema | none | KEEP | stable ids, versions, manual corrections | all | additive provenance column only if WP05-T01 needs it | S / low | migration compatibility test |
| C16 | Reread, recheck, re-assemble | `start-reread`, `reread-aside`, `transfer` | DF-11 | REPAIR | matching by inferred number; stale ready survives | all | none | M / med | WP11 tests |
| C17 | Benchmark, truth, scorer | `src/server/tools/extraction-bench`, `.data/truth/prep.truth.json`, `run4-baseline.json` | DF-12, DF-13 | REBUILD scorer and truth; KEEP bench runner | truth derived from extraction; structural metrics | bench runner, corpus loader | none | M / med | negative controls red |
| C18 | Session engine (server) | `study/use-cases/{sessions,items}.ts`, snapshots, timing, exam rules | DF-16 (voiding absent) | KEEP + extend | sound, tested | all | additive columns for void, elimination | S–M / low | existing + new integration tests |
| C19 | Question card and options rendering | `exam-ui/{QuestionCard,choices}.ts(x)`, `ExamScreen.tsx:25` | DF-17 | REPAIR | local rendering defects | design system | none | S / low | SC tests |
| C20 | Marks bar, mark and report routes | `study/MarksBar.tsx`, `questions` routes via `owned()` | DF-18, DF-10 | REPAIR | local | marks tables | none | S / low | SC + G5 tests |
| C21 | Study pictures | `PictureGrid zoom={1}` | DF-19 | REPAIR by reusing `sources/MediaViewer.tsx` (move to design system) | viewer exists | MediaViewer, Dialog | none | S / low | iPhone check |
| C22 | Highlights, elimination, navigator, pre-finish review, text size, keyboard | absent from product; only in `.data/design-lab/v2` | DF-20 | BUILD inside C18/C19 (new features, not a rebuild) | — | design-lab contract as requirements only | new table `question_highlight`; additive columns | L / med | SC tests + baselines |
| C23 | Four skins | tokens and layout | none | KEEP | DEC-32 | all | none | S / low | baselines |
| C24 | Study pool, facets, preview, books | `questions/adapters/{study-pool,study-facets}`, `use-scope-choices.ts` | DF-22, DF-23 | REPAIR | contract extension, one pool | pool query | contract fields added (backward compatible) | M / low | Incident C test |
| C25 | Classification (tags) | `library/use-cases/tags.ts`, routes | DF-24 (delete untested) | KEEP + verify | verified routes and tests | all | none | S / low | add delete test |
| C26 | Invitations and shared study | `study/use-cases/{invites,library-scope}.ts` | DF-10 | KEEP + REPAIR RC-11 | verified revocation (277b34e) | all | none | S / low | G5 matrix |
| C27 | Goals and Web Push | `reminders/*`, `sw.js` | DF-25, DF-26 | REPAIR | count is answered items, no remaining-workload view | push sender, VAPID, schedule | none or additive | S / low | integration + iPhone receipt |
| C28 | Rounds (weekly review, monthly assessment) | `study/domain/round-draw.ts`, `round-sessions.ts` | DF-27 | REPAIR (after decision A12) | draw rule differs from owner mandate | all | none | S–M / low | rounds integration tests |
| C29 | Retention purge | `worker.ts purgeExpired`, `run-import.ts expiryOf` | DF-21 | REPAIR | local gaps | all | deletes over-age import artifacts only | S / low | G7 fake-clock tests |
| C30 | Import progress | `web/sources/import-progress.ts` | DF-28 (minor) | KEEP + tiny REPAIR | measured, not timed | all | none | S / low | unit test |
| C31 | Auth, accounts, DB, backups, deploy | identity, Kysely/PG, `scripts/backup/*`, Coolify | none | KEEP + verify backups | — | all | none | S / low | ACCEPTANCE §12 drill |
| C32 | Release governance | pre-push hook, CI, `run4-baseline.json` practice | DF-13 | REPAIR (evidence record + gate) | failure was process, not code | existing hooks and CI | none | S / low | planted fail blocks merge |

## 3. REMOVE list (executed only after the replacing task is VERIFIED and knip/depcruise agree)

`detection/` (whole folder) · `domain/pipeline/{units,filler,placement,leftover,picture-lines,virtual-text,value-filter,sheet-layout}.ts` and unused lessons ·
`domain/document-map/*` (replaced) · `domain/{lines,columns,running-lines,media-links,media-regions,screening}.ts` where replaced ·
`use-cases/{detection-compat,detection-output,link-keys,map-first,map-document}.ts` · `adapters/{page-regions,pipeline-units}.ts` ·
the matching unit tests (replaced by core tests). Task WP09-T05 confirms each path with `npx knip`
before deletion and lists anything kept with its reason.

## 4. Shortest credible critical path to full acceptance

`WP00-T02 → WP02-T01 → WP02-T02 + WP02-T03 → WP03-T01 → WP03-T02 → WP05-T01 → WP06-T01 →
WP06-T02 → WP07-T02 → WP08-T01 → WP08-T04 → WP09-T01 → WP09-T03 → WP09-T04 → WP11-T04 →
WP19-T02 → WP19-T05 → WP20 (train R4)`. Everything else (study, platform, retention, AI pilot)
runs beside it and ships in earlier trains. The PREP 2024 PDF for WP02-T02 comes from the owner's
own copy if available (fastest); WP01 is needed only if it is not, or for the saved-row diagnostics.

## 5. Integration-first amendment (owner, 2026-12-19): status overrides

Categories are now KEEP · REPAIR · **INTEGRATE** · REBUILD · REMOVE. INTEGRATE is evaluated before
any substantial REBUILD. The rows above stay as written; these overrides apply until the evaluation
in `DOC_ENGINE_EVALUATION.md` ends:

| Rows | Override |
| --- | --- |
| C03, C04, C05, C06 (physical survey), C09 (extraction and boxes), C12 | **PENDING-EVAL**: INTEGRATE candidates (Docling first, MinerU second); REBUILD only if every engine fails the stop rules |
| C07, C08, C10, C11 | Semantic layer stays QBank's; REPAIR (on clean engine input, insertion L2) vs REBUILD (L3) decided at evaluation stage 4 |
| C02 | KEEP mutool and Tesseract for renders, crops and scans until an engine's OCR measures better |
| C19–C22 (study UI) | **PENDING-MCQ-EVAL** (Opportunity B, a later round) |
| C14, link-keys, `media-links.ts:71-78` | Unchanged: REMOVE or replace whatever engine is chosen |
