# 04 · Visual foundations: typography, colour, space, appearances, motion

All values are **starting specifications** to be calibrated on real content in the P1 specimen and then frozen
as tokens. Raw values live only in token files (`src/web/design-system/tokens/`), never in components
(Genesis `G design`).

## 1. Typography

### 1.1 Families (OD-2)

| Role | Recommendation | Alternate for the specimen | Why |
| --- | --- | --- | --- |
| Latin UI and reading | **Inter** (variable, OFL) | Source Sans 3 (OFL) | Excellent at 13–16 px UI sizes, true tabular figures (`tnum`), slashed zero option, wide weight range in one variable file; Source Sans 3 is warmer for long reading and is the A/B challenger |
| Arabic UI and reading | **IBM Plex Sans Arabic** (OFL) | Noto Sans Arabic (OFL) | Clear naskh-derived forms at text sizes, matching weights; Noto is the fallback if Plex feels too narrow in long vignettes |
| Monospace (lab codes, IDs only) | system `ui-monospace` | — | No download |

Removed: Readex Pro, Rubik, IBM Plex Sans (Latin), Noto Sans Arabic as defaults (four of six bundled families).
Numerals: Western digits in both languages for timers, scores, counts and navigator (current behaviour; Plex
Arabic's Arabic-Indic digits are proportional). Inter `tnum` on all numeric UI.

Loading: self-hosted WOFF2, subset Latin + Latin-ext and Arabic; `font-display: swap` for UI, metric-matched
fallbacks (`size-adjust`, `ascent-override`) to avoid layout shift; preload only the reading weight of the
current locale. Fallback stacks: `Inter, system-ui, -apple-system, "Segoe UI", sans-serif` and
`"IBM Plex Sans Arabic", "Geeza Pro", "Noto Naskh Arabic", Tahoma, sans-serif`.

### 1.2 UI scale (fixed; does not follow reading size)

| Token | Size / line height | Weight | Use |
| --- | --- | --- | --- |
| `type-caption` | 13 / 18 | 400 | Metadata, timestamps, table footnotes (minimum size anywhere) |
| `type-label` | 14 / 20 | 500 | Buttons, inputs, tabs, chips, table headers |
| `type-body-ui` | 15 / 22 | 400 | Lists, descriptions, settings |
| `type-title-s` | 17 / 24 | 600 | Section and panel titles |
| `type-title` | 22 / 28 | 600 | Page titles |
| `type-display` | 30 / 36 | 600 | Home greeting, landing hero (only) |
| `type-numeric-l` | 28 / 32 | 500, `tnum` | Scores, key metrics |

Latin display sizes use −0.01 em tracking; Arabic is never letter-spaced and never uppercase-styled. Arabic
uses +0.1 line-height relative to Latin at the same token (diacritics, ascenders).

### 1.3 Reading scale (question, options, case, explanation)

Seven user steps, saved per account (XR-01, BE-2), default step 3 desktop and tablet, step 2 phone:

| Step | 1 | 2 | 3 | 4 | 5 | 6 | 7 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Reading size (px) | 16 | 17 | 18 | 20 | 23 | 28 | 36 (200 %) |

- Line height 1.6 (Latin), 1.75 (Arabic). Paragraph spacing 0.75 em. Measure: max 68 ch Latin, 60 ch Arabic
  (column width is set in `ch`, so it scales with the step and the measure stays constant).
- Option text = reading size. Explanation body = reading size; explanation headings `type-title-s` scaled with the
  step. Tables = reading size − 2 px (min 14 px), `tnum`, right-aligned numbers.
- Emphasis: source bold → 600; italics preserved; never synthesise emphasis. Super/subscripts with
  `font-variant-position` where the font supports it, else `<sup>/<sub>` at 0.75 em with tightened line-height so
  lines do not jump (units: mmol/L, 10⁹/L, HbA1c).
- Mixed direction: every content block sets `dir` from content language; inline Latin terms in Arabic text are
  wrapped by `<bdi>` at render time when they contain numbers or punctuation (values, doses, "HbA1c 7.2 %").

## 2. Colour and semantic tokens

### 2.1 Semantic roles (same names in every appearance and theme)

| Group | Tokens |
| --- | --- |
| Surfaces | `canvas`, `surface`, `surface-raised` (panels, sheets), `surface-overlay` (popovers, dialogs), `surface-sunken` (tables, code, inputs), `scrim` |
| Text | `text-primary`, `text-secondary`, `text-muted` (≥ 4.5:1 still), `text-disabled` (exempt, but ≥ 3:1 goal), `text-on-accent`, `text-link` |
| Lines | `border-subtle` (dividers), `border-default` (inputs), `border-strong` (selected, focus companion) |
| Interaction | `accent`, `accent-hover`, `accent-pressed`, `accent-soft` (selected backgrounds), `focus-ring`, `state-hover` (neutral overlay), `state-pressed` |
| Study states | `answer-selected`, `answer-eliminated-text`, `correct`, `correct-soft`, `incorrect`, `incorrect-soft`, `flag`, `favourite`, `unanswered`, `current`, `locked`, `voided` |
| Feedback | `success`, `warning`, `danger`, `info` (+ `-soft` backgrounds) |
| Highlights | `highlight-1` (default yellow); reserved `highlight-2..4` if OD-5 adds colours; `highlight-system` (never used for learner marks) |
| Data | `chart-1..6` (validated categorical), `chart-grid`, `chart-axis` |

### 2.2 Rules

- Contrast targets: text ≥ 4.5:1 (body), ≥ 7:1 for reading text in dark themes (Apple guidance), non-text ≥ 3:1
  (WCAG 1.4.11) for borders of inputs, selection outlines, navigator cell outlines and focus rings.
- Verified automatically in P1 by a token contrast script run on every appearance × theme pair (added to
  tests, not a new dependency: computed from token values).
- **Correct/incorrect are never colour alone:** correct = check icon + "Correct answer" word; incorrect = cross
  icon + "Your answer"; flag = flag glyph; favourite = star glyph; eliminated = strike line + "eliminated" in
  the accessible name.
- Flag uses orange, not red, so it never reads as "incorrect". Favourite uses the appearance's secondary hue
  (violet in Clinic) so it never reads as flag.
- Dark themes are designed: near-black blue-grey canvases (not #000), raised surfaces lighter (not shadowed),
  accent shifted lighter and less saturated, highlight becomes a deep ochre background with primary text.
- `prefers-contrast: more` switches to a high-contrast token set (borders strong, muted text = secondary).

### 2.3 Starting values, Clinic appearance (others in §5)

| Token | Light | Dark |
| --- | --- | --- |
| canvas / surface | `#F6F7F9` / `#FFFFFF` | `#0F141A` / `#161C24` |
| text-primary / secondary / muted | `#111820` / `#3D4754` / `#5C6672` | `#E7ECF2` / `#B4BEC9` / `#8E99A6` |
| border-subtle / default | `#E3E7EC` / `#C9D0D8` | `#242D38` / `#36414E` |
| accent / accent-soft | `#0B6670` / `#E1F1F2` | `#5CC3CB` / `#12343A` |
| correct / incorrect | `#14774A` / `#B3261E` | `#57C98E` / `#F2867E` |
| flag / favourite | `#C2510C` / `#6247C9` | `#F59E5B` / `#A996F2` |
| highlight-1 | `#FCE68A` | `#5A4A12` |

## 3. Space, layout and rhythm

- **Spacing scale (px):** 2, 4, 8, 12, 16, 20, 24, 32, 40, 48, 64, 80. Components use only these via tokens
  `space-1…space-12`. Vertical rhythm in reading content is in `em` of the reading size.
- **Breakpoints (px):** `xs` < 360 (small phone, supported, not optimised), `sm` 360–599 (phone), `md` 600–839
  (large phone landscape, tablet portrait), `lg` 840–1023 (tablet landscape, small laptop), `xl` 1024–1439
  (laptop), `2xl` ≥ 1440 (desktop, wide).
- **Grid:** 4-column (sm), 8-column (md, lg), 12-column (xl+); gutters 16 / 24 / 24 / 32; page margins 16 / 24 /
  32 / 40.
- **Containers:** reading column `min(68ch, 100%)`; forms 560 px; standard page 1120 px; wide page (tables,
  quality center) 1440 px; side navigation 240 px (rail 72 px); study side panel 360 px (380 at 2xl); library
  index panel 280 px.
- **Component heights:** compact 32, default 40, study and touch 48. Touch targets ≥ 44 × 44 everywhere a finger
  is expected; navigator cells 44 × 44 (phone) / 40 × 40 (desktop with 8 px gaps, meets 2.5.8 spacing).
- **Radii:** 4 (chips inside controls, table cells), 6 (buttons, inputs, answer rows), 10 (panels, popovers,
  sheets' top corners), 999 (badges, toggles). No other radii.
- **Elevation:** level 0 flat (default for content), level 1 = border only, level 2 = popover/menu (one soft
  shadow), level 3 = dialog/sheet (shadow + scrim). Dark themes use lighter surfaces instead of shadows.
- **Dividers:** 1 px `border-subtle` between list rows; no borders around reading content; sections separated by
  space (32/48) before lines.
- **Density:** `comfortable` (default) and `compact` for lists, tables, navigator on desktop only (XR-11). The
  reading column never changes with density.
- **Scroll ownership:** one scroll container per region: page (library pages), reading column (workspace), side
  panel (navigator, notes). Sticky regions: app top bar, session bar, action bar, table headers. Every sticky
  region adds `scroll-padding` so focused elements are never hidden (WCAG 2.4.11).
- **Safe areas:** `env(safe-area-inset-*)` on bottom tab bar, action bar, sheets and full-screen media.

## 4. Iconography

One family, one weight: **Lucide** outline at 1.75 px stroke, 20 px in UI, 22 px in the study bars (OD-6).
Icons that point (next, previous, chevrons) mirror in RTL; icons that represent objects (flag, star, clock)
never mirror. Every icon-only button has an accessible name and a tooltip (desktop) showing name + shortcut.

## 5. Appearance strategy (OD-1)

**Principle:** an appearance is a token set (palette, surface material, accent, chart hues). Layout, components,
type families, behaviour and spacing are identical in every appearance; light/dark is an independent switch;
responsive behaviour belongs to the breakpoint, not to the appearance. This fixes RC-C and keeps DEC-32's
"one engine, several skins" intact.

| Appearance | Character | Light canvas / accent | Dark canvas / accent | Intended use |
| --- | --- | --- | --- | --- |
| **Clinic** (default, was "Clinic Pro") | Cool, precise, clinical teal-ink | `#F6F7F9` / `#0B6670` | `#0F141A` / `#5CC3CB` | Exam realism, daytime study |
| **Calm** (was "Calm Minimal") | Achromatic paper, ink-blue accent, minimal tint | `#FAFAFA` / `#2B4C7E` | `#121212`-family warm grey / `#8FB0E3` | Distraction-free reading |
| **Warm** (was "Study Warm") | Warm paper, umber accent, softer contrast in light, sepia-tinted dark | `#FBF8F2` / `#8A4B2A` | `#17130F` / `#E0A57E` | Long evening sessions |
| **Native Mobile** | — | — | — | **Recommended to retire as an appearance**: its iOS-like behaviours (large titles, inset lists, bottom tabs, sheets) become the phone layout of every appearance (`08` §1). Requires your approval (directive §12) |

Migration: account `skin` values `clinic | calm | warm` keep their meaning; `native` maps to `clinic` on the phone
layout after approval (data unchanged; contract enum kept for compatibility until a later cleanup).

## 6. Motion

| Token | Duration / easing | Use |
| --- | --- | --- |
| `motion-instant` | 0 ms | Selection, eliminate, flag, favourite (state change is immediate; only the icon fill animates ≤ 120 ms) |
| `motion-quick` | 120 ms, ease-out | Hover, press, tooltip, chip |
| `motion-panel` | 200 ms, cubic-bezier(0.2, 0, 0, 1) | Side panel, sheet, popover, dialog enter; exit 150 ms |
| `motion-page` | 0 ms in sessions; 150 ms fade elsewhere | Route change |

Rules: animate opacity and transform only; never animate reading text, answer reflow or the timer; a question
change is a hard cut with scroll reset to top (exam convention, avoids motion sickness over hundreds of items);
`prefers-reduced-motion` removes transforms and keeps ≤ 100 ms opacity; progress indicators never animate to a
value the server has not reported.
