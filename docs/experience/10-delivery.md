# 10 · Prototype, acceptance, phases, retirement, release, risks

## 1. Interactive prototype plan (P1, after plan approval; OD-9)

**What it is:** the real new design system (tokens, components, study components) written to production quality,
plus prototype-only screen compositions under `src/web/prototype/`, fed by an in-memory **fixture transport**
that implements the `src/contracts` request/response types used by those screens. Built with the existing Vite
config in a `prototype` mode; no new dependency, no server, no database, no AI calls.

**Where:** a transient systemd unit in this container (e.g. `qbank-xr-proto-5190`, Vite on `0.0.0.0:5190`),
reached through the private Remote preview `https://test--5190.dev.remote.e-m.sa` (sign-in required), recorded in
`/workspace/setup.sh` while it exists. Never deployed to Coolify, never connected to production data.

**Content:** original synthetic medical content written for the prototype (no book text): 40 questions including
5 long vignettes (≥ 250 words), 2 shared cases with 3 linked questions each, 6 lab tables (one 9 columns wide),
options with tables and images, 3 multi-figure questions, ECG strips drawn as original SVGs, radiograph and
clinical photo slots using openly licensed images (CC0/public domain with an attribution file) or clearly labelled
synthetic placeholders, 4 explanations ≥ 800 words with references, 8 Arabic and 4 mixed Arabic/English
questions, 1 withdrawn item, a 200-item exam for navigator stress. Fake accounts only.

**Demonstrated flows (directive §40):** Home → Library → Study builder → Tutor session → Exam session (total and
per-question timing) → flag, mark, favourite → select, change, clear, eliminate, restore → highlight and remove →
notes → navigator filters, next flagged → pre-finish review → results → review incorrect → upload (simulated byte
progress) → import progress with real-shaped stage data (including indeterminate and partial) → quality center →
editor with page image comparison → settings (appearance, reading size, language) → phone navigation and sheets.
Every state in `06` §13 is reachable from a **state switcher** (prototype-only panel: offline, save failure, time
almost up, revoked, empty library, import failed).

**Iteration checkpoints with the owner (each needs explicit approval to continue):**

| Step | Deliverable | Owner checkpoint |
| --- | --- | --- |
| P1a | Type & colour specimen: the same long vignette, lab table and options in Inter vs Source Sans 3, Plex Arabic vs Noto Arabic, three appearances × light/dark, reading steps 1–7 | Decide OD-1, OD-2 |
| P1b | Component gallery (all variants × states × appearances × themes × directions) | Accept component look |
| P1c | Study workspace complete on desktop, iPad, iPhone | Accept on own devices (iPhone Safari mandatory) |
| P1d | Library, study builder, results, home, insights | Accept |
| P1e | Import center, quality center, AI settings, sharing, settings | Accept |
| P1f | Full walkthrough of all flows; acceptance record per `§2.1` | **Explicit prototype acceptance (directive §41)** |

Prototype screens are deleted as their production replacements land (P3–P5); tokens and components are kept.

## 2. Visual acceptance plan

### 2.1 Owner acceptance record

For each surface: date, devices (model, OS, browser), appearances and themes viewed, languages, decision
(accepted / changes requested), the list of requested changes. Stored in `docs/experience/acceptance.md` when the
first checkpoint happens. Silence is not acceptance. Assistant-generated screenshots never replace the running
preview.

### 2.2 Screenshot regression suite (Playwright `toHaveScreenshot`, already installed)

- **Tier 1 (study workspace, navigator, pre-finish, media viewer, answer states):** viewports 390, 820, 1180, 1440 ×
  appearances 3 × light/dark × ar/en, on the synthetic fixtures (long vignette, wide table, multi-figure, mixed
  direction, 200-item navigator).
- **Tier 2 (other screens):** 390 and 1440 × Clinic light/dark × ar/en; plus Calm and Warm light at 1440.
- **States:** each Tier 1 component in default, selected, eliminated, correct, incorrect, locked, voided, pending,
  failed; screens in loading, empty, error, partial, denied.
- Baselines are created **only from owner-accepted states**; a baseline update requires a reviewed diff in the PR;
  fonts are loaded and animations disabled before capture to avoid flakes (`DF-29` closes).

### 2.3 Interaction and accessibility suites

Visible-outcome tests (not API assertions) for: flag/mark/favourite toggles visible in bar, navigator and results,
and persisted after reload and after navigating away; elimination blocks selection and clears a selected option,
persists; highlight appears, survives reload, removed by tap; next flagged jumps to the right item; locked
navigation in per-question exams; finish review counts match the server; media zoom/pan keyboard; shortcuts off
while typing. Axe WCAG 2.2 A/AA on every screen state (existing `accessibility.spec.ts` extended), focus-not-
obscured assertions, 320 px reflow check, touch target size check. Permission-aware tests: invitee and receiver
never see owner controls.

### 2.4 Real-device protocol (mandatory before acceptance)

iPhone (Safari, and installed PWA for push) and iPad (portrait and landscape): select, eliminate, highlight in stem
and options with selection handles, remove highlight, scroll while selecting, navigator sheet, notes with keyboard,
media pinch/double-tap/pan, orientation change mid-question, RTL question, Arabic UI with English question. Record
device model, iOS version and pass/fail per step (STU-10, GOL-04).

## 3. Usability acceptance plan

Participants: the owner (mandatory) and, if possible, 3–5 representative users (physicians/students) on their own
devices; think-aloud, no help unless stuck for 60 s. Metrics: completion, time, interaction errors (wrong taps,
undo), extra steps over the optimal path, confusion moments, SUS-style 5-question rating.

| Id | Task | Success criterion |
| --- | --- | --- |
| U-01 | Start a 20-question Tutor session on one book's cardiology questions | ≤ 60 s, ≤ 1 error |
| U-02 | Find a question by a phrase you remember | ≤ 3 actions |
| U-03 / U-04 | Flag then unflag; favourite then unfavourite | Immediate, no wrong control |
| U-05 | Eliminate an option, restore it | Without instruction |
| U-06 | Highlight a lab value, remove the highlight (desktop and iPhone) | ≤ 2 attempts on iPhone |
| U-07 / U-08 | Open an ECG, zoom and pan, return | Without instruction |
| U-09 | Review unanswered questions before finishing | Uses review sheet filter |
| U-10 | Go to the next flagged question | ≤ 2 actions |
| U-11 / U-12 | Finish a session; review incorrect answers | No accidental submission |
| U-13 | Find a book in the library | ≤ 2 actions |
| U-14 / U-15 | Upload a book; explain what the import is doing now | Correct explanation in own words |
| U-16 / U-17 | Find held questions; correct one using the page image | Completes; understands "held" |
| U-18 | Change text size and appearance; it persists on another device | Yes |
| U-19 | Do a 10-question exam on a real phone | No layout or tap problems reported |

A surface passes when ≥ 80 % of tasks meet the criterion **and** the owner accepts. Failures produce design
changes, not test changes.

## 4. Implementation phases and options

| Phase | Kind | Content | Depends on | Size (uncertainty) |
| --- | --- | --- | --- | --- |
| P0 | Design | This plan; owner decisions OD-1…OD-11 | — | done pending approval |
| P1 | Design + prototype | §1 (P1a–P1f) | P0 approval | L (driven by feedback rounds; high) |
| P2 | Component foundation | Tokens, components, icons, shell, preferences, experience switch (BE-15), reading size (BE-2), screenshot infrastructure, legacy move to `src/web/legacy/` | P1 acceptance | M (medium) |
| P3 | Feature: study | Workspace for Tutor, Exam, invitee, `/t/`; one engine adapter; media viewer; results; plus BE-1/5/6 if approved | P2 | L (medium) |
| P4 | Feature: library | Home, library, browser, classification, builder (with BE-7), insights, history | P2 (parallel with P3) | L (medium) |
| P5 | Feature: content | Import center, quality center, AI, sharing, goals (BE-9), settings, operator, help | P2 (parallel with P3/P4) | L (medium) |
| P6 | Testing + acceptance | Full visual suite, device protocol, usability round, owner acceptance per surface | P3–P5 | M |
| P7 | Release | Cutover (switch default on), watch period, legacy removal release | P6 + owner approval | S |

**Genuinely parallel:** P3, P4 and P5 after P2 (they share only accepted components); backend gaps BE-1/2/5/6/7/9/15
alongside. **Not parallel:** P1 steps (each needs your decision), P2 before any screen work.

- **Option A, economical:** P1 covers exactly the §40 flow list; P3 first and released to you alone behind the
  switch for daily use while P4/P5 proceed; one public cutover when all three are accepted. Lowest cost before
  you can study in the new workspace; risk: a period where you see new study inside a new shell with some legacy
  screens (only for you).
- **Option B, comprehensive:** P1 covers all 25 screens before any production work; P3–P5 in parallel; one
  cutover. Higher upfront cost; lowest risk of late design changes.

Both keep every mandatory gate. Recommendation: **Option A** (the study surface carries most of the value and the
risk; real daily use gives better feedback than a prototype alone).

## 5. Legacy retirement plan

**Inventory to remove after cutover** (moved to `src/web/legacy/` in P2, deleted in P7): legacy components in
`design-system/components/` (20 files + `components.css`, `skin-picker.css`, `spinner.css`, `study-text.css`),
`tokens/skins/{clinic,calm,native,warm,layouts}.css`, unused `@fontsource` families (Readex Pro, Rubik, IBM Plex
Sans, Noto Sans Arabic) in `fonts.ts`, every screen composition `capabilities/*/…Screen.tsx` and card compositions
replaced in P3–P5, `study/MarksBar.tsx`, `exam-ui/HighlightBar.tsx`, `study/TutorFinish.tsx`,
`study/ExamCheckScreen.tsx`, `sources/MediaViewer.tsx`, `PictureGrid`, `ZoomableImage`, Unicode navigator glyphs,
duplicated strike logic and per-flow prefetchers (after the engine adapter), `docs/screenshots/*` (replaced by
accepted baselines), e2e selectors bound to old structure, the experience switch.

**Kept (shared domain logic, never deleted with old visuals):** `platform/*`, contracts, state hooks (wrapped by the
adapter), `rich-text.ts`, `highlight-dom.ts`, `choices.ts`, `clock-text.ts`, `import-progress.ts` (fixed for DF-28),
i18n keys still in use (unused keys removed by knip-style check).

**Removal conditions (all required):** replacement exists · parity demonstrated per traceability row (`01` §3) ·
visual acceptance complete · data compatibility verified (same endpoints, no migration needed) · rollback available
(previous `main` image) · owner approves the cutover. One design system remains.

## 6. Release and rollback plan

1. P2–P6 merge to `develop` per batch (DEC-44); `main` only on your word after asking «هل ندمج develop في main؟».
2. Releases before cutover ship the new code **off** by default; you opt in for your account (BE-15).
3. Cutover release: switch default on; legacy still present for one release; rollback = switch off (no deploy).
4. Removal release: legacy deleted; rollback = redeploy the previous `main` image (Coolify rollback images).
5. Data: the redesign adds only additive columns (BE-2, optional BE-1/4/5/15); old code runs on the new schema;
   no table is dropped; no learner data, notes, marks, highlights, sessions or questions are touched.
6. Before any release with a migration: backup verification per `docs/execution/ACCEPTANCE.md` §12 (status fresh,
   archive integrity, isolated restore, row counts, media blobs exist). **Limitation:** I did not find the
   specific "backup file-check limitation" recorded in the repository; the closest record is ACCEPTANCE §12.4
   ("a file merely existing is not evidence of recoverability"). Please point me to the record; until a restore
   drill passes (WP18-T06), recoverability is **not** claimed.

## 7. Risks and blockers

| Risk | Impact | Mitigation |
| --- | --- | --- |
| iOS Safari selection vs highlight popover vs answer tap | Core tool unusable on iPhone | Prototype on real iPhone in P1c before any production work; fallback non-drag path |
| Design churn after implementation | Rework | No production screen before its prototype acceptance; baselines only from accepted states |
| Two systems linger | Incoherence, double maintenance | Legacy moved to one folder in P2; removal release scheduled in P7 with conditions |
| Fixture backend drifts from real contracts | Prototype promises impossible behaviour | Fixtures typed by `src/contracts`; a contract test runs fixtures through the zod schemas |
| Backend gaps not approved (BE-1, BE-5, BE-9) | Some designed states unavailable | Designs degrade honestly (hidden control with reason, current label); listed in OD-11 |
| Performance regressions from richer UI | Slow phone experience | Budgets in `08` §3 enforced by tests from P2 |
| Arabic typography quality | Long Arabic vignettes tiring | P1a specimen with real Arabic medical text; alternate family ready |
| Scope creep (institutional) | Delay | Institutional items are design reservations only (`03` §4) |
| Genesis limits on large components | Split pressure | One component per file, CSS colocated, adapter pattern for engine |
| Production originals expiring (STATE §4, B1) | Unrelated to UI but time-sensitive | Not in this plan; still pending your decision B1 |
