# Execution state

**Updated:** 2026-12-19 · **Mode:** PLANNING ONLY (integration-first amendment, 2026-12-19). Awaiting owner approval for evaluation.
Nothing may be implemented. No AI inference, production changes, pushes, merges or deployments.

## 1. Baseline (verified 2026-12-19)

- Branch `m51-delivery` = `develop` = `origin/develop` = `b9651eb`. `main` = `origin/main` = `4db740d`, which is the production deployment (Coolify, running:healthy). The two trees are identical (`git diff 4db740d b9651eb` is empty).
- Worktrees: `/tmp/wt-dev` (develop) and `/tmp/wt-m48` (detached `9b9d248`).
- The owner's uncommitted work is preserved untouched: staged `engineering.json` (never commit it), modified `setup.sh`, and untracked `.agents/skills/*`, `.genesis/proofs.json`, `.mcp.json`, `REMOTE-AUTH-BRIEF.md`, `scripts/setup-pg-adopt.sh`, `skills-lock.json`.
- `docs/execution/` is new and uncommitted (planning only).

## 2. Planning status

| File | State |
| --- | --- |
| `ACCEPTANCE.md` | Complete (gates G1–G8, metrics, negative controls, checklists). Still valid. |
| `REQUIREMENTS.md` | Complete (92 requirement rows, D1–D11 + SR, 6 open owner questions). Still valid. |
| `DEFECTS.md` | Complete (DF-01…DF-33). Still valid. |
| `COMPONENTS.md` | Complete under Selective Rebuild: the import core is REBUILD, everything else KEEP or REPAIR. **Under review**, see §3. |
| `TASKS.md` + `tasks/01…06-*.md` | Complete: 96 tasks in WP00–WP20. WP05–WP09 (import core) and WP10-T02 are **on hold**, see §3. |
| `DOC_ENGINE_EVALUATION.md` | Opportunity A feasibility assessment (new). |
| `MASTER_PLAN.md` | **Stale.** This is revision R1, which uses the old S01–S22 / 133-task structure written before the Selective Rebuild amendment. It must be rewritten to the WP structure (R2) before review. |

## 3. Integration-first amendment (owner, 2026-12-19)

The pause is lifted by the owner's "Integration-First Architecture" instruction, for planning only. QBank integrates mature components where they lower total cost, and owns only its unique product behaviour.

- **Opportunity A, document engine:** the feasibility assessment is done in `DOC_ENGINE_EVALUATION.md`.
  - Docling first, MinerU (basic tier) second.
  - docling.rs is eliminated as the primary engine and kept as a resource fallback only.
  - Repairing the existing reader is the fallback if every engine fails.
- **Opportunity B, MCQ interface:** a separate later round. Affected: WP12–WP14 and COMPONENTS C19–C22. Nothing about it may be researched, installed or redesigned until the owner says so.
- Overrides applied: COMPONENTS §5 and TASKS §5. WP05–WP10 are PENDING-EVAL; WP12–WP14 are PENDING-MCQ-EVAL.
- `MASTER_PLAN.md` is still the stale R1. It is not rewritten until the evaluation decides EV-T05.

### 3a. Owner simplification (2026-12-19, supersedes the service design in DOC_ENGINE_EVALUATION §C/§E)

- Docling becomes a pinned Python library, run by a small script that the existing worker calls through `run-tool` `execFile`. No docling-serve, no VM, no new service. MinerU is a fallback only.
- PIE (`@pie-players/pie-tool-annotation-toolbar` and `pie-tool-answer-eliminator`) is provisionally approved for highlighting and elimination inside the current study engine. SurveyJS is out of scope.
- The real blocker is memory. The production `qbank` container (node:24-bookworm-slim, `mem_limit 6g`, `cpus 2.5`, shared by the app and the worker) cannot absorb Docling's published 6.16 GB peak. Windowed conversion has to be measured first.
- Next proposed step: S1, below.

### 3b. Experiment result (2026-12-19, owner-approved, development only)

**Docling 2.159.1** (CPU torch 2.16; models ~0.5 GB), run on the full PREP 2022 book in `.data/eval/`:

- **Memory and time, under a 3 GB limit:**

  | Run | Peak RSS | Time |
  | --- | --- | --- |
  | 1 page | 1.2 GB | — |
  | 12 pages | 1.93–1.97 GB | 0.7–1.7 s/page |
  | 24 pages | 2.17 GB | 0.8 s/page |
  | Whole book (196 pages) in one process | **killed** at the 3 GB limit | — |

  Conversion therefore has to run in windows of 24 pages or fewer.
- **Tables:** all 5 known scrambled-table pages (p70, p80, p128, p159, p194) came out cell-exact against the rendered pages.
- **Defects found:**
  - "Correct Answer" lines are labelled `page_header`.
  - Options are sometimes merged into one paragraph with the lead-in.
  - Footnotes are merged.

  So Docling's labels can only be hints, never used to drop text. The adapter must split options by label.
- **Not tested:** figures, scans, RTL, PREP 2024 (no PDF available).

**PIE:** not feasible. Both tools require `@pie-players/pie-assessment-toolkit` and PIE choice markup, and keep their state only in sessionStorage. Use the Design Lab implementation instead.

### 3c. Implementation result (2026-12-19, development only, uncommitted)

- **Engine:** Docling 2.159.1 runs as a pinned library (`scripts/docling/{convert.py,install.sh,requirements.txt}`, Dockerfile). The worker calls it on windows of 24 pages. Its blocks become lines through `detection/lines/docling-lines.ts`; the existing semantic rules are unchanged. Unset `QBANK_DOCLING_PYTHON` keeps the old reading.
- **Full PREP 2022, engine on, no AI:** 71/71 detected; 65 ready; 0 wrong answers; 0 contamination or header leaks; the 5 scrambled-table questions are now cell-correct; table-option questions 13/18/62 read; explanations complete (cap removed). Held: 32, 57, 61, 63 (no figure in source), 62 (figure), and **59: figure not kept (regression, held safely)**. Time 4 min 13 s; anon peak 2.35 GB; cgroup peak 2.6 GB; Python RSS 2.04 GB.
- **Study tools:** persistent version-tied highlights, elimination, separate option letters, paragraphs and tables in stems. Migrations: `202612191000`, `202612191100`.
- **Gates:** fast Genesis gate green; unit 885, integration 524, browser 44 passed.
- **Open:** PREP 2024 is unavailable, so Incidents A/B are unverified with the engine; Q59 figure ownership; the invited-learner mark/report 404 (DF-10) is not fixed; real iPhone check not done; navigator and pre-finish review not built.

### 3d. Closure session (2026-12-19, development only, uncommitted)

- Fixed:
  - Q59 figure linking (engine lines now carry page-unit ids)
  - invited-learner flag, favourite and report (session-item routes; DF-10)
  - Tutor and Exam navigator with filters and "next flagged"
  - Tutor pre-finish review
  - Docling order mended for handwriting-stretched blocks; device notes kept out of engine lines; any Arabic page stays on the page reading
  - bullets kept before their text
  - Docling install script for Python 3.11
- PREP 2022, engine on, inside the production image (6 GB, 2.5 CPU): 71 found, 66 ready, 5 held (figure missing in source), 0 wrong answers; 442 s; peak 3.19 GB.
- Tests: Genesis fast gate green; unit + contract + integration 1391/1391; AI and import suites with the engine ON 133/133 (mock providers); browser 44/44 (2 accessibility timing flakes pass on rerun).
- Open:
  - PREP 2024 unverified
  - Endocrinology sample Q4 handwriting OCR in option D (held)
  - voided-item handling (D4) not built
  - real iPhone check not done
  - Dockerfile `chmod` line added after the image build (not rebuilt)

## 4. Exact continuation point

1. **Owner decisions pending** (`DOC_ENGINE_EVALUATION.md` §H):
   - **B1:** the PREP 2024 PDF. This is time-sensitive: the production original may expire from about 2026-12-25, possibly earlier. Either the owner supplies their own copy, or approves A2 (WP01-T02) before about 2026-12-24.
   - **B2:** an isolated 8 GiB / 4 vCPU environment. This container has 4 GiB RAM.
   - **B3:** approval to install the pinned engines and download their models.
   - **B4:** approval to use the PDFs for evaluation.
   - **B6:** the MinerU licence, if MinerU survives.
2. **Next proposed task, once approved:** EV-T01, then EV-T02 (16-page physical screening). Truth for those pages is made during EV-T02.
3. After EV-T05:
   - revise COMPONENTS and WP05–WP10;
   - rewrite `MASTER_PLAN.md` as R2 (WP structure, trains R0–R4, approvals A1–A16);
   - self-audit;
   - submit for independent review (WP00-T02).
4. Independently of the engine choice, WP00–WP04 and WP15–WP20 remain valid. They still wait for plan approval (A1).

**Next authorized action:** none. Await approval of S1: install pinned docling into a local venv under `.data/`, then measure memory and fidelity on the 16 screening pages under `systemd-run -p MemoryMax=3G` in this container.

## 5. Approvals recorded

None. Plan R1/R2 not approved. Authorized AI request count: 0.
