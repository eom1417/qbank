# QBank recovery: acceptance gates and verification protocol

Owner of this file: every rule that decides whether work is **verified, accepted or releasable**.
Requirement ids live in `REQUIREMENTS.md`; tasks in `TASKS.md`; live status in `STATE.md`.
Labels: **[V]** verified fact · **[P]** approved or proposed rule · **[U]** unresolved.

## 1. Release status ladder (no rung may be skipped)

| Rung | Meaning | Evidence that moves a change onto it |
| --- | --- | --- |
| 1. Development complete | Code and tests written on the task branch | Task report (§11) |
| 2. Engineering verified | Gate G1 green on the task's final tree | `G check --full` output |
| 3. Content fidelity verified | Gate G2 green (only for changes touching import, readiness or rendering of content) | Release evidence record (§3.5) |
| 4. Functional parity verified | Gate G3 green for every touched `SC-`/`STU-` requirement | Playwright report on the study surfaces |
| 5. Regression verified | G1–G8 on the integrated `develop` tree | Integration report |
| 6. Release candidate | Frozen `develop` revision + all evidence for that revision | `STATE.md` entry |
| 7. Owner accepted | Owner ran §9 checklist on the candidate | Signed entry in `STATE.md` |
| 8. Production released | Owner's word in chat, merge `develop` → `main` (DEC-37, DEC-44) | Coolify deployment id + commit |
| 9. Production verified | §10 checklist passed on production | `STATE.md` entry |

A structural result never overrides a fidelity failure. A test on the import screen never
satisfies a study-screen requirement. A prototype is never a completed feature.

## 2. Gate G1 — engineering [V existing]

- `python3 .genesis/tools/genesis.py check --full` green (400/50/10, copy-paste, design tokens,
  lint, types, unit, contracts, integration, e2e, dead code, security, dependencies, build).
- Every new gate or fixture is proven red then green with `G prove` (`.genesis/docs/17`).
- No guard, threshold, lint config, CI file or `engineering.json` is changed to get a change
  through (AGENTS.md). Changing the release gate itself is task `S04-T04` and needs owner approval.

## 3. Gate G2 — content fidelity [P, D3 + D7]

### 3.1 Units and denominators (fixed before testing)

All denominators come from the **independent ground truth** (`S03`), never from extractor output.

| Metric | Definition | Threshold per audited book |
| --- | --- | --- |
| Detection recall | uniquely and correctly bounded expected questions ÷ all expected source questions | ≥ 99% |
| Duplicate / false detections | extra saved questions not in the truth | reported; each one is a defect |
| Correctly-ready coverage | ready questions with zero critical errors ÷ genuinely studyable questions | ≥ 95% |
| Answer linking | correct source answer associations ÷ questions whose source prints an answer | ≥ 99% |
| Explanation linking | complete, correct explanation associations ÷ questions whose source has one | ≥ 99% |
| Required-media linking | educational media with correct owner ÷ required media in the truth | ≥ 99% |
| Critical errors in ready questions | count, audited per question | **0** (any one fails the book) |
| False-hold rate | correct questions held ÷ correct questions | reported; drives tuning, never hidden |

"Genuinely studyable" = complete in the source (a question whose source omits a required figure
is not studyable). A question the extractor failed on stays in the denominator. Metrics are
reported **per book and per category**; no combined average may stand in for a category.

### 3.2 Critical error categories

`CE-01` cross-question contamination (stem, options or explanation holds another question's text)
· `CE-02` source metadata or furniture inside clinical text · `CE-03` reading-order change that
alters a number, unit, range, sign, dose, negation, NOT/EXCEPT or comparison · `CE-04` wrong or
missing clinical token · `CE-05` table row/column relationship broken or flattened ambiguously ·
`CE-06` wrong, missing or extra option · `CE-07` wrong source-answer association · `CE-08` wrong
or truncated explanation association, or missing explanation that exists in the source ·
`CE-09` required educational media missing or owned by the wrong question · `CE-10` decorative
media shown as educational content · `CE-11` question boundary wrong (merged or split).

Harmless differences (whitespace, hyphenation, ligatures, quote style, soft line breaks) are
recorded as `INFO` and never block.

### 3.3 Corpus groups and where each runs

| Group | Members | Use | Tuning allowed |
| --- | --- | --- | --- |
| Tuning | PREP 2022 (visual truth, `S03-T03`) | development | yes |
| Incident regression | PREP 2024 Endocrine & Reproductive (18 questions, `S03-T02`) | every import change | yes |
| Representative | owner-supplied solved digital books covering the §3.4 layouts (`S03-T05`) | every import change | yes |
| Sealed holdout | owner-selected, sealed before tuning (D10, `S03-T05`) | pre-release gate only | **no** |

A holdout book used to diagnose a fix becomes incident-regression material and the owner
replaces it (D10). Books stay private under `.data/` and outside Git; only hashes and per-question
verdicts without book text are committed (`S03-T06`).

### 3.4 Layout coverage the corpus must contain before a release claim

Running headers · peer statistics · separate answer keys · separate explanation sections ·
cross-page questions · shared cases · multi-column text · ruled tables · unruled tables ·
decorative media (cover, logo, background) · required educational media · repeated numbering ·
unnumbered questions. A missing layout is recorded as an evidence gap in `STATE.md`, not passed.

### 3.5 Release evidence record and implementation fingerprint

- The fidelity scorer (`S04-T01`) is the only writer of
  `docs/release-evidence/<fingerprint>-<UTC time>-<pass|fail>.json`. Records are append-only: a
  failing record is committed, never deleted or overwritten.
- **Fingerprint** = SHA-256 of the output of
  `git ls-files -s -- src migrations package.json package-lock.json Dockerfile`
  on a tree where those paths are clean, plus the versions of `mutool`, `pdftotext` and
  `tesseract` printed by the scorer. Generated evidence (`docs/release-evidence/`), other docs
  and tests are excluded, so committing evidence does not change the fingerprint.
- A merge into `main` that changes the fingerprint is allowed only if the newest record for that
  fingerprint is `pass` and **no** `fail` record exists for it (enforced by `S04-T04`).
- Limits [V]: CI cannot recompute the scores (books are private); a record is not tamper-proof.
  The mitigations are the scorer-only writer, the committed failure history, independent review
  and owner acceptance.

### 3.6 Negative controls (the gate must go red on each)

Run by `S04-T02` on mutated copies of truth-matched output; each must fail G2:
`NC-01` decimal moved (2.35 → 23.5) · `NC-02` unit swapped (mg/dL → mmol/L) · `NC-03` negation
removed or added ("not") · `NC-04` answer letter re-associated · `NC-05` required figure dropped ·
`NC-06` previous question's explanation prepended to a stem · `NC-07` two table cells swapped
across rows · `NC-08` source explanation removed · `NC-09` running header inserted into a stem ·
`NC-10` an "EXCEPT" removed from a stem. A control that passes is a gate defect, fixed before any
other import work.

## 4. Gate G3 — functional parity [P, D5 + D6]

- Every `SC-xx` row in `docs/product/study-contract.md` (`S14-T01`) and every `STU-`, `NAV-`,
  `FLT-`, `SHR-` requirement has at least one Playwright test **on the surface it names**
  (Tutor, Exam, take, setup, review). The traceability `surface` column (`S04-T05`) is checked.
- Fixtures are realistic synthetic content (`S14-T02`): multi-paragraph cases, ruled tables,
  two to three figures, long options, Arabic and English. One-line questions do not count.
- Exam secrecy: no correctness, explanation or source before submission; tested in every
  Exam-mode spec.

## 5. Gate G4 — product experience [P]

- Screenshot baselines for Tutor, Exam, navigator, pre-finish review, media viewer and setup:
  phone (390×844) and desktop (1440×900) × four skins × light and dark. A diff needs approval.
- Accessibility: the existing axe-based checks plus keyboard-only paths for every tool.
- **Real iPhone with Safari** (desktop emulation does not count) for: selection and Highlight
  chip, long-press elimination, pinch/pan/double-tap in the media viewer, bottom tool bar,
  Web Push receipt. Results recorded with device model and iOS version.

## 6. Gate G5 — security and privacy [P]

Authorization matrix tested positively and negatively with two separate accounts and a
stranger: owner · invited learner (active) · invited learner (revoked) · stranger.
Objects: banks, sources, questions, media, sessions, marks, notes, highlights, reports,
eliminations, goals, rounds. Guests never edit, export, re-share or reach originals or the
owner's private records. Neutral 404 for anything foreign. No secrets in code, logs or evidence.

## 7. Gate G6 — performance and resources [P]

Baselines are measured first (`S20-T01`, `S20-T04`); a release may not regress a measured
baseline by more than 20% without an owner-approved reason. Study API p95 < 300 ms on the
library and study screens (BLUEPRINT §1 target). Import: time per page, peak memory and
temporary disk recorded for the corpus runs.

## 8. Gate G7 — retention [P, D2]

Verified by `S20-T02`/`S20-T03` tests with a fake clock: originals, page renders, OCR
intermediates, `import_block`, raw page content and step-cache entries are gone by day 7 after
their job ends (including failed, partial and abandoned jobs); durable educational content,
minimal provenance and all learner data remain. Decorative media is never stored as educational.

## 9. Owner acceptance checklist (gate G8, on the release candidate)

Run on real content in a non-production instance, then on production (§10):

1. Upload a book · 2. Import progress truthful through reload · 3. Extraction faithful on sampled
questions · 4. Readiness counts honest (detected / complete / faithful / ready / held) · 5. Study
setup and session creation · 6. Question navigator · 7. Highlighting · 8. Elimination ·
9. Answer submission · 10. Explanation display · 11. Media viewer · 12. Notes · 13. Flags ·
14. Favourites · 15. Session resume after reload and on another device · 16. Session completion
with pre-finish review · 17. Results · 18. Cascading filters (2022/2024 case) · 19. Shared
invitation · 20. Shared study as learner (marks, notes, highlights) · 21. Revocation ·
22. Goals · 23. Notifications on the iPhone · 24. Weekly review · 25. Weekly assessment ·
26. Monthly assessment.

Each item: pass/fail, note, date, revision. Any fail blocks rung 7.

## 10. Production verification (after deployment)

- Deployment id and commit equal the accepted candidate; `/api/health` green.
- Backup taken and verified **before** deployment (§12); migrations applied once.
- Smoke: sign-in, library, start and finish a Tutor session, open a media item, flag and
  unflag, invited-learner flag, setup filters with two years.
- Retention job ran; no unexpected deletions (row counts of questions, sessions, marks, notes,
  highlights equal or higher than before deployment).

## 11. Task completion evidence (every task)

`docs/execution/evidence/<TASK-ID>.md`, written by the task's agent, with: what changed ·
commits · tests run with actual results · acceptance evidence · limitations · integration
result · requirements still open. Failed attempts stay recorded. Only the coordinator moves the
task's status in `TASKS.md`.

## 12. Backup and restore verification (before any release touching persisted data)

1. `backup` service `status.json` says ok and is newer than 24 h.
2. Newest archive passes `gzip -t`; its `db.sql.gz` ends with the pg_dump completion marker.
3. Restore into an **isolated** throwaway database and data volume (never production) and check
   row counts of `question`, `media`, `study_session`, `study_item`, `question_mark`,
   `question_note` and that media blobs referenced by `media.blob_key` exist.
4. A file merely existing is not evidence of recoverability.

## 13. Rollback rules

- Application rollback = redeploy the previous `main` commit; migrations are additive and
  backward compatible, so old code runs on the new schema.
- Never drop a populated table, never delete highlights, notes, marks or attempts, never
  restore an older database over newer learner activity to undo code.
- Data changes (containment, re-screening) are applied as recorded reversible batches and
  undone by batch id.
