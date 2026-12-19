# Task specs: WP05–WP09 (import core REBUILD, train R4)

Decision and boundary: `COMPONENTS.md` §1. Package defaults: risk high · rollback: the new core is
selected only in dev/test until WP09-T04, so rollback before switch-over = drop the branch; after,
redeploy the previous `main` (no data migration involved) · capability: strong reasoning for
T marked ★, routine model otherwise · every task runs `bench:fidelity` on tuning + regression books
and attaches the per-category table to its evidence · no book names, page numbers or known answers
in production code (M§3.4) · Genesis 400/50/10.

**Code layout (confirmed against `.genesis/docs/10` and `depcruise` in WP05-T01):** pure logic in
`src/server/capabilities/sources/domain/structure/<area>/`; tool calls in `sources/adapters/`;
orchestration in `sources/use-cases/read-structure.ts`; contract in `src/contracts/structure-map.ts`.
Conflict groups: CG-CORE-READ `structure/{elements,order}/*` + `adapters/stext-elements.ts` ·
CG-CORE-TABLE `structure/tables/*` + `adapters/trace-rulings.ts` · CG-CORE-OCR `structure/ocr/*` ·
CG-CORE-VERIFY `structure/second-engine/*` + `adapters/poppler-words.ts` · CG-CORE-MAP
`structure/{survey,regions,numbering}/*` · CG-CORE-VALID `structure/validate/*` · CG-CORE-LINK
`structure/links/answers/*` · CG-CORE-LINK2 `structure/links/logical/*` · CG-CORE-MEDIA
`structure/media/*` · CG-CORE-USE `use-cases/{read-structure,read-with-pipeline}.ts` · CG-READY
`structure/readiness/*` + `questions/domain/imported.ts` · CG-READY2 `structure/integrity/*`.

## WP05 Contracts and harness

#### WP05-T01 ★ Freeze the import-core and structure-map contracts
- **Req:** IMP-06, IMP-15 · **Deps:** WP03-T02. **Reuse:** `PipelineReading` (output, unchanged), `contracts/document-map.ts` ideas, `contracts/detection.ts` issues.
- **Contract content:** `Element {id = sha256(sourceSha, extractor@version, page, nativeIndex), page, box, kind (text_line | image | rule | ocr_line), text, font, contentHash}`; `Region {id, kind (cover, front_matter, section_title, question, stem, option, case, figure, table, answer_entry, explanation_entry, reference, objective, peer_stats, furniture, unassigned), elementIds (exclusive)}`; `Relation {kind (answer_of, explanation_of, case_of, figure_of, table_of, option_media_of, continues), from, to}`; `Layout {section, columns, numbering (global | section | none), answerPlacement (inline | key | section)}`; remap table for extractor changes (page, box overlap, content hash → stale when unmatched); AI proposal shape (element ids only).
- **Steps:** write the contract with zod; ADR in `docs/adr/` (domain-modeling skill); confirm folder placement with depcruise rules; freeze (barrier B1).
- **Tests:** contract unit tests; ✗ a region reusing an element of another region is rejected; ✗ a relation to an unknown id is rejected.
- **Accept:** reviewer sign-off; no change to `PipelineReading` or persistence. **Effort:** M/high. **Next:** all WP06–WP08, WP10-T02.

#### WP05-T02 Temporary old-vs-new comparison harness
- `bench:fidelity --core=old|new` on the same corpus, side-by-side table. Dev-only; deleted in WP09-T05. **Write scope:** `src/server/tools/fidelity/compare.ts`. ✗ not reachable from `src/server/main.ts`.

#### WP05-T03 Core skeleton behind the existing seam
- `read-structure.ts` returns `PipelineReading`; selected by an internal option used only by tests and the harness (not an environment switch in production). Empty-document and one-question fixtures pass end to end through persistence in an integration test.

## WP06 Physical reading

#### WP06-T01 Native elements with stable ids
- **Req:** IMP-01 · **Defects:** DF-02. **Reuse:** `adapters/stext.ts` (mutool stext), `placed-images.ts`. **Write scope:** CG-CORE-READ.
- **Steps:** keep MuPDF blocks and lines as elements in native order with word order inside each line untouched; keep font size, weight and boxes; images and vector rules as elements; ids per contract.
- **Tests:** native order equals mutool's on PREP 2022 p70/p128 fixtures (rendered from synthetic HTML tables, not book pages); ✗ two runs give identical ids; ✗ a changed extractor version gives new ids and a remap.
- **Accept:** zero word-order changes inside native lines in the corpus. **Next:** WP06-T02..T04, WP07-T01.

#### WP06-T02 ★ Reading order per page
- **Req:** IMP-02 · **Defects:** DF-02, DF-05. Column detection from element x-ranges and gutters; order = columns left→right (right→left for RTL pages), top→bottom inside a column; full-width elements break columns; sub/superscripts attach to their baseline neighbour; hyphenation kept as INFO.
- **Tests:** synthetic fixtures for 1, 2, mixed columns, lists, sub/superscripts, units, Arabic pages; ✗ no element crosses a column; corpus CE-03 = 0.

#### WP06-T03 ★ Ruled-table cells from trace rulings
- **Req:** IMP-03. **Reuse:** `mutool draw -F trace` (proved in Round 2). **Write scope:** CG-CORE-TABLE.
- **Steps:** horizontal and vertical rulings → grid; elements assigned to cells by box; multi-line cells and row labels; merged cells by missing rulings; header row by font. An unruled or uncertain table → `table` region kept as the native image with a review reason, never flattened text.
- **Tests:** synthetic ruled tables (units, ranges, merged cells); ✗ a table with a broken grid becomes an image, not text; corpus CE-05 = 0.

#### WP06-T04 OCR routing onto elements
- **Req:** IMP-04. **Reuse:** `adapters/ocr-tool.ts`, existing scanned detection. Pages without a usable text layer become `ocr_line` elements; no OCR on text pages; no re-OCR for saved questions. ✗ scanned fixture text page count = OCR count.

#### WP06-T05 Second-engine critical-token check
- **Req:** IMP-05. **Reuse:** `pdftotext -bbox-layout` (Poppler, present in the image). Compare critical tokens per region on risk pages (tables, numbers, units, NOT/EXCEPT) and a 10% random sample; a critical difference → review reason; harmless differences → INFO. Measure time; skip when measured cost exceeds benefit and record it.

## WP07 Structure map

#### WP07-T01 ★ Document survey and furniture
- **Req:** IMP-06 · **Defects:** DF-03, DF-14. **Reuse:** `domain/document-map/{survey-signals,patterns,sections}.ts` logic where sound.
- **Steps:** classify pages (cover, back cover, contents, front matter, question section, answer section, explanation section, appendix); layout per section; furniture = elements repeating by position and fingerprint across pages outside question content, or on cover/front pages; furniture is a region (kept in the map, not deleted).
- **Tests:** synthetic book with running headers of the Incident B shape (header carrying "Question n/m"); ✗ a repeated clinical figure inside questions is not furniture; NC-09 red.

#### WP07-T02 ★ Question regions and boundaries
- **Req:** IMP-08 · **Defects:** DF-01, DF-06. **Steps:** question starts from label patterns per layout (labelled) or from layout cues (unlabelled: section titles, numbering in the margin, option blocks); a question region ends at the next start, an answer/explanation region, or section end; explanation entries are their own regions and can never be absorbed by a stem; cross-page continuation via `continues`.
- **Tests:** Incident A shape (unlabelled question after an explanation) and mid-page starts; ✗ NC-06 red; corpus CE-01, CE-11 = 0.

#### WP07-T03 Numbering model
- **Req:** IMP-07. Section-scoped numbers with resets, repeated numbers, unnumbered questions identified by anchor + order; no global +1 inference; printed global number kept as provenance. ✗ a reset section links answers inside the section only.

#### WP07-T04 Structure-map validator
- **Req:** IMP-06 · **Defects:** DF-04. Existence, exclusive ownership, relation types, reading order, unassigned content near questions (blocks) vs far (report only), stale ids. Reuses option and file checks from `detection/checks`. ✗ each rule has a failing fixture.

## WP08 Linking, media, assembly

#### WP08-T01 ★ Answer and explanation linking
- **Req:** IMP-09, IMP-10 · **Defects:** DF-01, DF-09. Inline answers, answer keys, separate explanation sections, far-distance links by (section, number) or anchor; full explanation text; no proximity-only link; ambiguity recorded. **Reuse:** `domain/answer-marks.ts` parsing. ✗ a missing explanation that exists in the source is a defect; corpus answer and explanation linking ≥ 99%.

#### WP08-T02 Cases, references, objectives, peer statistics
- **Req:** IMP-08, IMP-11 · **Defects:** DF-06. Logical regions: shared case linked to its questions; references, objectives, peer statistics kept apart from stems (stored with the explanation where the source places them). ✗ NC for a peer-statistics line inside a stem.

#### WP08-T03 ★ One media classification and ownership
- **Req:** IMP-12, IMP-13 · **Defects:** DF-07, DF-08. Order: inside a question region or referenced ("Figure", "shown") → educational with owner; furniture region → decorative (not stored as media); otherwise unresolved-educational (holds that question) or unknown (report only). Native resolution kept. **Reuse:** image extraction, crops, png encode. ✗ an image with no question before it is never attached to a far question; ✗ repeated clinical images stay educational.

#### WP08-T04 Assembly into `PipelineReading`
- **Req:** IMP-10, STU-03 (data side). Options carry label and text separately (already the stored shape; no label in text); explanation complete; media and extras mapped; `blocks` for the 7-day `import_block`; `pipeline_facts` without source sentences (DF-32). Integration test: import → saved rows equal truth for the synthetic book.

## WP09 Readiness, gate and switch-over

#### WP09-T01 ★ Layered readiness and review reasons
- **Req:** RDY-01, RDY-03, RDY-04 · **Defects:** DF-04. Ready only when structure, boundaries, order, options, answer, explanation (when the source has one), required media, integrity and validator pass; new review-reason values (additive) for each failed layer; manual corrections untouched; no AI required. ✗ each layer failing alone holds the question.

#### WP09-T02 Clinical-integrity check
- **Req:** RDY-02. Critical tokens of each question compared across native text, second engine (where run) and table cells; any critical mismatch holds. NC-01..03, NC-10 red.

#### WP09-T03 ★ Corpus gate run (G2)
- **Req:** IMP-14, RDY-04. New core on tuning, regression and representative books; D7 thresholds per book and category; false-hold reported. Writes release evidence. Failing categories go back to the owning task with the evidence (loop until pass or owner decision). **Accept:** all books pass.

#### WP09-T04 Switch-over and DEC-54 amendment — **Approval A15**
- `readWithPipeline` calls the new core only; the old path is unreachable; DEC-54 readiness wording amended per D3 (owner approves text). Integration and e2e suites green.

#### WP09-T05 Remove the old import internals
- **Req:** IMP-15 · **Defects:** DF-08, DF-09, DF-15. Delete the COMPONENTS §3 list after `npx knip` and depcruise confirm no users; delete the comparison harness; replace the old unit tests with core tests. **Accept:** `G check --full` green; line count of `sources/` reported before and after.
