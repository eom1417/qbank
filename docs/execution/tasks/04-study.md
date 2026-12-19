# Task specs: WP12–WP14 (study experience, train R1)

Defaults: risk medium (learner-facing) · rollback: redeploy previous `main`; new tables are additive
and left in place · capability: routine model, frontend-design skill for T01/T03 · tests on the
**study surfaces** (Tutor, Exam, take) with WP12-T02 fixtures, phone and desktop projects · design
tokens and shared components only · one engine (DEC-32).

## WP12 Contract, fixtures, baselines

#### WP12-T01 Study contract from Design Lab v2 — **Approval A7**
- **Req:** STU-01 · **Defects:** DF-20. **Input:** `.data/design-lab/v2/CONTRACT.md` and the four models (Clinic Pro, Calm Minimal, Native Mobile, Study Warm). **Write scope:** `docs/product/study-contract.md`.
- **Steps:** one row per interaction: `SC-xx`, prototype evidence (file:line), current product behaviour, gap, reusable components, required change, test id, acceptance; model-specific gestures listed for the owner to keep or decline; no prototype seed questions copied.
- **Accept:** owner approves; every row maps to an STU/NAV id. **Next:** WP13, WP14.

#### WP12-T02 Realistic synthetic study fixtures
- Multi-paragraph case, ruled table, 2–3 figures, long options, Arabic and English, an explanation with references; in `tests/support/study-fixtures.ts`; no book content.

#### WP12-T03 Screenshot baselines
- Playwright `toHaveScreenshot` (already installed) for Tutor, Exam, navigator, pre-finish, viewer, setup × phone/desktop × 4 skins × light/dark; baselines committed; diffs need approval. **Defects:** DF-29.

## WP13 Presentation and tools

#### WP13-T01 Question and option rendering
- **Req:** STU-02, STU-03 · **Defects:** DF-17. **Write scope:** `exam-ui/{QuestionCard,choices}.ts(x)`, `study/ExamScreen.tsx`. Paragraphs from stored line breaks; option label separate and bold, text without the letter; tables as structured cells or the source image; session position and source details outside the stem. ✗ option identity unchanged when labels change.

#### WP13-T02 Header flag, favourite, report
- **Req:** STU-06 · **Defects:** DF-18. Header toggles with `aria-pressed`, immediate state, honest failure; report moves to the overflow menu. Depends on WP16-T01 for invited learners.

#### WP13-T03 Media viewer in study
- **Req:** STU-08 · **Defects:** DF-19. Move `sources/MediaViewer.tsx` into the design system (one owner) and use it in study: tap to open, pinch, pan, double-tap, reset, gallery, captions, stored resolution, accessible close, focus return; picture access unchanged (`sessionPicture`). Desktop tests here; iPhone in WP13-T07.

#### WP13-T04 Highlights
- **Req:** STU-04, SHR-01. New table `question_highlight (id, owner_id, question_id, version, field, start, end, created_at)` (migration, additive); routes under study with learner ownership; anchors by text offsets in the snapshot version; a different version shows none (no silent reattachment); CSS Highlight API with fallback; stem, options, case, explanation (after reveal). ✗ another account cannot read or delete; ✗ revoked learner gets 404.

#### WP13-T05 Elimination
- **Req:** STU-05. `study_item.eliminated` (smallint[] of option indexes, additive); toggle and undo; eliminating the selected option clears it; eliminated options not selectable; persists across reload; read-only after submission. ✗ canonical options untouched.

#### WP13-T06 Notes, report detail, text size, keyboard, touch tools
- **Req:** STU-07, STU-09. Session notes via existing notes; optional report detail; text size (token steps, saved per account); keys 1–5, ←/→, F, Enter, Esc; mobile tool bar; shortcuts off while selecting text or inside dialogs.

#### WP13-T07 Real iPhone Safari verification
- **Req:** STU-10. Checklist for selection + highlight, long-press elimination (if kept in SC), viewer gestures, tool bar; record device model and iOS version.

## WP14 Navigator and pre-finish review

#### WP14-T01 Navigation contract and server data
- **Req:** NAV-01. Extend `contracts/study.ts` session view with per-item state (answered, flagged, selected-not-submitted, locked, voided) without correctness in Exam; freeze (barrier B1).

#### WP14-T02 Navigator for Tutor and Exam
- **Req:** NAV-02. Extend `exam-ui/ExamMap.tsx` to Tutor; filters all/flagged/answered/unanswered with live counts; jump where allowed; next flagged; return to current; reachable from the header on phone and desktop.

#### WP14-T03 Pre-finish review
- **Req:** NAV-03. Before finishing Tutor or submitting Exam: totals, unanswered, flagged, voided, unsaved; jump back; distinct from submitting one answer. ✗ save failure blocks finishing until resolved or confirmed.
