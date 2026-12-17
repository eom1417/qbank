# M41 A0 + A1: trust in what an import saves

Scope approved by the owner on 2026-12-17 (DEC-47). Baseline `8add898`, branch
`m41-ai-standard`. No AI request was made, and no migration was run. Release stays NO-GO until
A2, B and C are decided.

## A0: what the numbers count

The acceptance sample has 25 rows. Row 22 repeats row 21, so it holds **24 distinct questions**.
Rates are given over both. 22 rows have an answer printed in the book (21 distinct), and 13 are
fit to study by the reference. The reference was fixed before any run and has not been changed.

- **Degraded run:** the paid acceptance run read its pictures while Tesseract's threads fought for
  the processor. Its figures describe that run, not the code.
- **Stable run:** every later figure reads the same pages with one OCR thread.
- A figure from one run is never compared with a figure from the other as if only the code changed.

Books, pages, replies and per-question notes stay in `.data/` (git-ignored).

## A1: rules now in the code

| Rule                                                                                     | Owner                                             |
| ---------------------------------------------------------------------------------------- | ------------------------------------------------- |
| One Tesseract entry: one thread, at most 4 at once, hard time limit, process killed      | `sources/adapters/ocr-tool.ts`, `run-tool.ts`     |
| A reading that failed or was cut short is a visible finding                              | `sources/detection/checks/reading-gaps.ts`        |
| An AI region is taken whole or not at all, and only if printed evidence survives         | `sources/detection/assist/accept-candidate.ts`    |
| A number inferred on a text page asks no AI and does not hold the file                   | `sources/detection/checks/question-checks.ts`     |
| A question that points at a picture it does not have is held                             | `sources/domain/pipeline/missing-picture.ts`      |
| Solvers are not asked about a question they cannot see in full                           | `sources/use-cases/triage-work.ts` (`seesAll`)    |
| An AI answer stays `ai_suggested`; agreement adds a check, never a source                | `questions/domain/triaged.ts`, `triage-change.ts` |
| An answer in the text is the file's only when local rules find the same letter and words | `sources/domain/triage/printed-answer.ts`         |
| An approved answer is carried by meaning: kept, moved with its option, or not passed on  | `questions/domain/approved-answer.ts`             |
| A job keeps its OCR settings and the AI regions set aside (reason and place, no words)   | `sources/use-cases/pipeline-report.ts`            |

## Questions saved before A1 (`ai_verified`)

Read-only count on the local development bank; the production count is unknown.

| Group                                     | Eligible |
| ----------------------------------------- | -------- |
| `ai_verified`, solvers agreed             | 65       |
| `ai_verified`, judge decided              | 3        |
| `ai_verified`, AI corrected the file      | 2        |
| `ai_verified`, taken from the explanation | 8        |
| `source`                                  | 53       |

None of the 78 was accepted or edited by the user. Nothing was reclassified: they stay studyable
until the owner decides, and nothing writes `ai_verified` any more.

**Proposed policy (needs the owner's approval; no permanent exemption):**

1. Count production read-only first, by the same groups.
2. Corrections first: hold the questions where AI overturned the file's answer.
3. Then hold the answers only AI gave, as `ai_suggested`, with a bulk "accept" in review.
4. Answers from an explanation: run the local check; the ones it confirms become `source`.
5. Use the one eligibility rule and the one study pool, so every study mode changes together.
   Attempts, sessions, versions and classifications stay. A session already open is not changed.
6. Back up first, and show the count to the owner before applying.

## A2: smallest scope (recorded, not started)

- Every AI capability works on its own. **OCR correction works with AI detection off** when its
  evidence exists. Nothing is skipped because an unrelated capability is off.
- All switches off, or the global AI switch off, means zero provider calls, proven by a test.
- One permission owner (`permittedAi()`) and one lease owner (`withClaim()`).
- Requests are shared only when permission, allowed changes, attribution and selective reprocessing
  stay correct. Otherwise operations stay separate and narrow.
- Independent organizing and the scheduled AI opt-in (DEC-34).
- An OCR spelling fix may not change a digit, dose, unit or negation.
- Solvers are shown the case and the picture, so questions now held for them can be checked.

Not in A2 without a new decision: a workflow engine, a document map, `import_page.units`, a partial
merge of AI regions.
