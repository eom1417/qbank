# 07 · Screen specifications (learning surfaces)

Format per screen: **Purpose · Roles · Primary / secondary actions · Layout · Components · States · Responsive ·
Accessibility · Data and API (existing unless marked BE-n) · Acceptance.** Common states (skeleton after 150 ms,
error with retry, offline, session expired → sign-in dialog, permission denied → S-25) apply to every screen
and are listed only when special. Content surfaces (import, quality, AI, sharing, settings) are in
`07b-screens-content.md`.

## 1. Public entry and authentication (S-01, S-02, S-03)

- **Purpose:** explain what QBank does and does not do; sign in fast. **Roles:** visitor.
- **Actions:** primary "Create account" (or "Sign in with Google" when Google-only, DEC-42); secondary "Sign in",
  "Help", "Privacy". Local mode: pairing code screen (DEC-31).
- **Layout:** landing = one editorial column (headline `type-display`, three honest capability statements with a
  real screenshot of the study workspace, privacy line), no stock illustration. Auth = 400 px centred form,
  product mark above, language switch top end.
- **States:** validation inline; rate-limited ("Too many attempts, try again in 1 minute" from server);
  reset-mail sent; Google error; server unreachable (existing UnreachableScreen restyled).
- **Onboarding (S-03):** after first sign-in: name the first library → "Upload a book" / "Try the sample" (existing
  sample import) → reading comfort (appearance, text size preview) → Home. Skippable; never blocks.
- **API:** `/api/auth/*`, `/api/meta`, `/api/local/*`, `/api/banks/:id/imports/sample`.
- **Accept:** a new user reaches the first question in ≤ 5 screens (XJ-01); all forms pass axe and keyboard-only.

## 2. Home (S-04)

- **Purpose:** the next useful action. **Roles:** owner, invitee.
- **Primary:** "Continue" (latest active session: mode, position "12 of 40", time left if exam). If none:
  "Start studying" → S-10. **Secondary:** due today, goal, flagged, imports needing attention, invitations.
- **Layout (desktop):** two columns 8/4. Left: Continue strip (one row per active session, max 3, "All sessions");
  "Due for review" (count + "Review 25 due" button, DEC-12); "Recent results" (last 3 sessions, score and accuracy).
  Right: Weekly goal (progress ring with "84 of 150 unique questions · 3 study days left", DEC-52, GOL-01/02);
  "Needs attention" (imports finished with held questions, failed jobs); "Shared with you" (new invitations, rounds).
- **States:** first use (no banks) → onboarding call-to-action only; no sessions → hide Continue; goal not set →
  "Set a weekly goal" row; insufficient data → section hidden (never zero-filled charts).
- **Responsive:** phone = single column ordered Continue, Due, Goal, Attention, Shared, Recent.
- **API:** `GET /api/study/sessions`, `/api/study/due`, `/api/goals/weekly`, `/api/imports/recent`,
  `/api/analytics/sessions`, `/api/study/invites`. Goal "unique questions" and "per remaining day" need BE-9 (DF-25/26);
  until then show the server's current count with its real label ("questions answered").
- **Accept:** every number traceable to one endpoint field; Continue resumes at the exact saved position.

## 3. Library (S-05, S-06, S-07, S-08)

**S-05 Library index.** Purpose: find and manage banks and books. Roles: owner; invitee sees "Shared with me".
- Primary "New bank"; secondary "Import", sort (name, last studied, size), show archived.
- Layout: index panel (libraries tree, Shared with me, Flagged, Favourites, Notes, Unclassified) + table of banks:
  name · books · questions (ready / held) · last studied · due · row menu (Study, Import, Rename, Archive, Share).
  Grid view only on request (no visual benefit for banks).
- States: empty library (one sentence + "Upload a book" + "Try the sample"); archived shown with badge; invitee
  read-only rows (no menu items except Study).
- API: `GET /api/banks`, `/api/study/books`, archive/restore routes.

**S-06 Bank / book detail.** Header: bank name (rename inline), counts, primary "Study this bank", overflow
(Export, Share, Archive, Delete…). Tabs: **Books** (sources with edition year — editable, original retention
line "Original available until 28 Dec" or "Original deleted", import status, question count, actions Reread /
Recheck / Delete original) · **Questions** (S-07 scoped) · **Classification** (S-09 scoped) · **Sharing** (S-20
scoped) · **Activity** (imports, edits). Danger zone at the bottom of overflow with deletion impact (DEC-20).
- API: `GET /api/banks/:id`, `/sources`, `PATCH /api/sources/:id`, `DELETE /api/sources/:id/original`,
  `/deletion-impact`.

**S-07 Question browser and search.** Purpose: find a question (XJ-12, FR-17, JY-18). FilterBar: text, bank, book,
edition year, system, category, tag, status (ready, held, excluded), my marks (flagged, favourite, has note),
history (wrong, unanswered, due). Results table: stem excerpt (2 lines) · book · printed no. · classification ·
status · my marks · last result. Bulk bar on selection: Add to classification, Flag, Study selected (BE-14 if a
session from explicit ids is not supported — check `POST /api/study/sessions` scope). Virtualised list; count from
server. API: `GET /api/search`.

**S-08 Question detail (read).** The study ReadingColumn in review mode (no session) with explanation, my marks,
my notes, history of my attempts, versions link (owner), "Study this question" and "Edit" (owner → S-18).
API: `GET /api/questions/:id`, `/history`, `/notes`, `/api/study/questions/:id/mastery`.

- **Acceptance (library):** find a known question by a 3-word phrase in ≤ 3 actions; destructive actions only in
  overflow/danger zone with server impact text; invitee never sees edit, export, share or originals (SHR-02).

## 4. Study builder (S-10)

- **Purpose:** start the right session quickly with honest pool size (D8, DEC-46, DEC-10). **Roles:** owner, invitee.
- **Layout (desktop):** two panes. Left (scroll): 1 Mode (SegmentedControl Tutor | Exam) · 2 Source (library →
  banks → books; edition year chips; "All books" default) · 3 Focus (systems, categories, subtopics as
  MultiSelects with counts; tags) · 4 Questions (new, incorrect, due, flagged, favourites, unanswered, Smart Mix
  with 50/30/20 sliders + reset) · 5 Count and timing (count stepper; Exam: no limit / total minutes /
  per-question seconds with DEC-07 forward-only notice). Steps 3–5 start collapsed as one-line summaries
  ("All systems") — progressive disclosure. Right (sticky summary rail 320 px): "Available: 214 questions"
  (live, `POST /api/study/facets` + `/preview`), composition sentence, rules for the mode, primary "Start Tutor
  session (40)".
- **Stale picks (FLT-03):** when a narrower upstream choice invalidates a pick, the pick is removed and a
  Callout lists it ("Removed: Endocrinology 2024 — not in the selected books"). No silent widening (DEC-46).
- **Edition year vs exam year:** two labelled dimensions ("Book edition", "Exam year" when data exists); never one
  merged "Year" (D8). Exam year waits for data (BE-7).
- **States:** pool 0 → disable start, show which filter emptied it with "Remove this filter"; requested > pool →
  "Only 23 available — start with 23?"; out-of-order facet responses ignored (FLT-03).
- **Responsive:** phone = one column, summary as a sticky bottom bar with count + Start.
- **Accept:** preview, pool and created session count always equal (FLT-04); Incident C passes (FLT-05).

## 5. Classification manager (S-09)

- **Purpose:** dynamic taxonomy (DEC-54 M51, CLS-01..03). New libraries start empty; nothing built-in.
- **Layout:** three-level tree (Subject/System → Main category → Subtopic) on the start side, detail on the end
  side: name, aliases, levels, parents (multiple), question count, "Show questions". Unclassified count as its
  own row at the top.
- **Actions:** create, rename (inline), add alias, add parent, merge (Dialog listing both, the survivor, aliases
  kept, counts after), delete (Dialog: "Questions stay; 37 lose this classification"), assign/remove from S-07
  bulk bar, AI-assisted classification (only if the capability is on; results land as suggestions with
  provenance, manual tags untouched).
- **States:** empty ("Create your first system or category"), cycle prevented ("A category can't be its own
  parent"), cross-owner link refused.
- **API:** `/api/tags*` (merge, questions), `/api/banks/:id/taxonomy`. **Accept:** no action deletes a question;
  manual assignments are never overwritten silently.

## 6. Results and history (S-14, S-11)

- **S-14 Results:** header with Score (correct ÷ all) and Accuracy (correct ÷ answered), both with the formula in a
  tooltip (DEC-08); counts Correct · Incorrect · Unanswered · Withdrawn; total and average time. Sections: by
  system/category bars (only categories with ≥ 3 questions, others grouped), question table (position, printed
  no., result icon+word, my answer, correct answer, time, flag) — rows open S-12 in Review mode. Actions: "Review
  incorrect", "Review flagged", "New session from incorrect" (`retry-wrong`), "Back to Home".
- **Frozen history:** results read frozen snapshots; edits to questions never change a finished session view.
- **S-11 Study hub:** tabs Active (resume, abandon with confirm) · History (table with date, mode, scope, count,
  score, accuracy; filters: mode, bank, date) · Rounds · Invitations. History list uses `/api/analytics/sessions`
  today (finished only through analytics; BE-6b for search/filter server-side).
- **D4:** withdrawn items show in results as "Withdrawn · not scored" once BE-5 exists; design included now.

## 7. Insights (S-19)

- **Purpose:** meaningful performance, not decoration (FR-16). **Scope selector** always visible: All time ·
  Last 30 days · Last 7 days, and bank filter; every tile states its scope.
- **Content:** StatTiles (questions answered, unique questions, accuracy, time studied); accuracy trend line
  (weekly points, n shown on hover/table); systems/categories table sorted by weakest with accuracy, n,
  mastery level distribution (DEC-11); due forecast (next 7 days, DEC-12); Smart-Mix suggestion
  (`/api/analytics/suggestion`) as text with "Start".
- **Insufficient data:** "Answer at least 20 questions in this scope to see a trend" instead of an empty chart.
- **API:** `/api/analytics/summary|trend|sessions|suggestion`, `/api/study/topics`, `/due`. **Accept:** each chart has a
  table toggle; no chart without units and n; invitee sees only own data.
