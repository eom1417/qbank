# 09 · Frontend architecture, API compatibility and backend gaps

## 1. Frontend architecture

### 1.1 Kept

React 19, react-router 8 (`createBrowserRouter`), Vite 8, TypeScript strict, plain CSS custom properties,
zod-validated `apiRequest` + `useQuery` (`platform/api`), `useAction`/`useSubmit` (`platform/forms`), i18n
catalogues (`platform/i18n`), the service worker, session context (`identity/session.tsx`). No state library,
no CSS framework, no component framework: the redesign's problems are composition and design, which none of
those would solve, and each would add bundle weight and a second styling system.

### 1.2 New structure (one owner each, Genesis decision table)

| Owner | Path | Holds |
| --- | --- | --- |
| Tokens | `src/web/design-system/tokens/` (rewritten) | `primitives.css`, `semantic.css`, `type.css`, `appearances/{clinic,calm,warm}.css`, `themes.css` (light/dark/contrast) |
| Components | `src/web/design-system/components/` (rewritten) | `05` §2 catalogue, one file per component, CSS colocated per component (`Button.css`) instead of one 379-line sheet |
| Study components | `src/web/design-system/study/` | SessionBar, ActionBar, ReadingColumn/RichContent, AnswerSet/AnswerRow, MarkToggle, HighlightPopover, QuestionNavigator, FinishReview, ExplanationSection, MediaViewer, ReadingControls, ShortcutOverlay |
| Icons | `src/web/design-system/icons.ts` | The only import point for the icon family (OD-6a) |
| Shell | `src/web/app/` | AppShell (side nav / rail / bottom tabs), routes, guards |
| Study engine (web) | `src/web/capabilities/study/engine/` | One `useStudySession(source)` adapter over `use-tutor`, `use-exam`, `take/use-attempt` exposing one `WorkspaceModel` (item, rules, SessionMap, marks, actions); `useOptimisticMark`; `useKeyMap` |
| Reading preferences | `src/web/app/xr/prefs.ts` | Account-backed appearance, theme, text size (BE-2), density; applies `data-*` on `<html>` before paint |
| Screens | `src/web/capabilities/<capability>/` | Compositions only; no raw styles |

Dependencies point inward: screens → capabilities' hooks → `platform/api` → `src/contracts`. Design-system
never imports capabilities (existing rule, BLUEPRINT L62).

### 1.3 One study engine, three sources

`useStudySession` normalises the three existing server flows into a single model; the workspace renders only
that model. This removes the duplicated strike logic (`use-tutor.striker` vs `use-exam.eliminate`), the three
navigator data sources and the two prefetchers (inventory §8). Server rules stay authoritative: the model never
decides correctness, locking or timing, it only reflects server responses.

### 1.4 Coexistence and the removal boundary

- New tokens/components are written under the same owner paths. During migration the legacy components are
  moved, not copied, to `src/web/legacy/` (one commit, imports updated) so there are never two components with
  the same role in the same folder, and the copy-paste guard keeps passing.
- Screens are migrated route by route. A route renders either the legacy or the new screen, chosen by an
  **experience switch** read from `/api/meta` (additive field, BE-15) with a per-account opt-in for the owner's
  beta. Rollback = switch off; no data or contract differs between the two.
- Removal boundary: when every route is on the new experience and accepted, `src/web/legacy/` and the switch are
  deleted in one release (`10` §5).
- **Status 2026-12-22 (owner directive, full execution):** every route renders the new experience; the
  classic screens, design system, switch and `QBANK_NEW_EXPERIENCE` were removed in one release. Rollback is
  the previous image (Coolify), not a switch.

## 2. Dependencies (OD-6)

| Candidate | Need | Recommendation |
| --- | --- | --- |
| Icon family | One consistent set (RC-G) | **Approve `lucide-react`** (ISC). Alternative with zero dependencies: vendor ~60 Lucide SVGs as a generated file declared in `engineering.json.generated` |
| Headless primitives (`react-aria-components`, Apache-2.0) | Menus with typeahead, combobox, multiselect listbox, date/time | **Defer.** Build with native elements in the prototype; request approval only if accessibility tests fail or cost is disproportionate |
| Virtual list | Navigator > 200, question browser 5,000 rows | Own ~80-line windowing hook (fixed row height); no dependency |
| Charts | Trend, bars | Existing chart code (`AccuracyTrend`, `ChapterBars` pattern) rebuilt in SVG; no dependency |
| Fonts | Inter, IBM Plex Sans Arabic | `@fontsource-variable/inter` replaces several existing `@fontsource` packages (net reduction); Plex Arabic already installed |

## 3. API compatibility analysis

| Surface | Endpoints used | Compatible as is? | Notes |
| --- | --- | --- | --- |
| Auth, account, prefs | `/api/auth/*`, `PATCH /api/account`, `/api/meta` | Yes | Text size BE-2 (done); switch BE-15 retired |
| Home | sessions, due, goals, imports/recent, analytics/sessions, invites | Yes | Unique-question goal BE-9 |
| Library | banks, sources, search, questions, tags, taxonomy | Yes | Session from explicit question ids: verify `POST /api/study/sessions` scope (BE-14 if absent) |
| Study builder | `/api/study/preview`, `/facets`, `/sessions` | Partly | DF-22/23 fixes and exam-year dimension (BE-7) |
| Workspace Tutor/Exam | session, items, answer, choice, flag, mark, eliminated, highlights, report, map, finish, submit, pictures, ai-explanation | Yes | Notes per item for invitees BE-1; voided BE-5; unified flag BE-13 if OD-3 = one flag |
| `/t/` take | `/api/take/v1/*` | Yes | Elimination/highlight for anonymous attempts only if wanted (BE-10) |
| Results / history | summary, retry-wrong, analytics/sessions | Yes | Server-side history filters BE-6b |
| Import | imports, retry, cancel, media, recent | Yes | AI capability listing BE-8 (display only) |
| Quality | review queue, approve-safe, decisions, page-reading, reassemble, fix-suggestion, pages PNG, history, restore-version | Yes | — |
| Sharing | shares, invites, rounds, take | Yes | Rounds draw rules pending OD-11 |
| Settings | providers, push, backups, export, deletion, devices | Yes | Notification inbox BE-3 optional |

No existing contract needs a breaking change. Every gap below is additive.

## 4. Backend dependency gaps (separate approvals; none blocks the prototype)

| Id | Gap | Why the UI needs it | Size / risk | Status |
| --- | --- | --- | --- | --- |
| BE-1 | Notes inside sessions for invited learners (notes are owner-only via `owned()`). Owner decision 2026-12-21: an invitee's notes are private to that learner | SHR-01, STU-07 | S / low (learner-scoped notes table or ownership rule) | **Done 2026-12-22**: learner-scoped notes `…/sessions/:id/items/:position/notes` (owner never sees them); owner search no longer matches other accounts' notes |
| BE-2 | `account.reading_size` (and density) preference | XR-01, STU-09 | XS / low (additive column, contract field) | **Done 2026-12-22** (`account.reading_step`, migration 202612221010) |
| BE-3 | Notification inbox (today: imports/recent + localStorage "seen") | XR-09 | M / low | Optional; not built (Home notices read `imports/recent`) |
| BE-4 | More report kinds (table broken, text garbled, explanation missing) | SW-15 | XS / low (enum extension) | Optional; not built (the four existing kinds) |
| BE-5 | D4 voiding of corrupted items in unfinished sessions (DF-16, CNT-01) | Withdrawn states | M / medium | **Partly done 2026-12-22**: `voidWithdrawn` and `study_item.voided_at/voided_reason` (migration 202612225201), voided items unanswerable and unscored; nothing triggers it yet (WP04-T03), scoring of an already-answered withdrawn item and the workspace banner await the D4 detail |
| BE-6 | Navigator state extension: selected-not-submitted, voided (NAV-01) | SW-27 | S / low | Partly: items carry `voided`; navigator display of voided and selected-not-submitted is WP14-T01, open |
| BE-6b | Finished-session history with server filters | S-11 history | S / low | Optional; history filters run on `analytics/sessions` in the client |
| BE-7 | Exam year dimension and cascade fixes (DF-22, DF-23) | S-10 | M / low | **Done 2026-12-22** (`question.exam_year`, migration 202612225100; server facet cascade `contracts/study-facets.ts`) |
| BE-8 | AI capability listing endpoint | Settings › AI table | XS / low | Optional; not built |
| BE-9 | Weekly goal counts unique questions; remaining per day (DF-25, DF-26) | Home goal | S / low | **Done 2026-12-22** (DF-25: unique questions; remaining per study day) |
| BE-10 | Attempt-scoped elimination/highlight for `/t/` | Parity for receivers | M / medium | Not built (not requested) |
| BE-11 | Organisations, roles, cohorts, assignments | Institutional use | XL | Future product decision; not built |
| BE-12 | — (withdrawn: favourite works in exam already) | — | — | — |
| BE-13 | One flag concept (exam flag writes the saved flag) | OD-3 alternative | S / medium (semantic change) | Not built: OD-3 still open (two flags kept) |
| BE-14 | Study session from an explicit question list (if not supported) | Browser "Study selected" | S / low | **Done 2026-12-22** (`StudyScope.questionIds`) |
| BE-15 | `/api/meta` field for the experience switch + per-account opt-in | Reversible cutover | XS / low | **Retired 2026-12-22** at cutover: the switch, `QBANK_NEW_EXPERIENCE` and the account choice are gone; the new interface is the only one. Column `account.experience` stays unused (no destructive migration) |
| BE-16 | Highlight colour: `question_highlight` has no colour column, so stored highlights are all one colour. Additive `color` (yellow default; yellow, green, blue, pink) in table, contract and merge rule (same colours merge, a new colour wins on overlap) | OD-5 four colours | XS / low (additive column with default, no backfill) | **Done 2026-12-22** (migration 202612221000, additive; `PATCH …/highlights/:id` for colour and range; client-chosen ids make a retried create idempotent) |
| BE-17 | Question versions: owner edits of a ready question saved as a new version (frozen results keep their copy) | S-18 editor on catalogue questions | S / medium (version table or column, contract) | **Exists**: owner edits write a new `question_version`; finished results keep their copy; the editor shows history and restore |
| BE-18 | Per-reason resolution of held questions (resolved reasons, owner "checked against page"), and the six operations as distinct endpoints: recheck, reread page, reassemble, retry failed step, AI enhance (suggestion only), reclassify | S-18 operations | M / medium | **Done 2026-12-22**: `PATCH` with `resolveReasons`; the operations use the existing recheck, reread, retry and reclassify endpoints |
| BE-19 | Fidelity second reading returned as a word-level difference for "Apply" | S-18 fidelity | S / low | Not built: no fidelity second reading ships in this release |
| BE-20 | Missing-answer suggestion from the learner's provider, returned as a suggestion with provenance, never written to the key | S-18 missing answer | S / low (behind DEC-48/54 capability) | Not built: AI stays off by default; no paid calls in this release |
| BE-21 | Original-file retention dates per book (`original_deleted_at`, 7 days after import end) exposed to the client | Library books, editor original pane | XS / low | **Done**: `originalExpiresAt` on books and jobs (DEC-13), shown in Library books and the import job |
| BE-22 | Import job progress fields (stage, pages read, found, held, queue position) polled every 2 s | S-16 queue and job page | S / low | **Done 2026-12-22** (`GET /api/imports` with stage, pages and counts) |
| BE-23 | One-time invitation codes with expiry and single use; invitee terms; book-year scope | S-26 invite, S-21 sharing | S / medium | **Done 2026-12-22**: one-time codes existed (M49); `study_invite.years` (migration 202612225000) limits an invitation to book years |
| BE-24 | Share-link policy fields (attempts, total minutes, reveal: score / answers / nothing until released, ask name, schedule, pause) enforced server-side; take results limited by policy | S-27 take and result | M / medium | Map onto `/api/take/v1/*` |
| BE-25 | Rounds (weekly review, weekly exam, monthly assessment): draw rules, window, per-member consent; comparison only when both sides consent (DEC-53) | S-12 rounds | L / medium | **Done 2026-12-22** (DEC-67): weekly review is the union of opted-in members' flagged questions; weekly exam (migration 202612225200); monthly unchanged |
| BE-26 | Due-for-review forecast from the spaced-repetition schedule (prototype spreads incorrect answers) | Insights, Home | S / low | **Done 2026-12-22** (`GET /api/analytics/due`) |
| BE-27 | Push permission state, two reminder times, time zone and a test reminder | Settings › Goals | S / low | **Done**: two reminder times and time zone (`contracts/reminders.ts`), permission state in Settings, `POST /api/push/test` |

## 5. Engineering standards during the redesign

400-line files, 50-line functions, complexity ≤ 10, no copy-paste ≥ 8 lines, no bypass markers, design tokens
only (`G design`), strict TypeScript, ESLint, knip, contract tests, axe, the existing e2e suite. Known tool quirk
(memory): lizard can misparse TSX forms; ESLint's AST rule is the truth. Components are small by construction
(one file per component, CSS colocated). No guard, threshold or CI change is part of this plan.
