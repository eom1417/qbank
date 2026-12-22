# 06 · Study workspace (highest priority)

One workspace (`S-12`) serves Tutor, Exam, Review (finished session), invited study (DEC-51) and governed
share attempts (`/t/`, DEC-39). Rules come from the server (`/api/study/…`, `/api/take/v1/…`); the workspace
renders them. Interaction ids `SW-xx` become the `SC-xx` rows required by STU-01.

## 1. Regions and layout

| Region | Content | Desktop ≥ 1024 | Tablet 600–1023 | Phone < 600 |
| --- | --- | --- | --- | --- |
| **SessionBar** (top, sticky, 56 px; 52 phone) | Exit · mode label (Tutor/Exam/Review) · position "Question 12 of 40" · thin progress line · timer · Mark/Flag · Favourite · Navigator · overflow (notes, report, reading controls, shortcuts) | All visible | Navigator + overflow; Favourite moves to overflow below 720 px | Exit · position · timer · Flag · Navigator · overflow |
| **ReadingColumn** (scrolls) | Source line (book · printed number), shared case, stem, figures, answer set, then (after reveal) verdict line, explanation, AI section | Centered, measure-bound | Centered, full width minus margins | Full width, 16 px margins |
| **ActionBar** (bottom, sticky, 64 px + safe area) | Previous · primary action (Submit answer / Next / Review & finish) · Next | Inside the reading column width | Same | Full width; Previous/Next as 48 px icon buttons, primary in the middle |
| **SidePanel** (end side) | Navigator, Notes, or Reference (one at a time) | Docked 360 px, non-modal, content reflows | Overlay drawer 360 px with scrim | BottomSheet (medium/large) |

OD-8: Exam uses the same calm chrome. "Exam" is shown as a mode label and by the timer; no dark CBT bars. The
positions of Mark, Previous, Next, Navigator and End match exam convention (Mark top bar, Previous/Next bottom).

**Source number vs position:** the session position ("Question 12 of 40") lives only in the SessionBar; the
printed source number ("PREP 2022 · Q 58") appears as a caption above the case/stem in Tutor and Review, and
in Exam only after submission (DEC-46). They are never merged.

### 1.1 Mode rules shown by the same workspace

| Rule | Tutor | Exam (total time) | Exam (per question) | Review (finished) | Invited | `/t/` take |
| --- | --- | --- | --- | --- | --- | --- |
| Reveal | After Submit answer | After session submit | After session submit | Always | As owner's mode | As share policy |
| Change answer | Until submitted | Until session submit | Until leaving or time out (DEC-07) | No | As mode | As policy |
| Back navigation | Yes | Yes | No (forward-only notice) | Yes | As mode | As policy (`navigation`) |
| Flag (saved) / Mark (session) | Flag | Mark (+ Flag, OD-3) | Mark | Flag | Own Flag | Mark only |
| Favourite | Yes | Yes (item mark route has no mode restriction, `item-marks.ts:21`; add a test) | Yes | Yes | Own | No (no account) |
| Eliminate · Highlight | Yes · Yes | Yes · Yes | Yes · Yes | Read-only · Yes | Yes · Yes | No · No (C-9, BE-10) |
| Notes | Yes (BE-1 for invitee) | Yes | Yes | Yes | BE-1 | No |
| Explanation · AI | After submit · on request | After submit | After submit | Yes · on request | Source only unless allowed | Per policy |

## 2. Reading column (question presentation)

### 2.1 Content order

1. Caption: book short name · printed number · (Tutor/Review) system/category chips, max 2, `type-caption`.
2. Shared case (when present): heading "Case for questions 12–14" with the linked positions as links; full case
   text; figures. For linked questions after the first, the case is **collapsed to its first 3 lines** with
   "Show full case" (keeps the stem near the top); state remembered per session.
3. Stem: paragraphs preserved from stored line breaks; lists; inline values with `<bdi>`.
4. Figures (stem): see §11.
5. Lead-in (if detected as separate line): same size, 600 weight.
6. Answer set (§3).

### 2.2 Long and multi-paragraph content

- No truncation of stem, options or explanation, ever (D3, DF-09). Long case + stem simply scroll; the
  ActionBar stays reachable.
- A "Jump to answers" link appears at the top when the answer set starts below 1.5 viewports.

### 2.3 Tables (labs and options containing tables)

- Rendered as real tables with header row, numeric columns right-aligned (`tnum`), units in a muted column or
  suffix, reference ranges kept verbatim. Zebra off; 1 px row dividers.
- Width: fit the reading column when possible; if wider, the table sits in its own horizontal scroll container
  with a visible edge shadow and "Scroll table" label; the page never scrolls sideways (1.4.10 exception).
- Phone: same table, never re-flowed into cards (meaning depends on columns). Option: "Open table" opens it in
  the MediaViewer full-screen with pinch zoom.
- Uncertain tables stored as images render as figures (IMP-03), never flattened text.

### 2.4 Mixed direction

Chrome follows UI language. Each content block (case, stem, option, explanation) gets `dir` from the
question language (`q.lang`, or detected per block when mixed). Answer-row anatomy follows the **content**
direction: in an English question inside Arabic UI, the letter is on the left.

## 3. Answer set and answer row (SW-01…SW-06)

**Anatomy (in content direction):** `[selection indicator 20 px] [letter 600 weight] [content] [eliminate control 40 px]`.
Row min-height 48 px; padding 12/16; 6 px radius; 1 px `border-default`; rows separated by 8 px. Content
may contain paragraphs, tables, images (image thumbnails open the viewer; tapping the thumbnail never selects).

| State | Visual | Accessible state |
| --- | --- | --- |
| Default | Border default, surface | `radio`/`checkbox` unchecked |
| Hover | `state-hover` overlay | — |
| Focus | Focus ring around the row | Focus on the native input inside the row |
| Selected | 2 px `answer-selected` border, `accent-soft` fill, filled indicator, letter in accent | checked |
| Eliminated | Content `answer-eliminated-text`, 1.5 px strike through the text lines, letter struck, eliminate control "on" (restore icon), indicator hidden | input `disabled`; name "Option C, eliminated" |
| Locked (submitted/timed out) | No hover; indicator shows final choice | `aria-disabled` + "locked" in group description |
| Correct (revealed) | `correct` 2 px border, check icon + "Correct answer" tag at row end | text in name |
| Incorrect chosen | `incorrect` 2 px border, cross icon + "Your answer" tag | text in name |
| Chosen and correct | `correct` border + check + "Your answer · correct" | — |
| Voided (D4) | Whole set muted, banner "This question was withdrawn and does not count" | — |

**Interactions**
- SW-01 Select: click/tap anywhere on the row except the eliminate control and except while a text selection is
  in progress inside the row (a drag or long-press that produces a selection never selects the answer).
- SW-02 Change: selecting another row moves the selection (single) or toggles (multi) while changeable.
- SW-03 Clear: clicking the selected row again in single-select clears it **only in Exam** (to leave a question
  unanswered); in Tutor it stays (use another option). Shortcut `Backspace` clears in Exam.
- SW-04 Multi-select (DEC-05): checkbox indicators and a line above the set: "Choose 2" ; Submit enabled only
  when the required count is met.
- SW-05 Keyboard: `1–9` or `A–I` select option N (Latin letters in both UIs); arrows move focus between rows;
  Space selects focused row; `Enter` = primary action.
- SW-06 Submit (Tutor): primary button "Submit answer" disabled until a choice exists; after submit, the column
  reveals verdict and explanation and scrolls the verdict line into view (not to the top).

## 4. Elimination (SW-07…SW-10) · OD-4

- SW-07 **Explicit control** on every row: 40 × 40 icon button at the row end, icon "circle-slash", name
  "Eliminate option C" / "Restore option C", tooltip with shortcut. Always visible on touch; on desktop visible
  at 40 % ink at rest, full on row hover/focus (never hidden).
- SW-08 **Desktop secondary:** right-click on a row toggles elimination (exam convention) and suppresses the
  browser context menu **only over the answer row and only when no text is selected**; `Shift+1–9` toggles by
  keyboard; `X` toggles the focused row.
- SW-09 **Touch:** no long-press and no swipe (both conflict with native text selection, which highlighting
  needs, and with scrolling). The explicit control is the only touch path.
- SW-10 **Rules (server, `study-tools.ts:76-98`):** eliminating the selected option clears the selection (Exam:
  the saved choice is cleared server-side; Tutor: the local choice is cleared); an eliminated row cannot be
  selected until restored; after answer/submit or lock, elimination is read-only and the control disappears;
  state persists across reload and devices. Optimistic: the strike appears at once; on failure it reverts with
  inline "Not saved · Retry".

## 5. Flag, mark, favourite, report (SW-11…SW-15) · OD-3

- SW-11 **Flag (saved to library, `question_mark.flagged`)**: SessionBar icon toggle, outline flag → filled
  orange flag; label "Flag"/"Flagged" visible ≥ 1024 px, tooltip elsewhere; shortcut `F`. Appears in navigator,
  results, library filters, Home "Flagged".
- SW-12 **Mark for review (session only, `study_item.flagged` / take flag)**: in Exam and `/t/`, the SessionBar
  shows "Mark" (bookmark-check icon, `M`). Navigator filter and "next marked" use it. If OD-3 chooses one concept,
  Mark is removed and Flag drives the navigator (needs BE-13).
- SW-13 **Favourite (`question_mark.favorite`)**: star toggle, violet fill when on, shortcut `S`. Never gates or
  filters an invitee's session by the owner's marks (DEC-51 M49).
- SW-14 **Save behaviour (all three):** state flips in the same frame (optimistic); pending dot while the
  request is in flight; success clears the dot; failure turns the dot red, shows "Not saved · Retry" under the
  bar for 6 s and retries automatically up to 3 times with backoff; after that it reverts and keeps a retry
  item in the session's save-status menu. Rapid toggles are coalesced (last state wins, one request in flight).
- SW-15 **Report**: overflow → "Report a problem…" → Dialog: category radio (Ambiguous wording · Picture missing
  or wrong · Answer key seems wrong · Other) matching the contract kinds (BE-4 adds: Table broken, Text garbled,
  Explanation missing), optional details (500 chars), "The question stays in your session". Sent → toast
  "Report sent. Thank you." and a small "Reported" tag in the caption. Shortcut none (rare action).

## 6. Highlighting (SW-16…SW-21) · OD-5

- SW-16 **Make:** native text selection within case, stem, options or (after reveal) explanation. On selection
  end, a HighlightPopover appears above the selection (below on iOS to avoid the system callout): "Highlight"
  (`H`) and "Copy". On iOS the system selection menu remains; the popover never replaces it.
- SW-17 **Remove:** tap/click a highlight → popover "Remove highlight"; `Shift+H` removes highlights inside the
  current selection. "Clear highlights on this question" in overflow.
- SW-18 **Non-drag path (WCAG 2.5.7):** with keyboard focus in a paragraph, `H` highlights the sentence under the
  caret/focus; on touch, double-tap a sentence then "Highlight" in the popover.
- SW-19 **Rules:** stored ranges per question **version** and field (`question_highlight`); overlapping or
  adjacent ranges are merged on save; a different version shows none (no silent reattachment); max per question
  from server (`MAX_HIGHLIGHTS`), with a clear message when reached; private to the learner; never in hidden
  explanation (explanation not rendered before reveal, so nothing to select).
- SW-20 **Rendering:** CSS Custom Highlight API (`::highlight(qb-hl)`) with `<mark>` fallback < Safari 17.2;
  highlights never change layout; selecting text inside a row never selects the answer (SW-01).
- SW-21 **iPhone Safari:** mandatory device check: selection handles in options, popover position, scrolling
  while selecting, highlight then tap to remove, RTL paragraph.

## 7. Notes (SW-22…SW-24)

- SW-22 Overflow or `N` opens the Notes panel (desktop SidePanel, phone sheet) for the current question: one
  private note (existing `question_note`), autosaving 800 ms after typing stops, InlineStatus "Saved"/"Saving…"/
  "Not saved · Retry"; Esc closes; unsent changes block closing the session with a Dialog "Keep editing / Discard".
- SW-23 A note icon with dot in the SessionBar shows that this question has a note; navigator cells show a
  small note glyph in list view only (grid stays calm).
- SW-24 Notes discovery: Library › "Notes" lists notes with question context and search (`GET /api/review-notes`).
  Invitees need BE-1; until then the Notes control is hidden for invitees (not disabled with no reason).

## 8. Question navigator (SW-25…SW-30)

- SW-25 **Open:** SessionBar "Navigator" (`G`), desktop docked panel (can stay open while answering), tablet
  drawer, phone sheet (medium detent shows ~4 rows, large shows all).
- SW-26 **Header:** live counts as a SegmentedControl filter: All 40 · Unanswered 7 · Marked/Flagged 3 ·
  Answered 33; Tutor/Review add Correct · Incorrect (never during unfinished Exam). "Next flagged" button
  (`Shift+F`) and "Back to current".
- SW-27 **Grid view (default):** cells 40 px (desktop) / 44 px (phone) with 8 px gaps, 5 per row on phone, 8–10
  on desktop panel; number in `tnum`. Cell encodes up to three independent states without colour alone:
  current = 2 px accent ring + `aria-current`; answered = filled `surface-sunken` with solid bottom bar;
  unanswered = outline only; flagged/marked = small flag glyph top-end corner; correct/incorrect (when allowed) =
  check/cross glyph bottom-end and tinted border; voided = diagonal hatch + "withdrawn" in name; locked = lock
  glyph. Legend under the grid, always visible.
- SW-28 **List view (toggle):** rows "12 · Answered · Flagged · first 60 characters of the stem". The stem preview
  is shown in every mode (the stem is not secret); answers and correctness follow the mode rules in §1.1.
- SW-29 **Large sessions:** grid sections of 50 with sticky section headers ("1–50"); filters apply instantly;
  virtualised beyond 200 cells; keyboard: arrows move within the grid (row-major, mirrored in RTL), Enter jumps.
- SW-30 **Data:** one web view model `SessionMap` built from `GET …/map` (Tutor), `GET …/exam` items (Exam) or
  the take state (`/t/`) so all three render identically (NAV-01). Jumping respects locking (forward-only:
  locked cells disabled with reason tooltip).

## 9. Pre-finish review (SW-31…SW-34)

- SW-31 Primary action on the last question, and "Review & finish" in overflow or `E`, opens the FinishReview:
  desktop centered Dialog (720 px), phone large sheet. It is a review, not a confirmation loop.
- SW-32 Content: counts (Total · Answered · Unanswered · Flagged/Marked · Withdrawn) with time used and time
  left (Exam), a warning line only if something needs attention ("7 unanswered questions will be scored as
  incorrect" for Exam score; Tutor: "7 questions not attempted"), the grid (same component as §8), buttons
  "Review unanswered" and "Review flagged" (close review, filter navigator, jump to the first), and
  "Return to question 40".
- SW-33 Final action: Exam "Submit exam" (danger-styled primary only if unanswered > 0) → single confirm step
  inside the same dialog ("Submit now? You cannot change answers after this.") → submit. Tutor "Finish session"
  with no second confirm. Unsaved marks or notes block finishing with a retry list (NAV-03).
- SW-34 Closing the review preserves position, selection, panel state and timer (server time continues).

## 10. Verdict, explanation and review reading (SW-35…SW-38)

- SW-35 **VerdictLine** (one line, replaces banners): "Correct" (check, `correct`) or "Incorrect · correct answer
  B" (cross, `incorrect`), plus time on this question. The rows carry the detailed marks (§3); no duplicate banner.
- SW-36 **Explanation section:** heading "Explanation (from {book})"; full original text with paragraphs,
  tables and figures; per-option discussion kept as written; references and source metadata in a muted footer;
  long explanations get an in-section mini table of contents when they contain ≥ 3 headings.
- SW-37 **AI explanation section:** collapsed `<details>` "AI explanation · generated by {provider/model}",
  dashed 1 px border and "Generated" badge; only on request (FR-08); "unavailable" state names the reason
  (no provider, capability off, error with retry). Never replaces or merges with the source text (DEC-47).
- SW-38 No explanation in source: "This book has no explanation for this question." (no AI auto-fill).

## 11. Media figures and viewer (SW-39…SW-42)

- SW-39 Inline figure: full column width up to native resolution, max height 60 vh, caption below, "Figure 2 of 3"
  when several; tap/click or Enter opens the viewer. Loading: aspect-ratio box with skeleton; error: "Picture
  couldn't load · Retry" (no broken icon). Decorative PDF furniture never appears (import responsibility).
- SW-40 **MediaViewer** (one component for study, review, import; replaces `sources/MediaViewer.tsx`): full-screen
  dialog, dark canvas in every theme; pinch zoom, double-tap zoom (2×, again resets), wheel/trackpad zoom at
  pointer, drag to pan when zoomed, `+`/`−`/`0`, arrows for gallery, Esc closes and returns focus; toolbar: zoom
  out, zoom level, zoom in, fit, invert, contrast (3 steps), previous/next, close; caption panel collapsible.
- SW-41 Gestures never conflict: one-finger swipe changes figure only at fit zoom; when zoomed it pans.
- SW-42 Images load at stored resolution through the existing session picture routes; nothing is re-encoded.

## 12. Reading controls and keyboard (SW-43…SW-45)

- SW-43 ReadingControls popover (overflow → "Reading", or `Ctrl/Cmd +/−`): text size steps 1–7 (`04` §1.3),
  appearance, light/dark/system, density n/a. Changes apply live and save to the account (BE-2 for size).
- SW-44 **Key map** (disabled while typing in a field, while text is selected, or inside a dialog):
  `1–9`/`A–I` select · `Shift+1–9` or `X` eliminate · `Enter` primary · `←`/`→` previous/next (mirrored in RTL
  so the key matches screen direction) · `F` flag · `M` mark · `S` favourite · `H` highlight · `N` notes ·
  `G` navigator · `Shift+F` next flagged · `E` review & finish · `?` shortcut overlay · `Esc` close panel.
  Design Lab approved keys (1–5, ←/→, F, Enter) are preserved.
- SW-45 ShortcutOverlay lists keys in two columns with their visible equivalents; first-session hint "Press ? for
  shortcuts" shown once.

## 13. Session-level states

| State | Behaviour |
| --- | --- |
| Loading first item | Skeleton of bar + column; prefetch next 2 items (existing `use-study-ahead`) |
| Saving / saved (Exam) | InlineStatus in SessionBar after each choice ("Saved") |
| Offline | Bar shows "Offline · answers will be sent when you reconnect" only if the hook can queue; otherwise "Offline · reconnect to continue" and actions disable with reason. No silent loss |
| Timer | `tnum`, remaining time; at 5 min and 1 min a polite announcement; at 0 the server submits (DEC-06), the workspace shows "Time is up · submitting" then results |
| Session expired (auth) | Dialog "Sign in to continue", returns to the same position |
| Access revoked / not found | S-25 page "This study access has ended", history link |
| Item withdrawn (D4) | §3 voided state; counts exclude it |
