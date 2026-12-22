# Defect register

Owner of this file: every confirmed or suspected defect, its cause, fixing task and regression test.
Ids are stable. Status: CONFIRMED (reproduced or read in code) · SUSPECTED (needs evidence task) ·
FIXED / PARTLY FIXED (on the named branch, with its regression test).
Earlier round labels (RC-n) are kept in brackets for traceability with the forensic reports.

| Id | Defect | Evidence | Status | Severity | Root cause / investigation | Fix task | Regression test |
| --- | --- | --- | --- | --- | --- | --- | --- |
| DF-01 | Stem of an unlabelled question absorbs the previous question's explanation; next question's number inferred (Incident A, p14 Q5) [RC-1] | `detection/roles/unlabelled.ts:44-87` backward walk; label INFERRED 0.4 | CONFIRMED (code); 2024 instance needs WP02-T02 | critical | No region ownership; boundary from gaps only | WP07-T02, WP07-T03 | WP02 truth case + NC-06 |
| DF-02 | Words and table cells scrambled in ready questions (PREP 2022 ordinals 16, 26, 46, 58, 71) [RC-2] | Round 1 reproduction; p128 render | CONFIRMED | critical | `groupLines`/`toLine` regroups native lines globally | WP06-T01..T03 | truth table cases + NC-07 |
| DF-03 | Running header "AAP PREP 2024 - Question 240/267 / Reproductive health Question 3/5" inside a stem (Incident B, p44 Q16) [RC-3] | owner screenshot; `dropRunningLines` band 8%, ≥ 40% pages | CONFIRMED (mechanism); instance needs WP02-T02 | critical | Furniture rule global, not per layout | WP07-T01 | NC-09 + truth case |
| DF-04 | Readiness is structural only; corrupted questions become ready [RC-4] | `eligibilityOf`; DEC-54 | CONFIRMED | critical | No fidelity or integrity inputs | WP09-T01, WP09-T02 | G2 negative controls |
| DF-05 | Option letters and displaced words embedded in option text (Incident B) | owner report | SUSPECTED (needs WP02-T02) | high | Probably DF-02 + label parsing | WP06-T02, WP08-T04 | truth case |
| DF-06 | Peer statistics, references, objectives can leak into stems | Round 1 audit | SUSPECTED | high | No logical-content roles | WP08-T02 | truth cases |
| DF-07 | Image with no earlier question attaches to the next question at any distance | `domain/media-links.ts:71-78`, comment claims FR-06-008 | CONFIRMED | high | Unbounded `between()` | WP08-T03 | unit test + truth |
| DF-08 | Second media path (`page-regions` → `figuresFromImages`) has no decorative or repeat check | Round 1 trace | CONFIRMED | medium | Duplicate path | WP08-T03, WP09-T05 | logo/cover fixture |
| DF-09 | Source explanations cut at 400 words with no record | `domain/pipeline/value-filter.ts:8,27-42`; `read-with-pipeline.ts:363` | CONFIRMED | high | Generated-text limit applied to source | WP08-T04, WP09-T05 | NC-08 + long-explanation fixture |
| DF-10 | Invited learner gets 404 on mark and report [RC-11] | isolated PGlite test (Round 2): `PUT /api/questions/:q/mark` 404 | FIXED on `xr/int-next` (`tests/integration/study-item-marks.test.ts`) | high | `owned()` checks owner only | WP16-T01 | integration test |
| DF-11 | A question no longer found on reread stays ready with stale content [RC-5] | `reread-aside` path | CONFIRMED | high | Matching by inferred number | WP11-T01, WP11-T02 | integration test |
| DF-12 | Benchmark truth derived from extraction; tables column-jumbled in truth | `.data/truth/prep.truth.json` | CONFIRMED | high | Truth not independent | WP02-T03, WP03-T01 | scorer self-test |
| DF-13 | Release claimed zero wrongly-ready while scorer listed 7 ready-not-faithful (`run4-baseline.json` 13:34 vs release 4db740d 15:16, 2026-12-18) | `.data/acceptance/m51/run4-baseline.json` | CONFIRMED | critical (process) | Fidelity result not a release gate | WP03-T03, WP03-T04 | planted fail blocks merge |
| DF-14 | Map lesson `D0.map` has no approved model; map is always local and advisory | `domain/pipeline/approved-models.ts` | CONFIRMED | medium | Design | WP07, WP10-T02 | WP10 tests |
| DF-15 | Dead or uninvoked AI paths: `linkKeys`, D1.2 never invoked during import, codex entries empty | Round 2 inventory | CONFIRMED | low | Leftovers | WP09-T05, WP10-T01 | knip clean |
| DF-16 | No voiding of a corrupted item inside unfinished sessions (D4) | no void field in `study_item` | PARTLY FIXED on `xr/gaps-rounds`: unanswered items voided (`study_item.voided_at`), refused, out of the total; answered-then-voided scoring awaits REQUIREMENTS §6.5; no caller until WP04-T03 | high | Never built | WP04-T01 | `tests/integration/study-voided.test.ts` |
| DF-17 | Option label joined into text (`${o.label} ${o.text}`); stem in one `<p>` without paragraphs | `exam-ui/choices.ts:32`, `study/ExamScreen.tsx:25`, `QuestionCard.tsx:72-84` | FIXED on `xr/int-next` (`tests/unit/web/study-question-view.test.ts`) | medium | Rendering | WP13-T01 | SC tests |
| DF-18 | Flag, favourite, report are bottom text links, not header controls | `study/MarksBar.tsx` | FIXED on `xr/int-next` (`tests/integration/study-item-marks.test.ts`) | medium | Not ported from design lab | WP13-T02 | SC tests |
| DF-19 | Study pictures not zoomable (`zoom={1}`, no viewer) | `QuestionCard.tsx:40-50` | CONFIRMED | medium | Not wired | WP13-T03 | SC test + iPhone |
| DF-20 | Highlights, strike/elimination, navigator in Tutor, pre-finish review, text size, keyboard map missing | design-lab `CONTRACT.md` vs product | CONFIRMED (missing) | high | Never ported | WP13, WP14 | SC tests |
| DF-21 | Book text kept indefinitely in `import_page.content`; originals kept forever after `partial_failure` or an internal exception; step-cache refresh extends past 7 days | `import-repository.ts:156-160,255-260`; `run-import.ts:232,281-284`; `step-cache.ts:92` | CONFIRMED | high (D2) | No purge for these | WP18-T01 | G7 fake-clock tests |
| DF-22 | Year chosen in the browser only; books fetched by bank; stale years kept (Incident C) | `use-scope-choices.ts` `chosenSources`; `StudyScope` has no year | FIXED on `xr/int-next` (`tests/integration/study-cascade.test.ts`) | high | Filter state not server-owned | WP15-T02, WP15-T03 | Incident C e2e |
| DF-23 | Facets ignore tag picks, session kind and favourites | Round 2 trace | FIXED on `xr/int-next` (`tests/integration/study-cascade.test.ts`) | medium | Facet query narrower than pool | WP15-T02 | integration test |
| DF-24 | Tag delete has no test | `tests/integration/tag-management.test.ts` | CONFIRMED (gap) | low | — | WP15-T01 | new test |
| DF-25 | Weekly goal counts answered items, not unique questions | `study/adapters/session-repository.ts:286-307` | FIXED on `xr/int-next` (`tests/integration/weekly-goals.test.ts`) | medium | Count query | WP17-T02 | integration test |
| DF-26 | No adaptive remaining workload (per remaining study day) | `GoalCard.tsx:118-132` shows done/goal only | FIXED on `xr/int-next` (`tests/unit/web/goal-pace.test.ts`) | low | Never built | WP17-T02 | unit test |
| DF-27 | Weekly review set takes at most half from shared flags, rest random; owner mandate requires the deduplicated union of both learners' selected flags | `study/domain/round-draw.ts:7-24` vs DEC-53 M51 amendment vs mandate §27 | FIXED on `xr/gaps-rounds` (decided by DEC-67, 2026-12-22) | medium | Decision conflict, resolved by DEC-67 | WP17-T01 → WP17-T03 | `tests/integration/study-rounds-union.test.ts` |
| DF-28 | A running step at done == total shows 100% before the phase ends | `web/sources/import-progress.ts:19-34` | FIXED on `xr/int-next` (`tests/unit/web/import-progress.test.ts`) | low | Ratio not capped while running | WP18-T05 | unit test |
| DF-29 | No visual baselines; e2e proves import-screen zoom, not study | no `toHaveScreenshot` in tests | CONFIRMED (gap) | medium | — | WP12-T03 | baselines |
| DF-30 | No traceability rows for M43–M51; `docs/PLAN.md` stops at M32 | `docs/traceability/*` | CONFIRMED (gap) | low | — | WP03-T05 | traceability test |
| DF-31 | Web Push never tested on a real device | DEC-52 text | CONFIRMED (gap) | medium | — | WP17-T06 | device record |
| DF-32 | `pipeline_facts.issues[].detail` may quote source text | `contracts/detection.ts` free strings | SUSPECTED | low | — | WP18-T01 | test on facts content |
| DF-33 | PREP 2024 import configuration, saved map and exact defect set unknown | no access to production rows | SUSPECTED (evidence gap) | — | WP01, WP02-T02 | — |

Every CONFIRMED defect above has a fix task and a regression test; SUSPECTED ones have an evidence
task first. New defects found during execution are appended here by the coordinator.
