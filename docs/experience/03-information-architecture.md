# 03 · Information architecture, screen inventory and journeys

## 1. Navigation model

### 1.1 Primary destinations (OD-7)

| Destination | Purpose | Contains (today's routes) |
| --- | --- | --- |
| **Home** `/` | What to do now | Continue session, due today, weekly goal, recent imports needing attention, shared activity (`/`, ActiveSessionsCard, NoticesCard, GoalCard) |
| **Study** `/study` | Start or resume studying | Study builder (Tutor/Exam), active sessions, history, rounds, invitations to study (`/study`, `/study/rounds`, `/study/invites`, `/study/plan`) |
| **Library** `/library` | Own and organise content | Libraries → banks → books/sources → questions; classification; shared with me; shares I created (`/banks/:id`, `/topics`, `/search`, `/sharing`, `/banks/:id/channels`) |
| **Imports** `/imports` | Bring content in and fix it | Upload, queue, job detail, quality center (held questions, duplicates) (`/banks/:id/import`, `/imports/:id`, `/banks/:id/review`, `/duplicates`, `/questions/:id`) |
| **Insights** `/insights` | Understand performance | Summary, trends, subject breakdown, mastery, due forecast (`/analytics`) |

Account menu (avatar, top end): Settings (appearance, reading, language, goals & reminders, AI providers,
data & privacy, devices), Help, Operator (operators only), Sign out. Search is a global field in the
top bar (desktop) / a search action on Home and Library (phone), scoped to "my questions" by default.

Why five, not more: the current shell has seven top-level items plus toggles, mixing objects (Library) with
tools (Search) and settings (Appearance). Imports earns a top-level place because the import-and-quality loop
is the product's distinctive workflow and has long-running state the user returns to.

### 1.2 Secondary navigation and context

- Library uses a **left index panel** (desktop ≥ 1024 px): libraries and banks tree, "Shared with me",
  "Flagged", "Favourites", "Unclassified". On tablet it collapses into a switcher; on phone it is the list
  screen itself (master → detail).
- Breadcrumbs on Library and Imports detail pages only (max 3 levels: Library › Bank › Book). Sessions have no
  breadcrumb: the session bar has an Exit control that returns to where the session started.
- Contextual actions: one primary button per page header, secondary actions in an overflow menu, row actions on
  hover/focus (desktop) and in a row menu (touch).

### 1.3 Shell by breakpoint

| Width | Shell |
| --- | --- |
| < 600 px (phone) | Top app bar (title, one action) + bottom tab bar with the five destinations (labels always visible), safe-area padding. Sessions hide the tab bar |
| 600–1023 px (tablet portrait, small laptop) | Collapsed side rail (icons + short labels, 72 px) + top bar |
| ≥ 1024 px | Side navigation 240 px (collapsible to rail), top bar with search and account; content max widths per `04` §3 |
| Session (all widths) | Full-screen workspace, no app navigation; Exit returns |

The `/t/:token` share-taker remains outside the shell: a branded minimal frame with the share card, then the
same workspace.

## 2. Screen inventory

Each screen is specified in `07-screens.md` (or `06` for the workspace) with purpose, roles, actions, layout,
components, states, responsive, accessibility, data, API and acceptance.

| Id | Screen | Route (new) | Replaces | Roles |
| --- | --- | --- | --- | --- |
| S-01 | Landing | `/` signed out | LandingScreen (UI-01) | visitor |
| S-02 | Sign in / sign up / reset / Google / pair | `/sign-in` … | identity screens (UI-02) | visitor |
| S-03 | Onboarding (first library) | `/welcome` | first-run (UI-03) | owner |
| S-04 | Home | `/` | Home composition | owner, invitee |
| S-05 | Library index | `/library` | LibraryScreen (UI-04, UI-05) | owner, invitee (shared only) |
| S-06 | Bank / book detail | `/library/banks/:id` | BankScreen (UI-06, UI-23) | owner; invitee read-only |
| S-07 | Question browser and search | `/library/questions` | SearchScreen (UI-22) | owner |
| S-08 | Question detail (read) | `/library/questions/:id` | ReadQuestionScreen | owner |
| S-09 | Classification manager | `/library/classification` | TagsCard, TopicCardsScreen | owner |
| S-10 | Study builder (Tutor/Exam) | `/study/new` | StudySetupScreen (UI-13, UI-16) | owner, invitee |
| S-11 | Study hub (active, history, rounds, invitations) | `/study` | PlanScreen, RoundsScreen, InvitesScreen | owner, invitee |
| S-12 | **Study workspace** (Tutor, Exam, review, shared, take) | `/study/sessions/:id`, `/t/:token` | TutorScreen, ExamScreen, TakeExam (UI-14, UI-17) | owner, invitee, receiver |
| S-13 | Pre-finish review (sheet of S-12) | — | TutorFinish, ExamCheckScreen (UI-15, UI-18) | same |
| S-14 | Results and question-by-question review | `/study/sessions/:id/results` | SummaryScreen, ExamResult (UI-19) | same |
| S-15 | Import center (upload, queue) | `/imports` | ImportScreen (UI-07) | owner |
| S-16 | Import job detail | `/imports/:id` | ImportReportScreen (UI-08, UI-09) | owner |
| S-17 | Quality center (held, reasons, duplicates) | `/imports/quality` | ReviewScreen, DuplicatesScreen (UI-10, UI-12) | owner |
| S-18 | Question editor and source comparison | `/imports/quality/:questionId` | QuestionScreen (UI-11) | owner |
| S-19 | Insights | `/insights` | AnalyticsScreen (UI-21), due (UI-20) | owner, invitee (own data) |
| S-20 | Sharing: shares, invitations, results | `/library/sharing` | SharingHubScreen, ChannelsScreen | owner |
| S-21 | Share taker landing / result | `/t/:token` | TakeLanding, TakeResult | receiver |
| S-22 | Settings (sections) | `/settings/:section` | SettingsPage, ProvidersScreen (UI-24, UI-25, UI-26, UI-27) | owner |
| S-23 | Help | `/help` | HelpScreen (UI-28) | all |
| S-24 | Operator console | `/operator` | OperatorScreen | operator |
| S-25 | System states (not found, offline, expired session, revoked access, server unreachable) | — | RouteError, UnreachableScreen | all |

Route changes keep old paths as redirects for at least one release (bookmarks, push links, invitation e-mails).

## 3. User journeys (new experience)

Each journey names its screens; usability tasks in `10` §3 are derived from them.

| Id | Journey | Path | Existing ids |
| --- | --- | --- | --- |
| XJ-01 | First run to first question | S-01 → S-02 → S-03 (create library, upload or load sample) → S-15 → S-16 → S-10 → S-12 | JY-01, FR-22 |
| XJ-02 | Daily study | S-04 "Continue" or "Due today" → S-12 → S-13 → S-14 → S-04 | JY-07, JY-13 |
| XJ-03 | Timed exam with interruption | S-10 (Exam, total time, rules shown) → S-12 → close tab → S-04 "Resume exam" → S-12 at saved position → S-13 → submit → S-14 | JY-08, JY-10, DEC-06 |
| XJ-04 | Per-question timed exam | S-10 (per-question, forward-only notice) → S-12 locked rows → S-14 | JY-09, DEC-07 |
| XJ-05 | Review mistakes | S-14 "Review incorrect" → S-12 review mode → "New session from incorrect" → S-12 | FR-13, retry-wrong |
| XJ-06 | Import a book and fix held questions | S-15 drop file → configure → S-16 live stages → completion summary → S-17 held reasons → S-18 compare page image vs text, correct, recheck → ready | JY-01…05, JY-14, JY-19 |
| XJ-07 | Organise | S-06 → S-09 create system/category, assign in bulk from S-07 → S-10 uses them | DEC-54 |
| XJ-08 | Share study with a colleague | S-06 → S-20 invite (one-time code) → colleague: S-02 → S-04 invitation → S-11 accept → S-10 → S-12 (own marks) | DEC-51 |
| XJ-09 | Governed exam link | S-20 create exam share (policy card) → receiver S-21 → S-12 (take) → S-21 result → owner S-20 results | DEC-39 |
| XJ-10 | Weekly goal and reminder | S-04 goal → S-22 goals & reminders → push permission → reminder → S-04 → S-12 | DEC-52 |
| XJ-11 | Change reading comfort | S-12 reading controls (size, appearance, light/dark) → persists → S-22 shows the same values | FR-21-010, XR-01 |
| XJ-12 | Find a specific question | Global search → S-07 results with filters → S-08 → "Study this" or flag | FR-17 |
| XJ-13 | Rounds (weekly review / monthly assessment) | S-11 rounds → consent choices → S-12 → results with consent-gated comparison | DEC-53 (OD-11) |
| XJ-14 | Revoked access | invitee in S-12 → next action returns 404 → S-25 "access ended" with history kept | SHR-03 |

## 4. Institutional readiness (design consideration only)

Nothing below is to be built without separate product approval; the backend has no organisation model (BE-11).

- The shell reserves a **context switcher** slot above the side navigation ("Personal" today). With one context
  it is hidden, so individuals see no extra complexity.
- Role-aware navigation is expressed as destination visibility, not separate apps: an educator would gain
  "Assessments" and "Learners" destinations; a learner in an institution would see assigned assessments on Home.
- Existing capabilities that already serve educator-like use: governed exam shares with policy, schedule window,
  attempts and results (DEC-39); invitations (DEC-51); rounds (DEC-53). The IA places them under Library ›
  Sharing so they can later move into an "Assessments" destination without redesigning screens.
- Missing for institutions (future approval): organisations, roles, cohorts, assignment, gradebook, roster
  import, institution-level privacy policy, SSO. Listed as BE-11 only.
