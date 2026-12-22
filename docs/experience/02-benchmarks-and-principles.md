# 02 · Benchmarks, vision and design principles

## 1. Benchmark findings (public sources only, checked 2026-12-21)

Only what public pages state is recorded. "Not verified" means no authoritative public source was reached;
such points become prototype hypotheses, not facts. No proprietary visuals are copied.

| Reference | Problem it solves well | Why it works | QBank takes | QBank does not copy |
| --- | --- | --- | --- | --- |
| **USMLE / NBME exam interface** (usmle.org Common Questions; NBME news 2026-01-28 "new examinee interface") | Practice must feel like test day | One stable tool set: text resize to 200 %, reverse contrast, notes, calculator; NBME adds improved highlighting, searchable lab values, image invert/contrast/zoom, dark theme | Exam controls in conventional places; text resize to 200 %; media invert + contrast; dark theme designed, not inverted | The dense, dated chrome. Strike-out, mark-for-review and block review screen are **not verified** in official text (only third-party guides) |
| **UWorld** (medical.uworld.com/usmle/features; UW–Madison accessibility KB) | Same session either teaches or simulates | Tutor shows explanations per item, Timed after the test; personal notebook; red flag; lab values | Reveal timing is a session property chosen at creation (already DEC-backed); notebook-like notes discovery | Highlight/strike details not verified officially; marketing claims |
| **AMBOSS** (support article via search excerpt; AMBOSS blog) | Scaffolded learning that is honest about help used | Hints are per question, tracked, and later filterable; an explicit X to cross out a choice | A visible eliminate control per row (not gesture-only); any future "help used" state must be recorded, never hidden | System highlights that look like learner highlights; gesture-only elimination |
| **Linear** (linear.app docs; "Invisible details") | Speed for highly repetitive work | Single-key commands, `?` shortcut search, right-click = same actions as menu, attention to sub-100 ms details (submenu safe areas) | Single-key study commands with visible equivalents; `?` overlay; command menu on library and review screens (not inside an exam item) | Project-management density on reading surfaces; palette as the only path |
| **Apple HIG** (buttons, typography, accessibility, dark mode, sheets) | Touch comfort and legibility | 44×44 pt hit regions; 17 pt default text on iOS; enlarge text ≥ 200 %; dark contrast ≥ 4.5:1, aim 7:1 for small text; sheets with medium/large detents and a grabber | 44 px minimum for study controls; 18 px+ reading text; medium-detent sheets for navigator, notes, media on phone | iOS-only patterns on desktop; gesture-only actions |
| **WCAG 2.2** (W3C Understanding docs) | Legal/ethical floor | 2.5.8 targets ≥ 24 px; 2.4.11 focus not hidden by sticky bars; 2.5.7 non-drag alternative; 1.4.10 reflow at 320 px except tables/images | Scroll padding under sticky bars; non-drag highlight path (keyboard + "highlight sentence"); tables scroll in their own container | — |
| **Readwise Reader** (docs.readwise.io) | Highlight without dragging | `H` highlights the focused paragraph; double-tap on mobile; tap highlight to edit | Paragraph/sentence highlight by key as the accessible path; tap a highlight to remove | Auto-highlighting |
| **CSS Custom Highlight API** (caniuse) | Highlights without DOM mutation | Chrome/Edge 105+, Firefox 140+, Safari and iOS Safari 17.2+ (~95 %) | Keep (already used); `<mark>` fallback below iOS 17.2 | iOS selection-callout conflicts are **not verified**: real iPhone test is mandatory |
| **Notion** | — | Not verified (no page fetched) | Nothing claimed | — |

Font facts checked: Inter, Geist, Source Sans 3, IBM Plex Sans Arabic, Noto Sans Arabic are all SIL OFL.
IBM Plex Sans Arabic has **no `tnum` feature**; its Latin digits are already fixed-width (600 units) but
Arabic-Indic digits are proportional. Consequence: timers, scores and navigator numbers use Western digits in
both languages (current product behaviour) or a fixed-width digit box.

## 2. Experience vision

**"A quiet instrument for serious study."** QBank should feel like a well-made clinical reference book that
happens to be interactive: typographically confident, numerically exact, and silent until asked. The learner
should be able to study for three hours and notice the interface only when they need it.

Measurable translation of the vision:
- In a session, ≥ 80 % of the viewport height (desktop) and ≥ 70 % (phone) is question content.
- Every high-frequency action (select, eliminate, flag, favourite, next) responds visually in < 100 ms and is
  reachable by one key and one tap.
- No screen shows a number the server did not provide.
- No screen has more than one primary action.

## 3. Design principles (each one is testable)

| # | Principle | Rule that enforces it |
| --- | --- | --- |
| P1 | **Content outranks chrome** | Reading column has no borders, no card, no background change; tools live in bars and panels around it |
| P2 | **One place for each thing** | Every control has one home per breakpoint (`06` §1 region map); never duplicated across bars |
| P3 | **State is shown, not described** | Selected, eliminated, flagged, correct, incorrect each have a shape + icon + word + colour; colour is never alone (UAT-083) |
| P4 | **Honest numbers** | Counts only from API; unknown totals → indeterminate; no estimates, percentages or time-left that the server does not provide (FR-01-010, PRF-03) |
| P5 | **Source before synthesis** | Original explanation is primary; AI content is collapsed, labelled, attributed (DEC-47) |
| P6 | **Same instrument, different rules** | Tutor and Exam share layout and control positions; mode is shown in the session bar |
| P7 | **Immediate, then confirmed** | Learner marks update optimistically, then reconcile; failure is visible and recoverable |
| P8 | **Typography carries hierarchy** | Hierarchy uses size, weight and space before colour, borders or shadows; max 2 font families, 4 weights |
| P9 | **Lists, not mosaics** | Collections default to dense lists/tables; cards only where an object is visual (media, empty state) |
| P10 | **Direction belongs to content** | UI `dir` from locale; question/option/explanation `dir` from content language; numbers isolate correctly |
| P11 | **Quiet motion** | ≤ 200 ms, opacity/transform only, none on reading text; reduced-motion removes movement |
| P12 | **Every state designed** | Each screen spec lists loading, empty, error, partial, offline, denied, expired, pending, stale (`07`) |

## 4. Anti-patterns banned by review checklist

Cards inside cards · decorative gradients or illustrations in working screens · shadows on flat content ·
more than one accent hue per screen · icon-only controls without accessible name and tooltip · uppercase
letter-spaced labels in Arabic · metadata below 13 px · centered body text · full-width buttons on desktop ·
banners for routine feedback (use inline status) · spinner when a skeleton is possible · modal for something a
panel can do · confirmation dialogs for reversible actions (use undo).
