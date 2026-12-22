# 08 · Responsive strategy, accessibility and performance

## 1. Responsive strategy

Mobile is designed as its own layout, not a compressed desktop. The former "Native Mobile" behaviours become
the phone layout of every appearance (OD-1).

### 1.1 Device matrix (design and test)

| Class | Reference viewport (CSS px) | Real device for acceptance |
| --- | --- | --- |
| Small phone | 360 × 640 (also 320 wide for reflow) | Android small or iPhone SE-class if available |
| Standard phone | 390 × 844 | **Owner's iPhone, Safari (mandatory)** |
| Large phone | 430 × 932 | iPhone Pro Max-class if available |
| Tablet portrait | 820 × 1180 | **iPad, Safari (mandatory)** |
| Tablet landscape | 1180 × 820 | iPad, Safari |
| Laptop | 1280 × 800 | Owner's computer |
| Desktop | 1440 × 900 | Owner's computer |
| Wide desktop | 1920 × 1080 | Any |

### 1.2 Transformations

| Element | Phone | Tablet portrait | Tablet landscape / laptop | Desktop / wide |
| --- | --- | --- | --- | --- |
| App navigation | Bottom tabs (5, labelled), large title on top-level screens that collapses on scroll | Side rail 72 px | Side nav 240 px, collapsible | Side nav 240 px |
| Study SessionBar | Exit · position · timer · Flag · Navigator · overflow | + Favourite | All controls | All, labels shown |
| Study ActionBar | Full-width, Previous/Next icon buttons 48 px, primary centred | Within column | Within column | Within column |
| Navigator / Notes | Bottom sheet medium/large | Drawer over content | Docked panel 360 px | Docked 380 px |
| Reading width | Full minus 16 px margins | Measure-bound | Measure-bound | Measure-bound; extra space is canvas, not stretched text |
| Tables (records) | Converted to lists with key fields | Table | Table | Table |
| Tables (medical content) | Real table, own horizontal scroll, "Open table" full-screen | Same | Same | Same |
| Study builder summary | Sticky bottom bar (count + Start) | Same | Side rail | Side rail |
| Quality editor | Tabs Original / Extracted | Tabs | Split ≥ 1280 | Split |
| Dialogs | Become full-height sheets | Centred | Centred | Centred |

### 1.3 Mobile specifics

- Safe areas on bottom tabs, ActionBar, sheets and the media viewer; `viewport-fit=cover`; use `100dvh`/`svh`, not `100vh`.
- Virtual keyboard: notes and forms scroll the focused field into view above the keyboard; the ActionBar hides
  while the keyboard is open (`visualViewport` resize) so it never covers the field.
- Orientation change keeps position, selection, open panel and scroll anchor (first visible paragraph).
- Scroll: one scroll owner per region; sheets use `overscroll-behavior: contain`; pull-to-refresh disabled in
  sessions (prevents accidental reloads mid-exam).
- Touch targets ≥ 44 × 44 for every study control; 8 px between adjacent targets.
- Native text selection is never disabled in reading content (`user-select` untouched); `touch-action:
  manipulation` on buttons only (removes double-tap delay without affecting text).
- iPhone push requires an installed PWA; the install hint lives in Settings › Devices (DF-31, GOL-04).

## 2. Accessibility (target WCAG 2.2 AA)

| Area | Specification | Verification |
| --- | --- | --- |
| Text contrast | ≥ 4.5:1 body; ≥ 7:1 reading text in dark themes | Token contrast script (all appearances × themes); axe |
| Non-text contrast | Inputs, answer-row borders, focus ring, navigator cell outlines ≥ 3:1 | Token script |
| Focus | 2 px ring + 2 px offset, never removed; `scroll-padding` for sticky bars (2.4.11) | Playwright focus walk with "not obscured" assertion |
| Tab order | SessionBar → reading column → answer set (one tab stop, arrows inside) → ActionBar → panel | Keyboard e2e |
| Names | Every icon button named; answer rows named "Option B: {first 80 chars}, selected/eliminated" | axe + unit |
| Structure | Landmarks (header, nav, main, complementary for panels); one `h1` per page; question region `aria-labelledby` the position | axe |
| Announcements | Polite live region: save state, verdict, timer warnings (5 min, 1 min), filter counts, import stage changes (throttled ≥ 5 s) | Screen-reader script (VoiceOver iOS/macOS, NVDA) |
| Dialogs / sheets | Native `<dialog>`; focus to first meaningful control; Esc closes; focus returns to trigger | e2e |
| Motion | `prefers-reduced-motion` honoured (`04` §6) | Emulated in e2e |
| Zoom / reflow | 200 % browser zoom and 320 px width without horizontal page scroll (tables excepted, 1.4.10); reading steps up to 200 % | Existing "no sideways scroll" check extended |
| Targets | ≥ 24 px everywhere (2.5.8), ≥ 44 px in study | Layout assertion in e2e |
| Dragging | Every drag (sheet, highlight, pan) has a non-drag path (2.5.7) | Checklist |
| Colour independence | All states carry icon + text (UAT-083) | Screenshot in grayscale review |
| Errors | Text, linked to field, focus first error, suggest fix | e2e |
| Languages | `lang`/`dir` on `<html>` from UI; on content blocks from content; `<bdi>` for values | unit + RTL screenshots |
| Shortcuts | Single-key shortcuts only when focus is in the workspace and not in text input; can be turned off in Settings › Reading (2.1.4) | e2e |

Internationalisation: every string through `useI18n` catalogues (ar, en); no string concatenation for sentences
(plural/gender-aware messages via catalogue functions as today); dates/times formatted with the account time
zone; numbers Western digits (decision recorded, `02` §1); mirrored icons only for directional meaning.

## 3. Performance objectives and budgets

Measured on a mid-range phone profile (Lighthouse "Moto G Power"-class throttling, 4× CPU, Slow 4G) and on desktop.

| Metric | Budget | Today (measured 2026-12-21) | How measured |
| --- | --- | --- | --- |
| JS on first load (gzip) | ≤ 170 KB for shell + Home; study route chunk ≤ 80 KB | One 812 KB (uncompressed) chunk, no splitting | `vite build` manifest + size-limit script in tests (no new dependency: read the manifest) |
| Fonts on first load | ≤ 2 files (reading weight of current locale), ≤ 120 KB | 6 families bundled, all weights loaded via CSS | Build output |
| LCP (Home, study item) | ≤ 2.5 s mobile, ≤ 1.2 s desktop | not measured | Playwright + `PerformanceObserver` in perf suite (`vitest.perf` exists for server) |
| CLS | ≤ 0.05 (fonts metric-matched, media aspect boxes) | not measured | same |
| INP for select/eliminate/flag/next | ≤ 100 ms p75 (UI response; network after) | not measured | Event timing API in e2e |
| Next question shown | ≤ 150 ms when prefetched (existing ahead-loading) | prefetch exists | e2e timer (`next-latency.ts` exists) |
| Navigator with 200 items open | ≤ 50 ms render | not measured | perf test |
| Question browser 5,000 rows | Scroll at 60 fps (virtualised) | no virtualisation | perf test |
| Study API p95 | < 300 ms (PRF-02) | CHK | existing |

Techniques: route-level `lazy()` splitting (React Router), study route preloaded from Home's Continue; no
client cache library (existing `useQuery` is sufficient; add request de-duplication and stale-while-revalidate
inside it if measurements demand); avoid re-rendering the reading column on bar state changes (state colocated
in bar components, reading column memoised by item id + highlights); images `loading="lazy"` except the first
figure; `content-visibility: auto` for long explanations.
