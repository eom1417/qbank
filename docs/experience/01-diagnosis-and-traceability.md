# 01 · Diagnosis and requirement traceability

## 1. Current UX failure analysis (evidence-based)

Evidence: code at `main` = `6d67c0d`, the frontend inventory (379 files, 23,305 lines under `src/web`), the
owner's rejection (2026-12-21) and `docs/execution/DEFECTS.md`. Causes are structural; polishing CSS would not
fix them.

### 1.1 Root causes

| # | Root cause | Evidence | Consequence the owner sees |
| --- | --- | --- | --- |
| RC-A | **No composition layer.** Screens are vertical `Stack`s of `Card`s from 10 layout primitives (`Layout.tsx`, 47 lines). There is no workspace, panel, toolbar, sheet, list row, table, menu, popover, tabs or segmented control | `TutorScreen.tsx` renders 9 sibling blocks; `design-system/components/` has 20 components, `components.css` 379 lines for the whole product | Every screen looks like a form; no visual hierarchy; the question competes with administration |
| RC-B | **Type system too small for medical reading.** Four text tokens (14/16/20/26 px), one body size for UI and clinical text, line-height 1.55 | `tokens/primitives.css:46-49` | Medical text reads like UI labels; no reading measure; long vignettes are tiring |
| RC-C | **Appearances change layout.** Each skin rewrites shell geometry (`skins/layouts.css`: sidebar for Clinic from 64 rem, top bar for others) as well as fonts (six families bundled) | `layouts.css`, `fonts.ts` | Four half-finished designs instead of one finished one; four times the test matrix |
| RC-D | **Study tools bolted on as bars.** Highlight has its own `HighlightBar`; flag/favourite/report are a `MarksBar` of text buttons; strike is a button inside `ChoiceList` | `MarksBar.tsx`, `HighlightBar.tsx`, `ChoiceList.tsx` | Tool clutter above the question, ambiguous controls, no consistent location |
| RC-E | **Server-confirmed toggles.** Flag/favourite show `busy` until the server answers | `MarksBar.tsx` `useAction` | High-frequency actions feel slow |
| RC-F | **Direction inherited from the page.** Option rows inherit page `dir`; `dir="auto"` only on question text | `ChoiceList.tsx`, older screenshot | English content in Arabic UI is misaligned; letter/radio on the wrong side |
| RC-G | **No icon language.** No icon set; navigator uses Unicode `✓ ⚑ ✕ –` | `ExamMap.tsx` | Controls are words or glyphs of inconsistent weight |
| RC-H | **Verdict redundancy and weight.** Correct/wrong shown as row tint + inline text + banner; AI card equal to source | old screenshot; `AnswerVerdict.tsx`, `AiExplainCard.tsx` | Noise after every answer; provenance blurred |
| RC-I | **Media at zoom 1 in study.** `PictureGrid` uses `ZoomableImage zoom={1}`; the real viewer lives in `sources/` | `QuestionCard.tsx`, DF-19 | ECGs and radiographs unreadable on phone |
| RC-J | **No keyboard layer.** No shortcut handler anywhere in study | inventory §4 | Power users (the target audience) are slowed down |
| RC-K | **Performance.** One 812 KB JS chunk; six font families | `dist/web/assets` | Slow first load on phone |
| RC-L | **No visual acceptance.** No screenshot baselines; tests assert API outcomes and clicks | DF-29 | Visual regressions and mediocre states shipped as "done" |

### 1.2 Surface-by-surface verdict

| Surface | Main failures |
| --- | --- |
| Study (Tutor/Exam/take) | RC-A, B, D, E, F, G, H, I, J; navigator only inside "finish" in Tutor (`TutorFinish.tsx`); notes absent from sessions; no favourite in Exam |
| Library / bank | Cards for everything; counts without hierarchy; actions scattered as "link slots" (`BankScreen.tsx`) |
| Study setup | Long form of filter groups; no live summary rail; year/book stale picks (DF-22, DF-23) |
| Import | Progress as text and meters; stage list not glanceable; DF-28 shows 100 % early |
| Review/quality | Functional editor, weak comparison layout; page image and extracted text not side by side |
| Analytics | Charts inside cards without scoped context (lifetime vs recent unclear) |
| Settings | One long page of cards (`SettingsPage.tsx`) |

## 2. Status vocabulary used below

`WORK` exists and works · `INC` exists, incomplete · `DEF` known defect (DF-id) · `FE` frontend change in this
plan · `BE` backend capability missing (gap id in `09-…` §4) · `OD` waits for an owner decision.

## 3. Traceability matrix (requirement → new experience)

### 3.1 Study, navigation and tools

| Requirement | Today | New home (spec) | Status |
| --- | --- | --- | --- |
| FR-12 Tutor, UI-13/14/15, JY-07 | WORK | Study builder → workspace Tutor rules (`06` §1–§3) | FE |
| FR-13 Exam, UI-16/17/18/19, JY-08/09/10 | WORK | Workspace Exam rules, pre-finish review (`06` §9) | FE |
| DEC-06 auto-submit at time-out; DEC-07 per-question lock | WORK (server) | Timer component states; locked row state; rules sheet before start (`06` §10) | FE |
| DEC-08 score vs accuracy shown with formulas | WORK | Results header (`07` §6) | FE |
| DEC-09 source option order | WORK | Unchanged; no shuffle control | — |
| DEC-05 multi-select | WORK | Checkbox answer rows + "choose N" line (`06` §3) | FE |
| D5 / STU-01 Design Lab contract with SC ids | INC | `06` keeps every Design Lab interaction; SC ids assigned in P1 (`10` §1) | FE |
| STU-02 stem paragraphs, no header | INC/DEF (DF-17) | Reading column (`06` §2) | FE |
| STU-03 option identity, separate label | INC | Answer row anatomy (`06` §3) | FE |
| STU-04 highlights, iOS | INC (built, unverified on iPhone) | Selection popover, stored ranges (`06` §6) | FE + device check |
| STU-05 elimination rules | WORK (server rules, `study-tools.ts:84-98`) | Eliminate control, states (`06` §4) | FE |
| STU-06 header flag/favourite, invited learner | WORK after 3d (DF-10 fixed) | Session bar toggles, optimistic (`06` §5) | FE + OD-3 |
| STU-07 notes, report detail | INC: notes are owner-only, not per session | Notes panel (`06` §7) | FE + BE-1 |
| STU-08 media viewer | DEF (DF-19) | One viewer (`06` §11) | FE |
| STU-09 text size, keyboard, mobile tools | MISSING | Reading controls + key map (`06` §12) | FE + BE-2 |
| STU-10 real iPhone Safari | MISSING | Device protocol (`10` §2.4) | test |
| STU-11 one engine for all appearances | WORK | Appearances = tokens only (`04` §5) | FE + OD-1 |
| STU-12 no fabricated statistics | WORK | No "% chose" unless backed by data; Design Lab "% chose" dropped | FE |
| STU-13 exam secrecy | WORK (server) | No correctness in navigator, no explanation before submit | FE |
| NAV-01 one navigation contract | INC (three data sources) | One `SessionMap` view model in the web layer (`09` §1) | FE (+BE-6 for voided) |
| NAV-02 navigator filters, next flagged | WORK (3d) | Navigator panel/sheet (`06` §8) | FE |
| NAV-03 pre-finish review | INC (Tutor via finish card; Exam check screen) | One review sheet for both (`06` §9) | FE |
| NAV-04 server timing, recovery | WORK | Unchanged | — |
| D4 / CNT-01 voided items | MISSING (DF-16) | Voided cell + row state designed now; works when BE-5 ships | BE-5 + OD-11 |

### 3.2 Library, classification, setup

| Requirement | Today | New home | Status |
| --- | --- | --- | --- |
| FR-03 library, search, sort, archive, UI-03/04/05/06 | WORK | Library index + book/bank page (`07` §2) | FE |
| FR-17 search, flags, favourites, notes, browse without score, JY-18 | WORK | Question browser (`07` §3) | FE |
| DEC-46 filter semantics (AND across, OR within, no widening) | WORK | Study builder (`07` §4) | FE |
| D8 / FLT-01..05 cascade, edition ≠ exam year, stale picks | DEF (DF-22, DF-23) | Builder with live pool, stale-pick notice | FE + BE-7 |
| DEC-54 / CLS-01..03 dynamic taxonomy, zero built-in | WORK (DF-24 test gap) | Classification manager (`07` §5) | FE |
| DEC-10 Smart Mix 50/30/20 and explanation | WORK | Builder "strategy" with composition sentence | FE |
| DEC-11/12 mastery levels, intervals | WORK | Insights and due list (`07` §7) | FE |
| DEC-20 bank deletion impact | WORK | Danger zone with typed confirmation (`05` Dialog) | FE |

### 3.3 Import, review, AI, retention

| Requirement | Today | New home | Status |
| --- | --- | --- | --- |
| FR-04 upload UX, UI-07/08/09, JY-01…05, 14, 19 | WORK | Import center (`07b` §9) | FE |
| PRF-03 truthful progress, never 100 % early | DEF (DF-28) | Stage timeline with real counters, indeterminate when unknown | FE |
| FR-09 review queue/editor, UI-10/11, FR-10 duplicates UI-12 | WORK | Quality center (`07b` §10) | FE |
| DEC-54 / D3 readiness, held reasons | WORK (DF-04 open in engine) | Held reasons as first-class filters; "structure ≠ fidelity" note | FE |
| REC-01 retry / reread / recheck / reassemble / enhance / reclassify distinct | WORK | Distinct verbs with explanations (`07b` §10) | FE |
| D2 / DEC-13 7-day originals, deletion date shown | WORK (DF-21 engine gap) | Retention line on every source; "original available until …" | FE (BE fix in WP18) |
| DEC-47/48/54 AI capabilities independent, off by default, provenance | WORK | AI settings + per-import capability panel (`07b` §11) | FE (+BE-8 for listing) |
| DEC-30/35 providers, own account | WORK | Providers screen (`07b` §11) | FE |
| FR-08 AI explanation after answering | WORK | Collapsed "AI explanation" section, labelled (`06` §10) | FE |
| FR-20-003/004 AI disclosure, patient-data warning | WORK | Import configuration step | FE |

### 3.4 Sharing, goals, rounds, account

| Requirement | Today | New home | Status |
| --- | --- | --- | --- |
| DEC-39 governed shares, SH-01…18, `/t/` | WORK (SH rows still "planned" in traceability) | Share manager + taker workspace (`07b` §12) | FE |
| DEC-51 invitations + one-time code (M49) | WORK | Invitations, "Shared with me" (`07b` §12) | FE |
| SHR-01 invitee's own marks/notes/highlights | INC (notes BE-1) | Same workspace, private tools | FE + BE-1 |
| SHR-03 revocation | WORK/CHK | Revoked state screen | FE |
| SHR-04 invitation by book/year | OD | Not designed beyond a placeholder | OD-11 |
| DEC-52 / GOL-01..04 weekly goal, reminders, push | WORK / DEF (DF-25, DF-26, DF-31) | Goal on Home + Goal settings (`07b` §13) | FE + BE-9 |
| DEC-53 / RND-01..03 rounds | WORK / OD | Rounds screens; draw rule waits for OD-11 | OD-11 |
| FR-21 bilingual, dark, phone, WCAG, saved prefs, UAT-079…083 | WORK | Whole plan; prefs read from account (BE exists) | FE |
| FR-22 preferences, reminders, help | WORK | Settings sections (`07b` §14) | FE |
| FR-18 export, FR-19 deletion, UI-26/27, JY-16 | WORK | Settings → Data | FE |
| DEC-31 local mode, pairing; DEC-40 operator; DEC-42 Google-only | WORK | Auth and operator screens restyled (`07` §1, `07b` §15) | FE |

## 4. Contradictions and stale records found (must be resolved, none blocks the prototype)

| # | Contradiction | Proposed resolution |
| --- | --- | --- |
| C-1 | Two different "flags": `study_item.flagged` (exam, per session) and `question_mark.flagged` (saved), both labelled "flag" | OD-3 |
| C-2 | DEC-22 "in-app reminders only, no outside notification" vs DEC-52 Web Push | Mark DEC-22 superseded by DEC-52 (record only) |
| C-3 | DEC-14 "keep partial originals until the user decides" vs D2 "7 days for every outcome"; D1–D11 not in `DECISIONS.md` (GOV-02) | Record D2 as superseding DEC-14; UI follows D2 |
| C-4 | BLUEPRINT §1 non-goals "no shared banks", "no push" vs DEC-51/52/53; FR-25-006 marked done | Update BLUEPRINT in the P2 branch; UI follows the later decisions |
| C-5 | "Native Mobile" is an appearance name but describes a platform behaviour; DEC-24 says no native app | OD-1 |
| C-6 | Design Lab contract shows "% chose" after answering; D6/STU-12 forbid fabricated statistics | Do not show it; only show real aggregates if a backed endpoint exists (none today) |
| C-7 | Design Lab Exam setup offers "per-question seconds" with navigation back; DEC-07 says forward-only | Follow DEC-07; show the rule before start |
| C-8 | `STATE.md` says Opportunity B (MCQ interface) may not be researched "until the owner says so" | This directive is that instruction; record it when committing |
| C-9 | Highlights for anonymous share-takers and elimination in `/t/` attempts do not exist (no account to own them) | Keep out of `/t/` unless you want attempt-scoped storage (BE-10) |
| C-10 | `sharing.md` SH rows all "planned" though built | Traceability update in P2 |
| C-11 | Theme and skin are saved to the account but read from localStorage first | Account wins after sign-in; localStorage only to avoid a flash (FE) |

## 5. Requirements the directive adds that no record covers yet

New rows to add to `docs/execution/REQUIREMENTS.md` on approval (ids reserved here):
XR-01 reading font size 5 steps saved per account (needs BE-2) · XR-02 shortcut overlay `?` · XR-03 optimistic
marks with pending/failed/retry · XR-04 media invert/contrast (NBME parity) · XR-05 visual baselines from accepted
states only · XR-06 usability tasks U-01…U-19 pass (`10` §3) · XR-07 performance budgets (`08` §3) ·
XR-08 report categories beyond the four kinds (BE-4, optional) · XR-09 notification inbox (BE-3, optional) ·
XR-10 finished-session history list with filters (BE-6b) · XR-11 density setting (comfortable/compact) for
lists and tables only, never the reading column.
