# 05 · Component system

One component library in `src/web/design-system/components/`, rebuilt. Each component is a single owner;
screens compose them and never restyle them. Study-specific components (answer row, navigator, session bar,
media viewer, highlight popover) are specified in full in `06-study-workspace.md` and live in
`design-system/study/` so the Tutor, Exam, invitee and `/t/` workspaces share them.

Implementation basis: native HTML elements first (`<button>`, `<input>`, `<select>`, `<dialog>`, `popover`
attribute, `<details>`), own focus management, no headless library unless OD-6(b) is approved after the
prototype shows a need (menus with typeahead, combobox, multiselect listbox).

## 1. Common state rules (apply to every interactive component)

| State | Visual rule | Behaviour rule |
| --- | --- | --- |
| Default | Token colours; no shadow unless elevation ≥ 2 | — |
| Hover (pointer only, `@media (hover: hover)`) | `state-hover` overlay (4 % ink light / 6 % white dark) | Never the only signal of interactivity |
| Focus-visible | 2 px `focus-ring` outside the element + 2 px gap, radius follows element; never removed | Keyboard focus only (`:focus-visible`); never obscured by sticky bars |
| Pressed | `state-pressed` overlay (8 %); no scale transform in study | Triggers on pointer up / Enter / Space per native semantics |
| Selected / on | `accent-soft` fill + `border-strong` or filled icon; `aria-pressed`/`aria-selected`/`aria-checked` | State announced by role, not by colour |
| Disabled | 40 % content opacity is **not** used; text uses `text-disabled`, border `border-subtle`, cursor default | `disabled` attribute when it cannot be focused usefully; otherwise `aria-disabled` + explanation tooltip |
| Loading | Inline 16 px progress ring replacing the leading icon; label stays; width locked | `aria-busy`; repeated activation ignored |
| Error | `danger` border + message below with icon; message linked by `aria-describedby` | Focus moves to the first error on submit |
| Pending save (marks) | Small 6 px dot on the icon's corner in `text-muted` | Optimistic state already shown |
| Failed save | Dot turns `danger`; tooltip and inline "Not saved · Retry" | State rolls back after 3 failed retries with a toast |

RTL: all components use logical properties; directional icons mirror; numbers stay LTR inside `<bdi>`.
Touch: every control has a ≥ 44 × 44 hit area (padding or pseudo-element), even when visually 32 px.

## 2. Catalogue

| Component | Purpose | Anatomy | Variants · sizes | Keyboard · touch · a11y specifics |
| --- | --- | --- | --- | --- |
| **Button** | Trigger an action | [icon] label [trailing icon] | primary (one per view), secondary (outlined), quiet (text), danger, danger-quiet · 32/40/48 | Enter/Space; loading keeps width; danger requires confirm pattern when irreversible |
| **IconButton** | Compact frequent action | icon + accessible name + tooltip | quiet, toggle (`aria-pressed`), filled-on · 32/40/48 | Tooltip on hover/focus after 400 ms showing name + shortcut; long-press shows name on touch |
| **Toggle (Switch)** | Binary setting applied immediately | track + thumb + label | — · 40 | Space toggles; label clickable; never inside forms that need Save |
| **TextField / TextArea** | Free text | label, field, help text, error, counter | default, with prefix/suffix icon · 40/48 | Label always visible (no placeholder-only); autosize textarea for notes |
| **SearchField** | Query a collection | search icon, field, clear button, optional scope chip | global (top bar), inline (lists) | `/` focuses global search on desktop; Esc clears then blurs; results announced as count |
| **Select** | Choose one of ≤ 12 known options | native `<select>` styled | default · 40/48 | Native picker on touch (best on iOS) |
| **Combobox** | Choose from many / searchable (banks, sources, tags) | field + listbox popover | single, creatable | Arrow keys, typeahead, Enter; `aria-activedescendant`; candidate for OD-6(b) |
| **MultiSelect** | Choose many (systems, categories) | trigger summary ("3 systems") + popover list with checkboxes + search + "Clear" | — | Space toggles; selected count announced; chips show the picks outside |
| **Checkbox / Radio** | Form choices | 20 px box/circle + label | — · hit area 44 | Native input; group with `fieldset/legend` |
| **SegmentedControl** | Mutually exclusive views (Tutor/Exam, list/grid, filter of navigator) | 2–5 segments | — · 32/40 | Radio-group semantics; arrows move selection |
| **Tabs** | Peer sections of one object | tab list + panels | line (default) | Arrows move, Enter not needed (automatic activation), Home/End |
| **SideNav / Rail / BottomTabs** | Primary navigation | icon + label, active indicator bar | per breakpoint (`03` §1.3) | `nav` landmark; `aria-current="page"` |
| **TopBar** | Page context | title, breadcrumb (≤ 3), search, primary action, account menu | app, session (see `06`) | Sticky; reserves scroll-padding |
| **Breadcrumbs** | Location in Library/Imports | links separated by mirrored chevron | — | `nav aria-label`; last item `aria-current` |
| **Tooltip** | Name/shortcut for icon controls | short text | — | Never holds essential info; dismiss with Esc; not on touch except via long-press |
| **Menu** | Overflow and row actions | trigger + list of items, separators, danger section last | — | Arrow keys, typeahead, Esc returns focus; submenus avoided |
| **Popover** | Lightweight anchored panel (filter, highlight colour, quick settings) | surface-overlay, arrow optional | — | Focus moves in; Esc closes; light dismiss |
| **Dialog** | Interruptive decision (destructive confirm, unsaved changes) | title, body, actions (secondary start, primary end) | default, danger (typed confirmation) | Native `<dialog>` modal, focus trap, initial focus on least destructive action |
| **Drawer (side panel)** | Non-blocking secondary content on desktop (navigator, notes, filters) | header with title + close, scroll body, optional footer | end side (start in RTL automatically) · 360/380 | Not modal on ≥ 1024 (content stays usable); Esc closes; focus returns |
| **BottomSheet** | Secondary content on phone | grabber, title, body; detents medium (50 %) and large (92 %) | — | Drag handle **and** close button (2.5.7); swipe-down only on the grabber/header so body scroll is never hijacked |
| **Table** | Comparable records | header (sticky), rows, numeric right-aligned, row actions | default, compact, selectable (checkbox column) | Sortable headers are buttons with `aria-sort`; on phone becomes a list with key fields (not horizontal scroll) except medical tables (`06` §2.3) |
| **List / ListRow** | Collections | leading icon/thumb, title, meta line, trailing value/action | one-line, two-line, selectable | Whole row is one link; secondary actions in a row menu |
| **Pagination / LoadMore** | Long collections | "Showing 1–50 of 812" + previous/next | — | Counts from server only; virtual scroll for > 500 rows (question browser) |
| **FilterBar** | Narrow a collection | search + filter chips + "More filters" popover + active-filter summary + Clear | — | Each chip shows its value; stale filters flagged (`07` §4) |
| **Chip** | A selected value or quick filter | label, optional remove × | filter, input (removable), status | Remove button has name "Remove {value}" |
| **Badge** | Status/count | text (+ optional dot) | neutral, accent, success, warning, danger · 20/24 | Never colour alone: text always present |
| **ProgressBar** | Determinate progress | track, fill, label "12 of 40 pages" | thin (2 px, session), default (6 px) | `role=progressbar` with value/max; never > reported value |
| **ProgressIndeterminate** | Unknown total | moving stripe (reduced-motion: static dashed) + label "Reading pages…" | — | `aria-valuetext` describes stage |
| **StageTimeline** | Multi-step server process (import) | ordered steps with status icon, counter, duration | vertical (detail), compact horizontal (row) | Current step announced politely |
| **Skeleton** | Layout-shaped placeholder | blocks matching final layout | text, row, card, chart | Shown after 150 ms only; `aria-hidden`, container `aria-busy` |
| **EmptyState** | Nothing here yet | title, one sentence, one primary action, optional secondary link | first-use, no-results (shows active filters), cleared | No illustration in working screens; small icon only |
| **ErrorState** | Failure with recovery | title, cause in plain words, action (retry / go back / sign in) | inline (component), page (S-25) | Error id copyable for support; never stack traces |
| **InlineStatus** | Save/sync state | icon + short text ("Saved", "Saving…", "Offline · will retry") | — | `aria-live=polite` |
| **Toast** | Transient confirmation with undo | text + optional Undo, auto-dismiss 6 s (paused on hover/focus) | neutral, danger | `role=status`; never for errors that need action (use inline) |
| **ConfirmControl** | Destructive confirmation | Dialog with consequence list (from server impact endpoints) + typed name for irreversible | — | Primary danger button disabled until confirmed |
| **Callout** | Persistent contextual notice (retention, AI disclosure) | icon, text, optional action | info, warning | Not dismissible when legally required |
| **StatTile** | One honest metric | label, value (`type-numeric-l`), comparison or scope line | — | Scope always shown ("Last 30 days", "All time") |
| **Chart** (line, bar, stacked bar) | Trends and breakdowns | axes with units, gridlines, direct labels, table toggle | — | Data table alternative mandatory; colours from `chart-*`; `dataviz` skill rules in P1 |
| **Avatar / AccountMenu** | Identity | initials circle + menu | — | — |
| **FileDropzone** | Upload entry | dashed region (only dashed element in the product), icon, text, "Choose files" button, supported formats line | idle, drag-over, invalid, uploading | Button is the accessible path; drag is an enhancement (2.5.7) |
| **CommandMenu** (library/review only) | Keyboard jump and actions | field + grouped results | — | Cmd/Ctrl+K; not available inside an exam session |

## 3. Study components (specified in `06`)

SessionBar · ActionBar · ReadingColumn (RichContent renderer: paragraphs, lists, tables, figures, sup/sub, bdi) ·
AnswerSet / AnswerRow · MarkToggle (flag, favourite, session mark) · HighlightPopover · NotesPanel ·
QuestionNavigator (grid + list + filters + legend) · FinishReview · VerdictLine · ExplanationSection ·
AiExplanationSection · MediaFigure + MediaViewer · ReadingControls · ShortcutOverlay · ReportDialog · Timer.

## 4. Component quality gate

Every component ships with: a gallery page in the prototype (all variants × states × appearance × theme ×
direction), unit tests for behaviour (keyboard, state), a screenshot baseline after owner acceptance, and axe
coverage. A component is not used by a screen until its gallery entry is accepted.
