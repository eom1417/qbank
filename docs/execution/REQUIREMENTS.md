# Requirements register

Owner of this file: the approved requirements of the recovery scope, their sources, status and
links. Full wording lives in the cited source; rows here are the testable statement.
Sources: **D1–D11** = owner decisions of 2026-12-19 (§1) · **SR** = Selective Rebuild amendment
(2026-12-19) · **M§n** = section n of the owner's Master Planning Mandate (2026-12-19) ·
`DEC-nn` = `docs/DECISIONS.md` · `FR-`/`UAT-` = owner specification via `docs/traceability/`.

**Status** (baseline `b9651eb`): `VER` exists and was verified in code/tests (re-verify in
acceptance) · `CHK` exists, not yet verified · `FIX` exists with a confirmed defect · `NEW` must be
built · `EVD` blocked by an evidence gap · `APR` needs an owner decision before work.
Requirement states during execution follow TASKS.md §1 (NOT_STARTED … ACCEPTED), kept in `STATE.md`.

## 1. Owner decisions D1–D11 (2026-12-19), binding

| Id | Decision (summary; full text in the mandate, transcribed as DEC rows by WP00-T01) |
| --- | --- |
| D1 | Temporary, minimized, private, integrity-verified PREP 2024 incident evidence; deleted when the investigation is done; script reviewed; run separately authorized |
| D2 | Originals kept 7 days then deleted automatically; temporary artifacts ≤ 7 days; durable content and learner data kept; no permanent book archive; supersedes "keep originals" proposals and DEC-14's indefinite hold |
| D3 | Readiness = structure + boundaries + order + options + answer + explanation + media + clinical integrity + no critical ambiguity; no forced AI; printed answer is not proof of fidelity |
| D4 | Corrupted items: finished sessions unchanged; unfinished sessions void the item (kept, marked, out of score and mastery); future sessions never draw held items |
| D5 | Restore the full Design Lab v2 behavioural contract with requirement ids, on one engine |
| D6 | Study tools list (§3 STU rows); no fabricated answer statistics |
| D7 | Per audited book: correctly-ready ≥ 95%, detection ≥ 99%, linking ≥ 99% (answer, explanation, media separately), 0 critical errors in ready questions |
| D8 | Cascading filters on the existing architecture; edition year ≠ exam year; one eligibility and authorization logic |
| D9 | AI pilot ≤ 30 dispatched requests, after truth, protocol, privacy review and separate authorization; adoption separate |
| D10 | Owner-sealed independent holdout; never tuned on; a used holdout becomes regression material |
| D11 | Contain only evidenced defects: inventory, dry run, evidence, impact, rollback, separate authorization; never delete questions |
| SR | Selective Rebuild: classify every component KEEP/REPAIR/REBUILD/REMOVE (`COMPONENTS.md`); no permanent duplicate engines |

## 2. Governance, evidence and content fidelity

| Id | Requirement | Source | Status | Tasks | Acceptance |
| --- | --- | --- | --- | --- | --- |
| GOV-01 | Canonical plan approved before any implementation | M§9 | NEW | WP00-T02 | STATE approval entry |
| GOV-02 | D1–D11 and SR recorded as decisions; DEC-13/14/49/54 amendments noted | M§2 | NEW | WP00-T01 | traceability unit test |
| GOV-03 | PREP 2024 evidence preserved temporarily, minimized, verified, deleted by deadline | D1 | EVD | WP01-T01..T04 | manifest + deletion record |
| GOV-04 | Independent visual truth for PREP 2024 (18) and PREP 2022 (all) | M§11 | NEW | WP02-T02, WP02-T03 | truth hashes recorded |
| GOV-05 | Sealed holdout selected by owner before tuning | D10 | APR | WP02-T05 | sealing record |
| GOV-06 | Private books outside Git; only hashes and non-content verdicts committed | M§11 | NEW | WP02-T06 | secretlint + review |
| GOV-07 | Fidelity scorer, per-book per-category metrics, false-ready and false-hold | M§12, D7 | NEW | WP03-T01 | scorer self-test |
| GOV-08 | Negative controls NC-01..NC-10 turn the gate red | M§12 | NEW | WP03-T02 | proof run |
| GOV-09 | Append-only release evidence keyed by implementation fingerprint | M§12 | NEW | WP03-T03 | ACCEPTANCE §3.5 |
| GOV-10 | Merge to `main` blocked without a passing record or with any failing record | M§12 | APR | WP03-T04 | planted fail |
| GOV-11 | Traceability covers M43–M51 and names the product surface of each test | M§31 | NEW | WP03-T05 | traceability test |
| IMP-01 | Native text elements and their word order preserved; stable element ids | M§14, SR | NEW | WP06-T01 | CE-03 = 0 |
| IMP-02 | Reading order per page for single, multi and mixed columns, continuations, lists, sub/superscripts, units, Unicode, ligatures | M§14 | NEW | WP06-T02 | truth pages |
| IMP-03 | Ruled tables rebuilt as cells; uncertain tables kept as the source image, never flattened | M§14 | NEW | WP06-T03 | CE-05 = 0 |
| IMP-04 | OCR only for pages without a usable text layer; existing Tesseract path | M§14 | VER (routing) / NEW (on elements) | WP06-T04 | scanned fixture |
| IMP-05 | Risk-based second-engine (Poppler) check of critical tokens | M§14 | NEW | WP06-T05 | critical-token test |
| IMP-06 | Structure map: document survey, physical regions (exclusive), logical relations (many-to-many), stable ids with remap | M§15 | NEW | WP05-T01, WP07-T01, WP07-T04 | validator tests |
| IMP-07 | Layout-specific numbering: section-scoped, resets, repeats, unnumbered | M§15 | NEW | WP07-T03 | truth cases |
| IMP-08 | Question boundaries without contamination (previous/next, headers, peer stats, references, objectives, labels) | M§16 | FIX (DF-01, DF-03, DF-06) | WP07-T02, WP08-T02 | CE-01/02/11 = 0 |
| IMP-09 | Answers and explanations linked inline, by key, by separate section, far-distance; no proximity-only link | M§17 | FIX | WP08-T01 | linking ≥ 99% |
| IMP-10 | Full original explanation; no word cap on source text | M§17 | FIX (DF-09) | WP08-T04, WP09-T05 | NC-08 |
| IMP-11 | Shared cases and figures referenced by several questions | M§17 | CHK | WP08-T02 | truth cases |
| IMP-12 | One media classification: educational (owned / unresolved), decorative, unknown; no unlimited next-question link | M§18 | FIX (DF-07, DF-08) | WP08-T03 | CE-09/CE-10 = 0 |
| IMP-13 | Educational media at native resolution; no decorative media stored as educational | M§18, D2 | FIX | WP08-T03, WP11-T04 | fixture + batch report |
| IMP-14 | D7 thresholds met per book on tuning, regression, representative and holdout | D7 | NEW | WP09-T03, WP19-T02 | G2 |
| IMP-15 | One extraction engine after switch-over; old internals removed | SR | NEW | WP09-T04, WP09-T05 | knip + depcruise |
| RDY-01 | Layered readiness with explicit review reasons (boundary, foreign content, order, answer, explanation, media, table, missing content, stale map) | D3, M§20 | FIX (DF-04) | WP09-T01 | G2 + unit tests |
| RDY-02 | Clinical-content integrity on critical tokens; harmless differences never block | D3 | NEW | WP09-T02 | NC-01..03, NC-10 |
| RDY-03 | No forced AI, classification or generated explanation before study; source answer preserved | D3 | VER | WP09-T01 (keep) | existing tests |
| RDY-04 | Zero false-ready not achieved by holding everything (coverage ≥ 95%) | D7 | NEW | WP09-T03 | G2 |
| RDY-05 | Manual corrections never overwritten; detection still runs on them | M§13 | CHK | WP11-T01 | integration test |
| CNT-01 | Unfinished-session voiding, score and mastery exclusion, finished history unchanged | D4 | NEW (DF-16) | WP04-T01 | integration tests |
| CNT-02 | Containment: read-only inventory, dry run, evidence, impact, rollback, approval, verify | D11 | NEW | WP04-T02..T05 | batch report |
| REC-01 | Retry, reread, recheck, re-assemble, enhance, reclassify stay distinct and non-destructive | M§21 | CHK | WP11-T03 | integration tests |
| REC-02 | Reread matching by source location and content, not inferred numbers; unmatched questions investigated, never silently ready or deleted | M§21 | FIX (DF-11) | WP11-T01, WP11-T02 | integration tests |
| REC-03 | Expired original: hold, ask for the source again, never invent | D2 | CHK | WP11-T02 | integration test |
| REC-04 | Production re-screening as dry run then reversible batch | D11 | APR | WP11-T04 | batch report |
| AI-01 | AI inventory verified; every dispatch counted (retries, failures, fallbacks) | M§19 | CHK | WP10-T01 | ledger test |
| AI-02 | AI proposes structure by element id only; unknown ids rejected; never source text | M§19 | NEW | WP10-T02 | validator test |
| AI-03 | Capabilities independently enabled; provider choice enables nothing; no hidden calls | DEC-48, DEC-54 | VER | WP10-T01 | existing tests |
| AI-04 | Pilot ≤ 30 dispatches with stop rules and NO-ADOPTION outcome | D9 | APR | WP10-T03..T05 | pilot report |
| AI-05 | No cross-user private caches | M§19 | CHK | WP10-T01 | step-cache scope test |

## 3. Study experience (D5, D6), navigation and sessions

`SC-xx` rows are created by WP12-T01 in `docs/product/study-contract.md` and map to these ids.

| Id | Requirement | Source | Status | Tasks | Acceptance |
| --- | --- | --- | --- | --- | --- |
| STU-01 | Every Design Lab v2 interaction has an SC id, mapping and test, or an owner-recorded decline | D5 | NEW | WP12-T01 | contract review |
| STU-02 | Stem starts with clinical text; no source header; paragraphs; readable typography; RTL/LTR | M§23 | FIX (DF-17) | WP13-T01 | SC + baselines |
| STU-03 | Options: stable identity, separate bold label, no duplicated letters, tables or source image | M§23 | FIX (DF-17) | WP13-T01 | SC tests |
| STU-04 | Highlights: native selection, add, remove one, many, stem/options/case/explanation, persistent, version-tied, learner-private, iOS Safari | D6 | NEW | WP13-T04 | SC + iPhone |
| STU-05 | Elimination: toggle, undo, session- and reload-persistent, clears a selected option, blocks selection until restored | D6 | NEW | WP13-T05 | SC tests |
| STU-06 | Header flag and favourite with honest save state; invited learner allowed | D6 | FIX (DF-18, DF-10) | WP13-T02, WP16-T01 | SC + G5 |
| STU-07 | Notes in session; reporting with optional detail; no foreign records | D6 | CHK | WP13-T06 | SC tests |
| STU-08 | Media viewer: tap, pinch, pan, double-tap, reset, gallery, captions, stored resolution, close, focus return | D6 | FIX (DF-19) | WP13-T03 | SC + iPhone |
| STU-09 | Text size, keyboard shortcuts, mobile tool access, focus, selection-aware behaviour | D6 | NEW | WP13-T06 | SC tests |
| STU-10 | Real iPhone Safari verification of touch features | M§23 | NEW | WP13-T07 | device record |
| STU-11 | One engine and session model for all four skins | DEC-32, D5 | VER | WP12–WP14 | baselines × 4 skins |
| STU-12 | No fabricated answer-choice statistics | D6 | VER | — | review |
| STU-13 | Exam secrecy and learner privacy kept | M§23 | VER | WP14 | exam specs |
| NAV-01 | One navigation contract for Tutor and Exam: positions, current, answered, unanswered, flagged, selected-not-submitted, locked | M§24 | NEW | WP14-T01 | contract tests |
| NAV-02 | Navigator: filters with live counts, direct jump, next flagged, return to current, always reachable | M§24 | FIX (DF-20) | WP14-T02 | SC tests |
| NAV-03 | Pre-finish review: totals, unanswered, flagged, voided, save failures, jump back | M§24, D4 | NEW | WP14-T03 | SC tests |
| NAV-04 | Server timing, frozen snapshots, reload recovery, honest persistence kept | M§24 | VER | WP14 | existing tests |

## 4. Filters, classification, sharing, goals, rounds

| Id | Requirement | Source | Status | Tasks | Acceptance |
| --- | --- | --- | --- | --- | --- |
| CLS-01 | Zero built-in taxonomy; structure only; names from AI or owner | DEC-54 M51 | VER | WP15-T01 | existing tests |
| CLS-02 | Manual create, rename, level, parents, aliases, merge, delete, assign, remove, bulk; no cycles or cross-owner links | DEC-54 M51 | VER except delete (DF-24) | WP15-T01 | add delete test |
| CLS-03 | AI classification on saved content only; manual tags untouched | DEC-54 | VER | — | existing tests |
| FLT-01 | Server-owned cascade: library, bank, edition year, source, exam year, system, category branches, subtopics, kind, history, marks, favourites, untagged | D8, M§25 | FIX (DF-22, DF-23) | WP15-T02 | integration tests |
| FLT-02 | OR within systems, AND across dimensions, branch unions; no silent widening | DEC-46 | VER | WP15-T04 | existing + new tests |
| FLT-03 | Stale picks removed with a notice; valid picks kept; out-of-order responses ignored | M§25 | NEW | WP15-T03 | e2e |
| FLT-04 | Preview, available pool and session start share one pool; pool size ≠ requested size shown honestly | D8 | CHK | WP15-T04 | integration test |
| FLT-05 | Incident C: picking 2024 offers only 2024 books | M§25 | FIX | WP15-T04 | e2e |
| SHR-01 | Invited learner: own history, flags, favourites, notes, highlights, reports | M§26 | FIX (DF-10) | WP16-T01, WP13-T04 | G5 |
| SHR-02 | Guests never edit, export, re-share or reach originals or owner records | DEC-51 | VER | WP16-T03 | existing + matrix |
| SHR-03 | Revocation stops new and existing sessions, question, media, marks, notes, highlights access; history kept | DEC-51 M51 | VER (sessions, pictures) / CHK (rest) | WP16-T03 | G5 |
| SHR-04 | Invitation restricted to source/book and year as well as bank | M§26 | APR | WP16-T02 | decision A12 |
| SHR-05 | Two real accounts verified on a non-production instance | M§26 | NEW | WP16-T04 | record |
| GOL-01 | Weekly target of unique questions; scope, days, time zone; per-learner | M§27 | FIX (DF-25) | WP17-T02 | integration test |
| GOL-02 | Adaptive remaining workload per remaining chosen day | M§27 | NEW (DF-26) | WP17-T02 | unit test |
| GOL-03 | One or two daily reminders, idempotent, account switch and sign-out safe, denial handled | DEC-52 M51 | VER | — | existing tests |
| GOL-04 | Real device receipt and scheduled delivery on iPhone | M§27 | NEW (DF-31) | WP17-T06 | device record |
| RND-01 | Weekly review set = exact deduplicated union of both learners' selected flags, bilateral consent | M§27, DEC-67 | CHK (decided by DEC-67, 2026-12-22; built on `xr/gaps-rounds`) | WP17-T01, WP17-T03 | `tests/integration/study-rounds-union.test.ts` |
| RND-02 | Weekly shared examination on one frozen set, private results until permitted | M§27, DEC-67 | CHK (decided by DEC-67, 2026-12-22; built on `xr/gaps-rounds`) | WP17-T01, WP17-T04 | `tests/integration/study-rounds-union.test.ts` |
| RND-03 | Monthly assessment from an independent pool with a covered-topic blueprint; same set and versions; private; consent comparison | M§27 | APR (pool and blueprint undefined) | WP17-T01, WP17-T05 | rounds tests |

## 5. Retention, performance, operations, release

| Id | Requirement | Source | Status | Tasks | Acceptance |
| --- | --- | --- | --- | --- | --- |
| RET-01 | Originals deleted 7 days after the job ends, for every outcome incl. partial, failed, abandoned | D2 | FIX (DF-21) | WP18-T01 | G7 |
| RET-02 | `import_page.content`, `import_block`, step cache, renders, OCR temp ≤ 7 days | D2 | FIX (DF-21) | WP18-T01 | G7 |
| RET-03 | Durable content, minimal provenance and learner data kept | D2 | VER | WP18-T01 | G7 row counts |
| RET-04 | Over-age artifacts in production cleaned once | D2 | APR | WP18-T02 | batch report |
| RET-05 | No permanent evidence folders as routine | D2 | NEW | WP01-T04, WP20-T05 | deletion record |
| PRF-01 | Import time, memory, disk, OCR frequency measured; only measured bottlenecks optimized | M§28 | NEW | WP18-T03 | G6 |
| PRF-02 | Study API p95 < 300 ms on study and library screens | M§28, BLUEPRINT | CHK | WP18-T04 | G6 |
| PRF-03 | Truthful import progress; indeterminate when unknown; no 100% early | M§28 | FIX (DF-28) | WP18-T05 | unit test |
| OPS-01 | Backup health and isolated restore verified before data-affecting releases | M§30 | CHK | WP18-T06, WP20-T01 | ACCEPTANCE §12 |
| OPS-02 | No infrastructure change outside QBank | M§28 | VER | — | review |
| REL-01 | Status ladder, owner acceptance, production verification per train | M§30 | NEW | WP19, WP20 | ACCEPTANCE §1 |
| REL-02 | Rollback preserves user data; additive migrations only | M§30 | VER (policy) | all migration tasks | compatibility test |
| REL-03 | Full product journey (26 steps) passes on real content | M§29 | NEW | WP19-T03, WP20-T02 | G8 |

## 6. Open owner decisions (do not block other work)

1. **RND-01:** decided by DEC-67 (owner, 2026-12-22): the exact deduplicated union of the sharing members' flags, no random fill, no size cap beyond the engine's.
2. **RND-02:** decided by DEC-67 (owner, 2026-12-22): yes, a weekly exam on one frozen set of the sharing members' flagged and wrongly answered questions.
3. **RND-03:** what the "independent assessment pool" is (a separate owner bank? tag?) and how the covered-topic blueprint is defined.
4. **SHR-04:** invitation scope by source/book and year (contract change to DEC-51).
5. **D4 detail:** a voided item that was already answered correctly: excluded from score (proposed) or kept?
6. Representative books for §3.4 layouts (owner supplies), and holdout books (owner seals).
