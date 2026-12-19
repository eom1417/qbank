# Task specs: WP00–WP04 (plan, evidence, truth, gate, safety)

## WP00 Plan and decisions
Defaults: risk low · rollback revert the doc commit · CG-EXEC · not parallel · capability: coordinator · approval none unless stated.

#### WP00-T01 Record D1–D11 and SR as decisions
- **Objective:** Owner decisions become DEC rows so tests and future agents find them. **Req:** GOV-02.
- **Inputs:** REQUIREMENTS §1, mandate text. **Write scope:** `docs/DECISIONS.md`, `docs/traceability/*`.
- **Steps:** add DEC-55…DEC-66 (`decided`, owner, 2026-12-19) in the existing table format; mark DEC-13/DEC-14 as superseded by D2 and DEC-54's readiness sentence as amended by D3 (text finalised in WP09-T04); note DEC-53 conflict for RND-01 as open.
- **Tests:** `npx vitest run tests/unit/docs` green; ✗ a row without status fails that test.
- **Accept:** every D and SR has one row; no earlier decision text deleted. **Non-goals:** changing product behaviour. **Next:** WP00-T02.

#### WP00-T02 Independent review and owner approval of plan R2
- **Objective:** Plan approved with an execution mode. **Req:** GOV-01. **Approval:** A1.
- **Steps:** independent reviewer reads `docs/execution/*` (not this conversation) and reports gaps; coordinator records fixes as R2.x; owner approves and names Mode A, B or C in `STATE.md`.
- **Accept:** approval line with date and mode in `STATE.md`. **Effort:** S/low. **Next:** WP00-T03 and every WP whose deps are met.

#### WP00-T03 Freeze baseline and open the batch branch
- **Objective:** One batch branch from `develop` (DEC-44). **Steps:** confirm `develop` = `b9651eb` or record the new head; leave the owner's uncommitted work (`engineering.json` staged, `setup.sh`, untracked skills) untouched; create `recovery/r2` from `develop`; commit `docs/execution/*` there only when the owner approves.
- **Tests:** `git status` before/after identical except the new branch. ✗ no `stash`, `reset` or `clean`. **Next:** all READY tasks.

## WP01 Temporary PREP 2024 incident evidence (D1)
Defaults: risk medium (production read) · rollback: delete the evidence folder · no repo writes · capability: careful operator · approval as listed.

#### WP01-T01 Revise and review the evidence script
- **Objective:** smallest safe read-only operation. **Req:** GOV-03. **Deps:** WP00-T02. **Input:** `/tmp/forensic-r3/preserve-prep2024.sh` (Round 2; re-create from the Round 2 report if `/tmp` was cleared).
- **Changes:** check free space on `/backups` first (stop if < 3× original size); use the live original when present and scan backups only when it is missing, newest first, stopping at the first sha256 match (no full sweep); keep `default_transaction_read_only`, exactly-one-source match, `owner_id` removed; drop `import_page` rows except page numbers and status (book text not needed; truth comes from the PDF); write `DELETE-BY` (deadline = 14 days after run or WP19-T02 R4, whichever first) into the folder; `chmod -R go-rwx`.
- **Tests:** `sh -n` and busybox `sh -n`; dry run against a disposable local Postgres with a fake archive built like `scripts/backup/run.sh`; ✗ two matching sources → exits 2 without copying; ✗ read-write session → exits 1.
- **Accept:** reviewer signs that no credential is printed and no other user's data is exported. **Next:** WP01-T02.

#### WP01-T02 Run the script once — **Approval A2**
- **Steps:** owner (or agent on the owner's word) pastes it into the Coolify `backup` container terminal; output saved without secrets. **Accept:** "ORIGINAL PRESERVED" or a recorded reason. If the original is gone and no backup verifies, record it and ask the owner for their own copy (fastest path). **Next:** WP01-T03.

#### WP01-T03 Move evidence off the server and verify
- **Steps:** copy to `/workspace/.uploads/evidence/` (git-ignored, mode 700); verify `MANIFEST.sha256`; delete the server copy; record the deadline in `STATE.md`. **Accept:** manifest matches; server folder removed. **Next:** WP02-T02, WP04-T02.

#### WP01-T04 Delete the evidence by its deadline — **Approval A3**
- **Steps:** delete the local folder; record file count, size and deletion time. ✗ never kept "just in case" (D2). **Next:** —.

## WP02 Independent ground truth and holdout
Defaults: risk medium (truth errors propagate) · rollback: revert truth files · CG-BENCH · books and truth under `.data/` (git-ignored) · capability: careful reader with image input; stronger model for table pages.

#### WP02-T01 Truth schema, private render tool, critical tokens
- **Objective:** a truth format independent of any extractor. **Req:** GOV-04, GOV-06.
- **Reuse:** `src/server/tools/extraction-bench` runner, `mutool draw` (200 dpi). **Write scope:** `src/server/tools/truth/*`, `tests/unit/tools/truth*.test.ts`.
- **Steps:** JSON schema per question: identity (section, printed global and local numbers, pages), stem paragraphs, options (label, text), source answer, explanation (full), case id, required figures and tables (page, box), reading-order notes, critical tokens (numbers, units, ranges, signs, doses, negations, NOT/EXCEPT, comparisons, table cell triples); renderer writes PNGs to `.data/truth/<book-sha>/pages/` and deletes them after use (D2); a token extractor for truth text.
- **Tests:** schema rejects a question without pages; ✗ token extractor misses no item in a 40-case fixture of units, decimals and negations.
- **Accept:** schema + tool merged; no book text in Git. **Next:** WP02-T02, WP02-T03, WP02-T06.

#### WP02-T02 PREP 2024: visual truth for all 18 questions
- **Req:** GOV-04 · **Defects:** DF-01, DF-03, DF-05, DF-33. **Deps:** WP02-T01; the PDF (owner copy or WP01-T03).
- **Steps:** transcribe each question from rendered pages; a second independent pass checks every critical token and table; compare with saved rows from WP01 if available and list every defect (not only Incidents A and B).
- **Accept:** 18 questions, two-pass agreement recorded; defect list added to `DEFECTS.md` by the coordinator. **Effort:** M/high. **Next:** WP03-T01, WP04-T02.

#### WP02-T03 PREP 2022: visual truth for all questions
- Same method for every question; reconcile historical ordinals with printed numbers; replaces `.data/truth/prep.truth.json` (kept untouched as history until WP09-T05). **Req:** GOV-04 · **Defects:** DF-02, DF-12. **Effort:** L/high. **Next:** WP03-T01.

#### WP02-T04 Truth for the 8 pilot pages
- PREP 2024 p14, p44, one explanation-overrun page, one table page; PREP 2022 p70, p128, p1, one furniture page; none from the holdout. **Next:** WP10-T03.

#### WP02-T05 Representative books and sealed holdout — **Approval A4**
- **Steps:** owner supplies ≥ 3 solved digital books covering ACCEPTANCE §3.4 layouts and seals ≥ 2 holdout books (file sha256 recorded in `STATE.md`; files stored where agents do not read them until WP19-T02). Representative books get truth by the WP02-T02 method. **Accept:** layout coverage table in `STATE.md`; gaps listed as evidence gaps.

#### WP02-T06 Committed hashes and verdict format
- `docs/release-evidence/corpus.json`: book sha256, truth file sha256, question count, layout tags; no book text. ✗ secretlint and a "no sentence longer than 8 words from truth" check on the file.

## WP03 Enforceable fidelity gate
Defaults: risk high (gate errors hide corruption) · rollback: revert · capability: strong reasoning · reviewer required.

#### WP03-T01 Fidelity scorer (rebuild)
- **Req:** GOV-07, IMP-14 · **Defects:** DF-12, DF-13. **Deps:** WP02-T01, WP02-T03 (WP02-T02 when ready). **Reuse:** bench runner and corpus loader. **Write scope:** `src/server/tools/fidelity/*`, `tests/unit/tools/fidelity*.test.ts`, `package.json` script `bench:fidelity`.
- **Steps:** match saved or pipeline questions to truth by pages and content (never by inferred number); compute ACCEPTANCE §3.1 metrics per book and category; classify CE-01..CE-11 and INFO; print per-question verdicts without book text.
- **Tests:** perfect copy of truth → all pass; ✗ a duplicated question counts as a false detection; ✗ an extractor-failed question stays in the denominator.
- **Accept:** reproduces Round 1 findings on PREP 2022 (ordinals 16, 26, 46, 58, 71 flagged CE-03/CE-05). **Next:** WP03-T02, WP03-T03, WP05-T01.

#### WP03-T02 Negative controls NC-01..NC-10
- Mutate truth-matched copies as in ACCEPTANCE §3.6; each must fail. Record red and green in `.genesis/proofs`-style evidence (no change to `.genesis/*`). **Accept:** 10/10 red. **Next:** WP05-T01.

#### WP03-T03 Release evidence record and fingerprint
- **Write scope:** `scripts/release-evidence/*`, `docs/release-evidence/`. Implements ACCEPTANCE §3.5; the scorer writes `pass`/`fail` files append-only. ✗ a second run never overwrites; ✗ fingerprint unchanged when only evidence files change.

#### WP03-T04 Block merge to `main` without passing evidence — **Approval A5**
- Extend the existing pre-push hook and CI job (no new service): if the fingerprint differs from `main` and touches `src/server/capabilities/sources` or `questions/domain`, require a newest `pass` and no `fail` record. Prove with a planted `fail` (blocked) and a `pass` (allowed). **Risk:** policy file change → owner approval (AGENTS.md).

#### WP03-T05 Traceability for M43–M51 and a surface column
- Add rows for DEC-46, DEC-51..DEC-54 requirements and the REQUIREMENTS ids; add a `surface` column (setup, tutor, exam, take, review, import, library); extend `tests/unit/docs/traceability.test.ts` to require it for STU/NAV/FLT rows. **Defects:** DF-30.

## WP04 Safety: voiding and containment (train R0)
Defaults: risk high (learner data) · rollback: batch undo by id; voiding is a flag, never a delete · capability: careful · reviewer required.

#### WP04-T01 Void corrupted items in unfinished sessions (D4)
- **Req:** CNT-01 · **Defects:** DF-16. **Write scope:** migration `study_item.voided_at`, `voided_reason` (nullable); `study/use-cases/{items,sessions}.ts`, scoring and mastery queries; `contracts/study.ts` (item `voided`), exam-ui notice.
- **Rules (proposed, owner confirms in WP17-T01's decision list):** a question placed on hold for a confirmed critical defect voids its items in **active** sessions only; a voided item stays visible with a notice, cannot be answered, is excluded from the score denominator and numerator, from mastery, spaced review and goal counts; an attempt already recorded stays stored and auditable; finished sessions are never changed; new sessions never draw held questions (already true via eligibility).
- **Tests:** answered-then-voided item leaves the score unchanged in a finished session and is excluded in an active one; ✗ a learner cannot answer a voided item; ✗ mastery ignores voided attempts.
- **Next:** WP04-T03, WP14-T01.

#### WP04-T02 Read-only production inventory and dry run — **Approval A6a**
- Read-only SQL (same safeguards as WP01) listing ready questions per source with signatures of DF-01/02/03/05/09 (scorer heuristics without truth) plus truth-backed verdicts for PREP 2022/2024; output: ids, reason, evidence, affected active sessions, counts. No writes.

#### WP04-T03 Reversible status batch tool
- **Write scope:** `scripts/batches/*`, `questions/adapters/question-writes.ts` (batch entry point). A batch file lists question id, from-status, to-status, reason, evidence ref; apply writes a `question_version` with origin `containment` and a batch id; undo restores by batch id. ✗ refuses a question whose version changed since the dry run; ✗ never deletes.

#### WP04-T04 Apply the containment batch — **Approval A6**
- After R0 (voiding) is in production. Short transactions; record counts before and after.

#### WP04-T05 Verify containment
- Held questions absent from new sessions; active sessions show voided items; finished sessions unchanged; marks, notes, history intact (row counts).
