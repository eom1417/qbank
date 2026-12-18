# M50: solved-book import — mapping first, automatic acceptance, organized classification

**Status: APPROVED FOR IMPLEMENTATION (owner, 2026-12-18, after planning Round 2; DEC-54).** This
is the single controlling plan for the book-import pipeline. A material deviation is stated and
approved, never introduced silently.

## 1. Binding owner requirements

A solved MCQ book goes in; complete, correctly associated, source-faithful questions come out,
ready to study. Simplicity · local first · mapping first · source fidelity · independent optional
AI · automatic acceptance of complete source questions · organized medical classification.

The whole import works with zero AI requests; AI never stands between a complete source question
and study. Everything below lives in the existing orchestrator: no new service or dependency.

## 2. Pipeline order (controlling)

```
UPLOAD                      validate, store, register, queue                 (unchanged)
  |
DOCUMENT MAPPING            survey  -> local mapping OR AI mapping -> validated Document Map
  |
READING directed by map     native text | local OCR where needed | optional AI OCR correction
  |
DETECTION directed by map   existing role rules under the section pattern | optional AI help
  |
ORGANIZING AND LINKING      stem, options, printed answer, explanation, media, case
  |
COMPLETENESS CHECK          expected vs found; one bounded read of the original for a named gap
  |
SAVE ORIGINAL QUESTIONS     version 1; incomplete ones saved and held with their reason
  |
AUTOMATIC READINESS         complete source question = eligible; studyable at once
  |
OPTIONAL, each on its own   enhancements and classification on saved questions
```

## 3. Mapping

### 3.1 Survey (a substep of mapping, not an extraction pass)

Gathers: page count and sizes (`inspectPdf`), the native text layer of every page
(`readTextLayer`, MuPDF, no OCR), the picture inventory with boxes and no OCR
(`pipeline-units.ts`, split so pictures can be listed unread), columns (`domain/columns.ts`) and
layout signatures (`document-map/sampling.ts`).

It never runs the role walk (`classifyLines`), assembles questions, runs checks, or OCRs the whole
document. Its native text is saved as the pages' checkpoints (`imports.savePage`, reading `text`),
so the reading stage does not extract it again.

### 3.2 Local mapping

Counts the existing stateless line signals per page (`detection/roles/signals.ts`:
`questionLabel`, `optionLabel`, `inlineAnswer`, `keyEntries`, `isKeyHeading`, `explanationStart`,
headings), groups pages into sections (`document-map/sections.ts`), finds numbering restarts and
takes each section's dominant pattern.

Scanned pages have no survey text: the mapper reads a bounded representative sample by local OCR,
one page per layout signature per run of pages, spread over beginning, middle and end. It reads
more pages locally when a sampled page disagrees with its group or a section stays unsettled. A
page's pattern is marked `lent` when it was taken from a sampled page of the same signature; a
group with no sampled page gets no pattern (§3.5), never an assumed one.

### 3.3 AI mapping (independent path)

1. Survey (§3.1). No local mapper, no detection.
2. Sample: first pages, a middle and an end page, every layout change, every candidate answer
   section (pages dense in short numbered lines or under an answers heading). Start with the
   smallest sample (about 6 pages); grow only on contradiction or an unsettled section, inside the
   job's request budget.
3. Ask one closed question whose reply is the `SectionPattern` enums and page kinds (§3.4). No
   free text, no question content. A text page is sent as its native text; a scanned page as an
   image at reading resolution, few pages per request (the 36 dpi thumbnails of today's `D0.map`
   cannot show labels and are not used for this).
4. Validate (§3.5). 5. Apply.

Reuses the `D0.map` lesson slot, `runLesson`, the step cache, the `map` capability, `permittedAi`
and the dispatch cap. Hybrid stays as: local mapping, then AI only for sections left unsettled.

### 3.4 Document Map contract (`src/contracts/document-map.ts`, one output for both paths)

Kept: `pages[]` (`kind`, `columns`, `reading: text|ocr|mixed|none`, `numbers`, `pictures`,
`tables`, `by`), `sections[]`, `unmapped[]`, `sampled[]`. Added:

```ts
SectionPattern = {
  questionStart: 'prefixed' | 'bare_number' | 'unnumbered', // "Question: 2" | "12." | none
  questionRef: 'none' | 'after_options', // a printed "Question: N" that names the question just read
  options: 'latin' | 'lower' | 'arabic' | 'digits',
  answer: 'inline' | 'key_table' | 'answer_section' | 'none',
  explanation: 'after_answer' | 'answer_section' | 'none',
  media: 'in_question' | 'in_explanation' | 'both' | 'none',
};
MappedPage += { evidence: 'read' | 'lent' };
MapSection += {
  chapter: number, // counts up at each numbering restart or chapter heading
  numbers: { first: number, last: number } | null,
  pattern: SectionPattern | null, // null = unresolved: generic rules, reported
  answersFor: number | null, // the chapter a key table or answer section answers
};
```

Coverage of the required structure: question starts and references (`questionStart`,
`questionRef`); option labels; inline answers, key tables and separate answer sections (`answer`,
`answersFor`); explanations; chapters and restarts (`chapter`, `numbers`); questions across pages
(a section is a page range, a page break inside it never closes a question); reading order
(`columns`); figures and tables (`media`, per-page counts); several patterns (one per section);
text, scanned and mixed pages (`reading`); ambiguity (`pattern: null`, `unmapped`).

In the PREP 2022 file on disk `Question: N` opens each question (twelve monthly sections numbered
1–6); `questionRef` covers a book that prints it after the options. Both forms are tested (§4).

### 3.5 Validation (both paths)

A section's pattern stands only when local evidence agrees: its label, option and answer forms
are found on the section's pages in the survey text, or on the locally read sample for scans. A
pattern that fails, or a sample that stays inconclusive within budget, gives `pattern: null`: the
section is read by today's generic rules, listed as unresolved in the report, and its questions
are judged by source fidelity like any other. A map never overrides clear source evidence, and
nothing unmapped is dropped.

## 4. Operational use of the map

Call sequence after approval (`pipelineOutcome`):

```
survey(file, range)                          -> Survey { pages: PageText[], pictures, signatures }
mapDocument(file, survey, strategy, deps)    -> DocumentMap            (step 'map', first step)
readPages(job, source, file, map)            -> page checkpoints       (step 'read')
detect(file, { map, reader, lessons, ... })
  readLines(file, reader, map)               -> FileLines
  classifyLines(file, map)                   -> LineRole[]             (step 'roles')
  linkQuestions(file, roles, map)            -> DraftQuestion[]        (step 'link')
  runChecks(file, roles, questions, map)     -> Doubt[]                (step 'check')
recoverGaps(file, map, detection)            -> at most one more local read per named gap
savePipeline(...)                            (unchanged)
```

| Stage        | What the map decides                                                                                                                                                                                                                                                                   |
| ------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Reading      | Method per page from `reading`: native text, OCR, or both. Reading order from `columns`. A picture on a text page is a figure and is kept unread; it is read as text only on a scanned or mixed page, or in recovery of a named gap.                                                   |
| Detection    | Only the section's `questionStart` form opens a question; a `questionRef` line never does; only the section's option system makes an option; in a key table or answer section a numbered opening is an answer entry. A `null` pattern leaves today's rules as they are.                |
| Linking      | Identity = chapter + number + occurrence. `matchKeys` pairs an answer section with the chapter in `answersFor` instead of guessing by order. An explanation ends at the next mapped question start and is never the next question's case. `media` says which side a figure belongs to. |
| Completeness | A section that maps numbers 1–6 and yields five questions, a question short of the section's option count, or an answer section entry with no question, raises a named gap with its page.                                                                                              |

Order is proven on the application path (`tests/integration/import-map-first.test.ts`): a real
upload through the worker with the OCR and render adapters recorded. The test asserts that the
first recorded step is `map`; that before it ends there was no role walk and no OCR call beyond
the map's own sample; that the native text was extracted once; and, with a fixture book, that
changing only the map changes the extraction (a numbered list inside an explanation opens no
question under a `prefixed` section; a `Question: N` line after the options opens none).

## 5. Reading and OCR

Digital text: native extraction, no whole-page OCR, no AI transcription. Scans: the existing
local OCR and its bounded concurrency. Mixed: per page and region as the map says. Radiographs,
figures, charts and tables stay pictures, attached to their question; words inside them do not
enter the stem. Optional AI OCR correction is the `ocr` capability alone, grounded in the page
image, and keeps the M49 guard (no change to a value, sign, unit, decimal, negation or option
letter).

## 6. Detection, linking, recovery

The deterministic rules remain the implementation; the map constrains them. Optional AI structure
help (`detect`) acts only on doubts and keeps the evidence-preserving acceptance
(`assist/evidence-kept.ts`).

Recovery: a gap named by the completeness check gets one more local read of that page region
(higher resolution, or OCR where the text layer was empty). AI only under `ocr`, `detect` or
`recover`. What stays missing is saved, held and reported. An option the book prints and the
reading missed is an extraction defect (`too_few_options`, gap named); a question the book prints
with one option is `single_option` and a candidate for optional option generation. Generation
never fills an extraction defect.

## 7. Automatic source acceptance

`eligibilityOf` (`questions/domain/imported.ts`) stays the one rule: MCQ, an answer with
provenance `source` or `manual`, no holding reason. A printed answer already saves as `source`.

Holding (unchanged): missing or empty stem, missing or damaged options, no source answer,
ambiguous or conflicting answer evidence, unreadable required text, missing required picture,
table or case, unread question text, AI-only or unsupported generated content.

No longer holding a complete question: an inferred or consistently restarting number; a long
option whose sequence is complete and holds no answer words; an unknown family; no
classification; no explanation where the book has none; an identical duplicate (the study pool
already asks a copy once).

Required media is decided by evidence, not by the word "Figure": a picture inside the question's
span, the section's `media` pattern, or a reference in the stem each make it required. A picture
that is required and not kept, or whose owner between two questions is unsettled, holds; a
picture that is kept and placed does not.

Acceptance states fidelity to the book, not medical validation. The report says so.

## 8. Source answer and medical verification

The printed answer is never replaced by AI. With verification enabled, a differing proposal is
stored beside the source answer with its basis, and both are shown. DEC-47 is not changed by this
plan: a disagreement on an enabled verification holds the question as today. Whether an
unsupported model disagreement should hold is a separate owner decision (§20). Unmodified source
questions carry no verification requirement.

## 9. AI permission boundaries and independent capabilities

One gate, `permittedAi`, with the M49 corrections (every capability of a request allowed; cached
replies gated too). Nothing is preselected: `DEFAULT_ENHANCEMENTS` becomes all off and mapping
`local`; choosing a provider enables nothing.

- During extraction: `map`, `ocr`, `detect`, `recover` (and `marks` for hand-marked notes).
- After originals are saved: `spelling`, `polish`, `organize`, `distractors`, new `findAnswer`,
  `verify`, `updates`, `classify`, `explain`, `topicReview`, `duplicates`.

`findAnswer` acts only on questions with no source answer; `verify` only on answered ones; an
answer found by AI is `ai_suggested` and follows DEC-47. A capability chosen alone runs alone,
with only its own intrinsic check (spelling: the meaning guard). Choosing an enhancement later
runs on saved rows through the existing recheck job; it never maps or reads the file again.

## 10. Classification model

System → main category → optional subtopic, all on the existing `tag` / `question_tag` layer.

One additive migration:

- `tag.kind`: `system` | `category` | `subtopic` | null (null = exam, year, source and other
  existing tags: untouched and outside the hierarchy).
- `tag_link (child_id, parent_id, owner_id)`: category under system, subtopic under category.
  Many-to-many, so one subtopic tag may sit under several categories with a single identity.
- `tag_alias (owner_id, alias, tag_id)`: "Disorders of Sexual Development" → DSD.

Down migration drops the two tables and the column; no existing row is changed, so rollback loses
only the grouping. Existing tags keep their ids, so saved scopes and manual tags keep working.

Canonical categories come from a controlled list in a contract beside `medical-systems.ts`
(clinically coherent, no quota). Local placement at migration time: an existing tag whose name or
alias equals a canonical category or listed subtopic gets its kind and links; every other tag
stays as it is, shown as ungrouped. No manual classification is overwritten.

A question carries the tags themselves: its system(s), its main category or categories, and
optional subtopics. Multiple categories are multiple `question_tag` rows on one question. A CAH
question presenting as DSD carries Adrenal Disorders, DSD and the subtopic CAH; CAH is linked
under both categories.

AI classification (`classify`, light model, batched, saved content only): chooses system and main
category ids from the closed list, more than one only when the question is about both; subtopic
only when clear. A reply outside the list is refused in code. A question with no settled category
is reported unclassified and stays studyable. Classification never changes status.

## 11. Study filter semantics

`StudyScope` gains one optional field; everything else stays, so saved scopes remain valid:

```ts
categories?: { categoryId: uuid, subtopicIds?: uuid[] }[]
```

Pool predicate (`study-pool.ts`, AND across dimensions as DEC-46):

```
bank AND source/year AND status AND marks
AND (systems chosen      -> has any chosen system tag)
AND (topic dimension chosen -> any branch matches)
branch(category, subs)   = has category tag AND (subs empty OR has any of subs)
branch(ungrouped tagIds) = has any of those tags          (today's behaviour)
```

- A. Endocrinology + DSD, no subtopic → every eligible DSD question.
- B. Diabetes Mellitus + MODY → questions with both tags; other diabetes questions are out.
- C. DSD and Adrenal Disorders → the union; a question in both is one row.
- D. DSD with one subtopic, Diabetes Mellitus with none → that DSD subset plus all diabetes.

Each question is one row of the pool, so no branch combination repeats it; `oncePerText` and
shared history across identical copies stay. `facetsOf` returns tags with kind and links and
counts per category; the builder shows Systems, Main categories under them, optional Subtopics
under a chosen category, and ungrouped topics. The preview count and `not_enough_questions`
behave as today: the scope is never widened silently. Shared libraries use the same path through
`libraryOf`; marks and history stay the learner's.

## 12. Safe re-reading

Three operations, three names: read the original book again (the file, or a re-upload whose
sha256 matches); recheck saved questions (no file, recovers nothing); enhance saved questions.

Reconciliation on a re-read:

- Match by source identity (page, number, occurrence), then by same content (the existing
  `sameAs` key) for a question whose page moved.
- Matched: a new version; edits, accepted answers, history and media kept (`question-writes.ts`
  as today, `reimport_differs` where the owner's text differs).
- Unmatched existing question that was eligible: kept as it is, listed in the report as "not
  found in this reading". Not found again is not evidence of a defect.
- Unmatched existing question that was already held and untouched, on a page the new reading
  covered with complete questions: set aside (`archived`, `not_in_reread`, a version recorded,
  restorable), with its media kept. This is the old-fragment case.
- A re-read that fails, is partial, or finds nothing changes no existing question; writes and
  set-aside happen in the one fenced save transaction.

M50 work tree changes: `reread-aside.ts` narrows to the held-fragment case (today it sets aside
any untouched question, valid eligible ones included); a retried re-read stays without AI.

## 13. Report

From saved rows (`import-outcome.ts`): operation (fresh import, re-read from the job's `reread`
flag, retry, recheck, enhancement), mapping strategy and unresolved sections, reading method by
pages, questions expected by the map and found, complete originals, answers, explanations and
media associated, ready, held with reasons, differences from the previous reading, AI
capabilities that ran. Completeness and readiness are separate lines. No verification wording
when verification did not run. Dead report code (`reviewReasons`, `import.report.reasons`) goes.

## 14. Existing work

- M49 (local `develop`, `3163634`, unpushed): kept whole.
- M50 work tree, still needed: re-read route, file match and re-upload; outcome report; the
  version-1 `ai_changes` reset; tests in `reread.test.ts`, `import-outcome.test.ts`,
  `roles*.test.ts`, `checks.test.ts`, `missing-picture.test.ts`.
- M50 fixes the map makes partly redundant, kept as the fallback for unresolved sections:
  figure-caption and picture-as-figure rules (`text-roles.ts`, `walk.ts`), explanation-before-case
  (`cases.ts`), numbered lists in explanations (`option-checks.ts`).
- Replaced: the "(Figure)" word test as the only media safeguard (§7); the broad set-aside (§12).
- Gate failures to resolve first (function length): `questions/index.ts` `createQuestions`,
  `sources/http/routes.ts` `registerSourceRoutes`, `SourceItem.tsx`, and three test bodies.
- Staged `engineering.json` (§20) and untracked owner files stay out of every commit.

## 15. Legacy extraction path

`ai_mode: 'verify'` / `'read'` without AI runs `extractAndSave`, a second extractor. It is frozen
(no new behaviour) and leaves the new upload choices. Saved questions and versions are not
touched: they are plain rows whichever path wrote them. A queued or retried job with a legacy mode
runs the current pipeline with no AI capability (`jobPermits` already gives none without a
choice). The upload API keeps accepting the old values and maps them to `pipeline`. The legacy
code is deleted only after the PREP acceptance passes on the one pipeline.

## 16. Acceptance

- PREP 2022 (sha256 `29d7e9ef…`, 196 pages) through upload, map, read, detect, link, save,
  readiness and a study session, AI off, dispatch ledger unchanged.
- An independent inventory is written from the source before scoring: each question occurrence,
  options, printed answer, explanation, required pictures, tables and cases. The count is open:
  the truth file lists 71 and has no explanations or media; the text layer shows 70 labels and 71
  answer lines over twelve sections numbered 1–6. Denominators are fixed before results.
- Known defects tested by name: question 2 on page 3 with its DXA figure and no figure text in
  the stem, the MRI figure, lost explanations, explanation read as a case, option shape, tables.
- At least three more professionally published solved digital books, provided by the owner
  (inline answers, separate answer section, images or tables, restarting numbers). Hand-corrected
  notes do not stand in for them; until they arrive the limitation is stated in every report.
- Per document: expected, extracted unique (recall), complete stems, options, answers,
  explanations, media, correctly ready, incorrectly ready, unresolved. Targets: 95 % complete
  source-faithful, 99 % answer association, 95 % ready of reference-studyable, zero defective or
  wrongly answered admissions, zero fabricated content, zero AI dispatches locally.
- Classification on a reviewed set: main-category correctness ≥ 95 %, coverage and subtopic
  accuracy reported apart, examples A–D of §11, deduplication, shared-library scope.
- Reference, scanned and holdout regressions unchanged; `G check --full` on the final tree.
- Real-provider acceptance is separate (§20): recorded replies test the code, not the provider.

## 17. Implementation sequence

A. **Preserve and checkpoint.** Resolve the six gate failures and the unsafe re-read behaviours of
§12; commit M50 by explicit paths (never `engineering.json`).
B. **Mapping first.** First change: `SectionPattern` in `src/contracts/document-map.ts` and the
failing `import-map-first.test.ts`. Then survey, local mapper, validation, and the map passed to
reading, `classifyLines`, `assemble`, `runChecks`.
C. **Core workflow.** Completeness and recovery, readiness reasons, media safeguard, re-read
reconciliation, report; PREP inventory and application-path acceptance.
D. **Independent enhancements.** Defaults off, `findAnswer`, legacy path frozen, AI mapping
lesson against recorded replies.
E. **Classification and filtering.** Migration, canonical list, classify prompt, scope branches,
facets, builder.
F. **Final acceptance.** §16.

## 18. Exclusions

A pipeline engine or workflow editor; a second extractor, study engine or filter engine; an
ontology platform; a staging database for re-reads; a new OCR engine or dependency; weakening
DEC-47; any production change, migration run, deployment or AI request not separately authorized.

## 19. Decision changes on approval

- New **DEC-54**: this plan (mapping first, map as input, automatic source acceptance,
  system/category/subtopic, re-read reconciliation).
- **DEC-49** superseded: the map is made before reading from a survey, not from detection's
  roles, and directs extraction; the three strategies and "nothing dropped" remain.
- **DEC-34 / DEC-45 / DEC-48** amended: no capability preselected; `findAnswer` added.
- **DEC-46** amended: the topic dimension becomes category branches with optional subtopics (§11).
- **DEC-47, DEC-50**: unchanged.
- `tests/unit/docs/traceability.test.ts` decision count 53 → 54 with the DEC-54 row.

## 20. External blockers and owner decisions

1. Three additional solved digital books from the owner (needed for F, not for A–E).
2. Real-provider acceptance: the acceptance host's AI is signed out; the dispatch ledger must be
   reconciled against the earlier 40-request authorization before any use; no new allowance is
   assumed. Until then AI mapping and AI classification are proven on recorded replies only and
   reported as not verified with a real provider.
3. `engineering.json` `ready`: the flag ends bootstrap mode. When true, git hooks run the real
   fast and full gates and the agent hook locks kit and policy files against edits; it tightens
   enforcement and cannot pass a gate. HEAD says `false`; the staged `true` predates this work and
   is the owner's to commit or drop. This plan does not need it.
4. Whether an unsupported model disagreement should hold a source-answered question (DEC-47) is
   left as it is unless the owner decides otherwise.
