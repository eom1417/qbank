# QBank Experience Refoundation (XR): design master plan

**Status:** plan approved with amendments (OD-1..OD-11). Prototype milestone 1 **visually accepted by the owner on
2026-12-21 (50/50 across all ten categories)**. It is now the visual reference: do not redesign, simplify or restyle the
accepted screens. Keep all three appearances with light and dark; the default appearance is still undecided. Acceptance is
visual only: no production integration, deployment or legacy frontend removal is authorised. One revision followed:
on touch screens the highlight toolbar docks above the action bar, clear of the iOS selection menu (confirmed by the
owner on a real iPhone). **Final prototype completion (2026-12-21):** highlight removal fixed (tap a highlight to recolour
or erase it; removal takes the whole touched highlight), and every remaining screen built in the accepted design
language: study (builder, hub, history, rounds, invitations, results, review), library (banks, books, browse, detail,
classification, sharing), import and quality (centre, job, held, duplicates, editor with six distinct operations),
insights, settings, help, landing, sign-in, onboarding, operator console, invitation and share-link entry pages, and
full-page states. All data is synthetic; AI is
simulated and off by default. Newly completed screens **await the owner's visual acceptance**; backend dependencies
are BE-17…BE-27 in `09-architecture-and-api.md` §4.
**Owner acceptance 2026-12-22:** 72/75; highlight removal 2/5 (slow, frustrating on a real device); production
integration authorised on branch `xr/integration` (not merged). **Integrated so far, behind the opt-in switch (BE-15):**
Tutor and Exam workspace, study setup and Home on the real API; highlight taps rebuilt (finger-sized hit area, work
during an active selection, no repaint per render) with optimistic, ordered, recoverable saves. Library, insights,
imports, settings, sharing, goals and results still show the classic screens inside the new shell.
**Date:** 2026-12-21 · **Baseline:** `main` = `6d67c0d` (deployed: Docling engine plus the study tools that the
owner has now rejected visually) · **Directive:** the owner's "Complete UI/UX Refoundation" (2026-12-21).

This folder is the single plan for redesigning the QBank frontend. It does not restate product requirements:
it cites them (`FR-`, `UI-`, `JY-`, `UAT-` in `docs/traceability/`, `DEC-` in `docs/DECISIONS.md`, `D1–D11`,
`STU-`, `NAV-`, `FLT-`, `SHR-`, `GOL-`, `RND-` in `docs/execution/REQUIREMENTS.md`, defects `DF-` in
`docs/execution/DEFECTS.md`) and says how each one survives.

## Map of this plan (directive §48 numbering)

| File | Covers (§48 items) |
| --- | --- |
| `README.md` (this file) | Executive summary, what changes, what stays, owner decisions (30), next phase |
| `01-diagnosis-and-traceability.md` | 1 Current UX failure analysis · 2 Requirement traceability · contradictions found |
| `02-benchmarks-and-principles.md` | 4 Benchmark findings · 3 Experience vision · 8 Design principles |
| `03-information-architecture.md` | 5 Information architecture · 6 Screen inventory · 7 User journeys |
| `04-visual-foundations.md` | 9 Typography · 10 Colour and semantic tokens · 11 Spacing and layout · 13 Appearances · motion |
| `05-components.md` | 12 Component inventory and per-component state specification |
| `06-study-workspace.md` | 14 Study workspace · 19 Interaction specifications (answer, eliminate, flag, favourite, highlight, notes, navigator, pre-finish, explanation, media) |
| `07-screens.md` | Entry, Home, Library, Study builder, Classification, Results and history, Insights |
| `07b-screens-content.md` | 15 Import center and quality center · 16 AI experience · Sharing, goals, settings, operator, system states |
| `08-responsive-accessibility-performance.md` | 17 Responsive strategy · 18 Accessibility · performance budgets |
| `09-architecture-and-api.md` | 21 Frontend architecture · 22 API compatibility · 23 Backend dependency gaps |
| `10-delivery.md` | 20 Prototype plan · 24 Visual acceptance · 25 Usability acceptance · 26 Phases · 27 Legacy retirement · 28 Release and rollback · 29 Risks |

## 1. What the new QBank experience will be

A **reading-first study instrument** with a quiet, editorial interface. Three ideas organise everything:

1. **The question is the page.** In a session the screen belongs to the clinical text. Chrome is reduced to a
   thin session bar (position, timer, flag, favourite, navigator, overflow) and a thin action bar (previous,
   primary action, next). Everything else (navigator, notes, media, labs-style tables, report) opens in a
   panel or sheet that never covers the question on desktop and covers at most half of it on phone.
2. **One instrument, two rule sets.** Tutor and Exam are the same workspace with the same controls in the same
   places. Only the rules differ (reveal after each answer vs. after submission; timing; locking). A learner
   who knows one already knows the other. Shared (invited) study and share links (`/t/…`) use the same
   workspace with permission-aware controls.
3. **Everything else is a library.** Outside a session the product is a calm, dense, well-typeset library:
   home (continue, due, goal), libraries and books, study builder, imports and quality, insights, sharing.
   Lists and tables, not card mosaics; precise numbers from the server, never decoration.

## 2. How it differs from the rejected interface

| Rejected today (evidence in `01-…` §1) | New experience |
| --- | --- |
| A study screen is a vertical stack of generic cards: progress text, provenance line, marks bar, highlight bar, question card, submit button, prev/next row, finish card (`study/TutorScreen.tsx:74-120`) | A composed workspace with fixed regions: session bar, reading column, answer set, action bar, side panel. Nothing in the reading column except the question |
| Flag, favourite, report are text links in a bar; highlight has its own bar | Icon toggles with labels in the session bar (`aria-pressed`), report in overflow; highlight appears only where text is selected |
| One font size for UI and medical text (16 px), four type tokens, six bundled font families | A two-family system (one Latin, one Arabic) with a separate reading scale (18–20 px default, 5 user steps to 200 %) |
| English question right-aligned inside the Arabic shell, radio and letter on the Arabic side (older screenshot `docs/screenshots/tutor.png`, 2026-11-06; rows still inherit page direction in `ChoiceList.tsx`) | Content direction follows the question's language; chrome follows the UI language; answer-row anatomy mirrors correctly |
| Flag/favourite wait for the server before changing state (`MarksBar.tsx`, `busy`) | Optimistic toggle in < 50 ms with a visible pending dot, honest failure and retry |
| Verdict shown three times (row tint, inline text, red banner) | One verdict model: the row carries the state (icon + word + tint), a single summary line above the explanation |
| AI explanation card has the same weight as the book explanation | Source explanation is the explanation; AI is a separate, labelled, collapsed section with provenance |
| Pictures fixed at zoom 1 in study; a second viewer only on the import side | One media viewer everywhere (zoom, pan, pinch, double-tap, gallery, invert, contrast) |
| No keyboard shortcuts in the product (only in the untracked Design Lab) | Full keyboard map with a `?` overlay; every key has a visible control |
| Four skins that also change layout shape (`tokens/skins/layouts.css`) | Appearances change palette and material only; layout and behaviour are identical, so quality is designed once |
| 812 KB single JS chunk, no code splitting | Route-level splitting, study route budget (see `08-…` §3) |

## 3. What will be rebuilt and what is preserved

**Rebuilt (frontend only):** tokens and primitives (`src/web/design-system/`), all shared components, the app
shell and navigation (`src/web/app/`), every screen composition in `src/web/capabilities/*/*.tsx`, the
study workspace (`study/`, `exam-ui/`, `take/` presentation), the media viewer, i18n copy for new screens.

**Preserved unchanged:** the server, every `/api` route and `src/contracts/*` schema, database and migrations,
learner history and frozen question versions, session engine and timing rules (server-owned), import engine
(Docling, OCR, mapping, readiness), AI provider kit and `permittedAi` gate, sharing authorisation and the
governed-share policy, push delivery, retention jobs. Also preserved in the web layer: `platform/api`
(`apiRequest`, `useQuery`), `platform/forms`, the i18n mechanism, the state hooks (`use-tutor.ts`,
`use-exam.ts`, `take/use-attempt.ts`) and pure helpers (`rich-text.ts`, `highlight-dom.ts`, `choices.ts`,
`clock-text.ts`, `import-progress.ts`) after review, because they encode approved behaviour, not looks.

**Framework:** React 19 + react-router + Vite + plain CSS custom properties stay. No new framework: the
current stack has no material deficit for this design; the deficits are design, composition and missing
primitives. Two small additions need approval (OD-6).

## 4. How every approved capability survives

`01-diagnosis-and-traceability.md` §3 maps every requirement family (FR-, UI-, JY-, DEC-, D1–D11, STU, NAV,
FLT, SHR, GOL, RND, CLS, RET, PRF, SH-) to its new screen or interaction, with status: **working**,
**incomplete**, **defect**, **frontend change**, **backend gap** or **owner decision**. No requirement is
dropped. The legacy code is removed only after parity is demonstrated row by row (`10-delivery.md` §5).

## 5. How the interactive prototype will be produced

After this plan is approved: a high-fidelity prototype built **with the production stack and the new
production design system** (tokens and components are written once, to production quality, and are kept),
plus prototype-only screen compositions fed by an in-memory fixture backend that implements the real
`src/contracts` types. It is served from this container on a Remote preview URL (private, sign-in required),
isolated from production and from real data. It shows realistic synthetic long medical content (vignettes,
lab tables, ECG and radiograph placeholders drawn for the purpose, long explanations, Arabic and English).
The prototype screens are deleted when the real screens replace them. Details: `10-delivery.md` §1.

## 6. How visual quality will be verified

Three independent layers, none of which substitutes for the others (`10-delivery.md` §2–§3):
1. **Owner acceptance** of the running prototype and later of each migrated surface, on the owner's own
   devices (desktop, iPhone Safari, iPad portrait and landscape). Recorded explicitly; silence is not approval.
2. **Visual regression**: Playwright `toHaveScreenshot` baselines taken only from owner-accepted states, on a
   viewport × appearance × theme × language matrix, plus long-content stress fixtures. Baseline changes need
   review.
3. **Interaction and accessibility suites**: visible-outcome tests for flag, favourite, eliminate, highlight,
   navigate (after reload too), axe WCAG 2.2 AA, keyboard paths, focus-not-obscured checks, and a written
   real-device checklist (iPhone Safari is mandatory).

Browser automation proves behaviour and stability; it never proves that something looks good.

## 7. Owner decisions required (consolidated)

Recommendations are given; each is reversible until implementation starts. Details live in the cited file.

| Id | Decision | Recommendation | Where |
| --- | --- | --- | --- |
| OD-1 | Appearance options: keep all four as palette/material variants on one layout, or consolidate | Keep **Clinic**, **Calm**, **Warm** as appearances; turn **Native Mobile** into the phone behaviour of every appearance (it is a layout, not a look). Needs your approval because it removes an approved option name | `04-…` §5 |
| OD-2 | Type families | Latin **Inter**, Arabic **IBM Plex Sans Arabic**, decided by a side-by-side specimen of real medical text in the prototype (alternates: Source Sans 3; Noto Sans Arabic). Drop the other four bundled families | `04-…` §1 |
| OD-3 | One "Flag" or two | Today an exam "flag" (session only, `study_item.flagged`) and a tutor "flag" (saved, `question_mark.flagged`) look the same but differ. Recommend: **Mark** (session, exam convention) and **Flag** (saved to the library), two distinct icons and words | `06-…` §5 |
| OD-4 | Elimination gestures | Explicit eliminate control on every row (always) + right-click on desktop. **No** long-press and **no** swipe on touch (both collide with text selection and scrolling) | `06-…` §4 |
| OD-5 | Highlight colours | One colour now (existing data model); multiple colours later only if you want them (additive column) | `06-…` §6 |
| OD-6 | Two small dependencies | (a) one icon family: **Lucide** (ISC licence), tree-shaken; (b) optional **React Aria** hooks only if native `<dialog>`/popover prove insufficient for menus, combobox and multiselect in the prototype. Otherwise zero new dependencies | `09-…` §2 |
| OD-7 | Primary navigation | Five destinations: **Home · Study · Library · Insights · Imports** (+ account menu). Sharing lives inside Library and "Shared with me" | `03-…` §1 |
| OD-8 | Exam visual chrome | Same calm chrome as Tutor with exam-convention control positions (not the dark CBT bars of Design Lab Clinic Pro) | `06-…` §1 |
| OD-9 | Prototype approach | Production stack, production-grade design system, fixture backend, Remote preview; prototype screens deleted after replacement | `10-…` §1 |
| OD-10 | Execution option | Economical (study-first, staged) or comprehensive (all surfaces before cutover) | `10-…` §4 |
| OD-11 | Pending product decisions that block specific screens (not the prototype) | RND-01/02/03, SHR-04, D4 voided-and-correct scoring, notes for invited learners | `09-…` §4 |

## 8. Exact next phase

**Phase P1: high-fidelity interactive prototype**, only after you approve this plan and OD-1…OD-10.
Order inside P1: type and colour specimen (OD-2, OD-1 decided on real text) → component foundation → study
workspace (Tutor, Exam, navigator, pre-finish, media, highlight, notes) → library and study builder → import
center and quality center → results, home, settings. One preview URL, iterated with you. Production
implementation (P2+) starts only after your explicit acceptance of the running prototype (directive §41).

**Process notes.** This document and its siblings are uncommitted on branch `recovery/docling-study-tools`,
which is already merged into `develop` and `main`. Per DEC-44 a new batch branch (`xr/plan`) should be cut from
`develop` to commit it; I have not committed or pushed anything. `docs/execution/STATE.md` marks the "MCQ
interface" round (WP12–WP14, components C19–C22) as PENDING-MCQ-EVAL; this directive opens that round and
this plan supersedes WP12–WP14's presentation scope (their behavioural requirements STU/NAV remain binding).
