# 07b · Screen specifications (content, sharing, settings)

Same format and common states as `07-screens.md`.

## 9. Import center (S-15) and import job (S-16)

**S-15 Import center.** Purpose: bring books in and see every job (FR-04). Roles: owner.
- **Primary:** FileDropzone with "Choose files" (multiple). **Secondary:** sample import, filters on the queue.
- **Flow (one page, three stacked steps, not a wizard of pages):**
  1. **Files**: drop/choose; per-file validation before upload (type PDF/image, size limit from server meta,
     encrypted PDF detected → "This PDF is protected; remove the password and try again"). Upload progress per
     file uses real bytes sent (XHR progress); failure → "Upload failed · Retry".
  2. **Configure** (per file, collapsed defaults): destination bank (Combobox, create inline), source type,
     edition year (suggested from file name, editable), page range, rights confirmation (required checkbox),
     patient-data warning (FR-20-004), **AI capabilities** panel: every capability listed and **off** by default,
     provider named when one is selected, with "Choosing a provider turns nothing on" note (DEC-48/54); retention
     line "The original is deleted 7 days after the import ends" (D2).
  3. **Start** → job row appears in the queue below; the user can leave the page.
- **Queue:** table of jobs: file · bank · stage (StageTimeline compact) · pages "34 of 196" · questions found ·
  ready / held · started · actions (Open, Cancel, Retry). Real values from `GET /api/imports/:id` (2 s polling as
  today, paused when tab hidden); `queuePosition` shown as "Waiting · 2 ahead".
- **States:** empty ("No imports yet"), running, finished, partial, failed, cancelled, waiting for AI subscription
  window (`ai.resumesAt` → "Paused until 14:00 by your AI provider's limit").

**S-16 Import job detail.** Header: file name, bank, status badge, original retention date.
- **StageTimeline (vertical):** Map · Read · Detect · Link · Check · Save · (optional capabilities each as its own
  row: off / not applicable / done with count / failed with reason, DEC-45). Each step shows `done of total`
  when `total` is known, otherwise ProgressIndeterminate with the stage name. A running step is **capped at 99 %**
  visually until the server reports the stage done (fixes DF-28). No time estimates (none exist server-side).
- **Pages panel:** pages read by OCR, unreadable, failed (`pages[]`), each linking to the page image (S-18 viewer).
- **Completion summary:** Questions found · Ready · Held (with reasons breakdown `heldReasons[]`) · Excluded ·
  With source answer · With explanation · With pictures · AI-changed. Primary: "Review 5 held questions" (if any),
  else "Study this book". Partial: "Imported 66 of 71; 5 held"; failed: cause + "Retry" (same file, same settings).
- **Resume:** leaving and returning shows the live state; no client-only progress.
- **API:** `POST /api/banks/:id/imports`, `GET|DELETE /api/imports/:id`, `/retry`, `/api/imports/:id/media`.
- **Accept:** never shows 100 % before completion; never shows a number not present in `ImportResponse`;
  indeterminate when total unknown (PRF-03).

## 10. Quality center (S-17) and question editor (S-18)

**S-17 Quality center.** Purpose: find and fix held or suspicious questions. Roles: owner.
- **Layout:** start pane = reason filters with counts (Missing answer · Missing options · Missing figure · Ambiguous
  link · Boundary/foreign text · Order/table problem · Fidelity check · Import error · Duplicate · Reported by
  learner), scope (bank, book, import job). Main = table: printed no. · book/page · reasons (badges with words) ·
  confidence/evidence when provided · status · last change. Bulk: approve the safe ones
  (`review/approve-safe`, shows the result list), exclude, defer.
- **Honesty line** at the top of every list: "Complete structure does not prove the text is faithful to the book.
  Compare with the page when unsure." (D3, DEC-54).
- **Duplicates tab:** pairs side by side, differing words highlighted (word diff), "except" emphasised; keep both /
  exclude one (FR-10).

**S-18 Question editor with source comparison.**
- **Layout desktop ≥ 1280:** split 50/50. Start: **original page image** (`GET /api/sources/:id/pages/:page`,
  rate-limited) in the MediaViewer canvas with the question region outlined when known; "Original deleted on
  28 Dec" state when retention has passed (D2, REC-03: ask for the source again, never invent). End: editable
  question (case, stem, options with letter and key, explanation, figures assignment), blockers list at the top,
  suggested fixes as a word diff with "Apply" (`fix-suggestion`), AI-suggested key flow labelled as suggestion
  until accepted (DEC-47). Below 1280: tabs Original | Extracted.
- **Distinct operations, each with one-sentence explanation in a menu, never a row of look-alike buttons (REC-01):**
  Recheck (run checks on saved text) · Reread page (read the book page again; manual corrections are kept) ·
  Reassemble (rebuild this question's parts from the page reading) · Retry import step · AI enhance (only
  enabled capabilities) · Reclassify. Each shows what it will change before running.
- **Save:** versions are kept (`/history`, `/restore-version`); learner history is untouched; Save = new version.
- **Accept:** a held question can be corrected and becomes ready only through server readiness; no operation
  deletes or silently re-imports questions (D11).

## 11. AI experience (within Settings › AI and import configuration)

- **Providers (S-22 › AI providers):** provider list from drivers with status (Connected · Needs sign-in · Error with
  message · Limits reported by the provider, DEC-30); "Connect" uses the existing login flow; test button shows the
  real response. No cost figures unless the provider reports them (DEC-18 superseded by DEC-30).
- **Capabilities:** a single table of independent capabilities (mapping help, reading help, text correction,
  organisation, find missing answer, verify answer, additional explanations, classification, independent audit
  where supported), each with: what it sends, where it is used, default **Off**. Today these are chosen per import
  and per action; a server listing endpoint does not exist (BE-8). Until it exists, the table is generated from the
  web catalogue and the import request body, which is acceptable for display but must stay in sync by a contract
  test.
- **Provenance everywhere:** "Generated" badge + provider/model on any AI text; "Suggested by AI · Accept / Dismiss"
  for AI answers; source answers are never overwritten.
- **External call disclosure:** every action that sends content outside shows the provider name on its button
  ("Explain with {provider}").
- **Accept:** studying a complete original question never requires AI; selecting a provider enables nothing.

## 12. Sharing (S-20, S-21) and invitations

- **S-20 Sharing** tabs: **Invitations** (people invited to study banks: e-mail, banks, status, one-time code
  shown once with copy, revoke with "Their history stays theirs; they lose access now", DEC-51 M49) · **Links**
  (governed shares: kind exam/practice/agent, status scheduled/active/paused/ended/archived, policy card in plain
  language generated from the policy, attempts, results; actions pause/resume/end/rotate secret, DEC-39) ·
  **Rounds** (DEC-53).
- **Create share** is a side panel: kind → preset → the six policy questions as plain sentences with controls →
  live policy card preview → create → link + QR (existing QrCode).
- **S-21 Take landing** (`/t/`): share card (what the receiver will see, time window, attempts, what is revealed
  and when), name field if required, Start. Then S-12 in take mode; result page per policy (score only by default).
- **Invitee experience:** "Shared with me" in Library; Study builder limited to shared banks; workspace with own
  marks; no edit, export, re-share, originals (SHR-02). Revoked → S-25 "access ended" (SHR-03).
- **Comparison:** shown only with explicit consent from both sides (DEC-53 M51), never by default.
- **Accept:** no private learner data visible across accounts; revoked access stops on the next request.

## 13. Goals, reminders, rounds and assessments

- **Goal settings (S-22 › Goals & reminders):** weekly target (unique questions, BE-9), scope (banks), study days,
  up to two reminder times, time zone (detected, editable), push permission flow: explain → browser prompt →
  "Send a test reminder" (existing) → result. Denied permission → instructions per browser, no nagging.
- **Home goal card:** progress, remaining per remaining study day (BE-9, DF-26). Until BE-9: done/goal only.
- **Rounds:** weekly review and monthly assessment pages with member opt-ins ("Share my flagged questions",
  "Compare my results"), private results, consent-gated comparison. Draw rule pending RND-01..03 (OD-11): screens
  show only what the server provides.
- **PWA:** install hint in Settings › Devices on iOS ("Add to Home Screen" required for push on iPhone).

## 14. Settings (S-22)

Sections in a start-side list (desktop) / list → detail (phone): **Account** (name, e-mail, password, Google) ·
**Appearance** (appearance OD-1 with live previews of the reading column, light/dark/system, contrast note) ·
**Reading** (text size steps with a real question preview, density for lists) · **Language** · **Goals &
reminders** · **AI providers & capabilities** · **Classification** (link to S-09) · **Data & privacy** (export,
backups and restore preview DEC-15, delete a bank with typed name, delete account) · **Devices** (local pairing,
sign out others, push devices). Preferences read from the account after sign-in (C-11). Saving is immediate per
control with InlineStatus.

## 15. Operator, help, system states

- **Operator (S-24, DEC-40):** same shell, table-first: reset requests, feedback, queue, status. Visible only to the
  operator.
- **Help (S-23):** searchable articles in both languages, keyboard shortcuts page, contact/feedback form
  (`POST /api/feedback`).
- **System states (S-25):** Not found · Access ended (revoked) · Session expired · Offline · Server unreachable ·
  Maintenance. Each: one sentence, one action, error id where relevant.
