# Document-engine integration: feasibility assessment (Opportunity A)

**Status:** assessment only, 2026-12-19. Nothing was installed, downloaded or run.
**Owner instruction:** "Integration-First Architecture" amendment (2026-12-19).
**Labels:**
- **[V]** read in this repository at `b9651eb`, or in an official upstream source
- **[U]** upstream claim not independently confirmed, or an inference
- **[P]** proposal

Upstream facts were gathered on 2026-12-19 from:
- each project's GitHub repo (README, LICENSE, releases, issues);
- PyPI and crates.io;
- the Docling and MinerU docs sites;
- Hugging Face model cards.

## A. Current pipeline and insertion point [V]

```
runImport                       sources/use-cases/run-import.ts:256
 ├ mappedFirst (survey)         use-cases/map-first.ts            mutool text layer, image inventory
 ├ readPages (stage 1)          use-cases/read-pages.ts:45        per page: mutool stext → PageText words,
 │                                                                  Tesseract for scans; saved to import_page.content
 └ pipelineOutcome → readWithPipeline   use-cases/read-with-pipeline.ts:341   ← output seam: PipelineReading
     └ detectFile → detect()    detection/detect.ts:121
         1 readLines            detection/lines/read-lines.ts     LinesReader {units, pages} seam
                                  buildUnits (adapters/pipeline-units.ts:312): images, frames, filler
                                  → FileLines {lines: Line[] in reading order, units, pages, layout}
         2 classifyLines        detection/roles/*                 roles: label, stem, option, answer, key,
                                                                   explanation, case, heading, filler …
         3 linkQuestions        detection/link/*                  assembly, answers, media ownership
         4 runChecks            detection/checks/*
     → lessons (AI, off by default) → filterValue (400-word cap) → PipelineReading
→ persistence (question-writes, media, cases) → readiness → study
```

**The physical boundary today** runs from `PageText` (words and boxes, `domain/page.ts:21`) plus `FileUnits` to `FileLines` (`detection/contract.ts:12-46`). The word-scrambling defect DF-02 is introduced inside this boundary, when words are regrouped into lines.

**Possible insertion levels:**

| Level | Where | Effect |
| --- | --- | --- |
| L1 | Replace `PageText` | **Rejected.** The engine's structure would be flattened back into words and regrouped by the same code that causes DF-02. |
| L2 | Implement `LinesReader` → `FileLines` from engine output | Engine elements become `Line[]` in engine reading order, and engine labels become role hints (page header or footer → `filler`, section header → `heading`). Roles, linking and checks are unchanged. This is the **smallest surface**, about 1 adapter module. It fixes the physical defects (DF-02, DF-03 partly) but not the semantic ones (DF-01, DF-06, DF-07). |
| L3 | Engine document → structure map → new semantic assembler → `PipelineReading` | This is the planned rebuild (WP05–WP09) minus all of WP06 and most of WP07-T01. Persistence and study are unchanged. |

**[P] Use L2 to evaluate.** It measures the engine against the existing semantic code at low cost.

**[P] For the final architecture, decide L2 or L3 from evidence.** The open question is whether the semantic defects survive on clean engine input. If they do, rebuild only the semantic layer, on the engine's document.

Tables do not fit `Line`. An engine table has to become either structured cells or a cropped source image attached as media. The media path exists, so the crop route needs no new contract.

## B. Candidate feasibility matrix

| | **Docling** (+ docling-serve) | **MinerU** | **docling.rs** | **Repair existing** |
| --- | --- | --- | --- | --- |
| Release | docling 2.159.1 (2026-12-16); serve 1.43.0 (2026-12-14) [V] | 4.4.6 (2026-12-13) [V] | crate 2.114.0 (2026-12-18); created 2026-06-27 [V] | — |
| Governance and maturity | LF AI & Data, started by IBM Research; frequent releases [V] | opendatalab; very active [V] | One author wrote about 74% of commits, much of it AI-generated; no stability statement; official endorsement unconfirmed [V/U] | in-house |
| Output-schema stability | DoclingDocument is versioned (1.13.0); no written compatibility promise [V/U] | Broke twice in 2026: 3.0 in March and 4.0 in September (DocVortex `middle` 2.0) [V] | Claims DoclingDocument parity, self-checked only [V/U] | own |
| CPU-only | Yes (standard pipeline) [V] | Yes: `flash` (native text, no models) and `basic` (ONNX) [V] | Yes, ONNX Runtime [V] | yes |
| Memory | 2024 paper, 4 threads: **6.16 GB peak** with the docling-parse backend; 2.42 GB with pypdfium (worse tables) [V]. Current figures unpublished | Basic tier minimum **2 GB** RAM (README table) [V]; no measured figures | Self-reported 0.46 GB vs 2.2 GB for Python docling [V, unaudited] | current |
| Interfaces | Python, CLI, **REST** (`/v1/convert/file/async`, poll, result), MCP; CPU Docker image 4.4 GB [V] | Python SDK, CLI (`mineru parse` defaults to the **first 10 pages**), REST (`/v1/tasks`); Docker images still on 3.x, non-NVIDIA image "pending" [V] | Rust library, CLI, HTTP server said to match docling-serve routes, Node bindings, Docker [V/U] | — |
| Native text layer | Kept (docling-parse); OCR modes DEFAULT, FULL_PAGE, LAYOUT_REGIONS [V] | `flash`/`txt` uses the PDF text layer via DocVortex/PDFium [V] | Text layer; scores 0 on tables and headings without models [V] | mutool |
| OCR | Tesseract, RapidOCR, EasyOCR and others [V] | PP-OCRv6; Arabic in older versions; 4.x documents no language option [V/U] | PP-OCR ONNX; languages not stated [V] | Tesseract |
| Structure | `texts`/`tables`/`pictures`/`groups`; `body` tree gives reading order; labels include page_header/footer, section_header, list_item, caption, footnote; furniture layer [V] | pages → blocks → spans (**no line level**); header, footer and page_number labelled; block `index` gives order [V] | DoclingDocument [V/U] | lines |
| Provenance | `page_no`, `bbox` (coordinate origin given), `charspan` per item; **no per-item native-vs-OCR flag** [V] | `page_idx`; bbox units **undocumented**; parse mode for the whole document only [V] | as Docling [U] | per word |
| Tables | Cells with row/col spans, header flags, bbox [V]; open issues on merged headers and merged rows [V] | HTML string plus `cell_merge`; span fields undocumented [V/U] | TableFormer ONNX [V] | none (DF-02) |
| Pictures | `ImageRef`, classifier result; `images_scale` 1.0 = 72 dpi by default, so **must be raised** for native resolution [V] | Original bytes, not re-encoded [V] | supported [V] | native |
| Sub/superscript | `script` field [V] | `superscript`/`subscript` span style [V] | ? | font only |
| Arabic/RTL, multi-column | Open issues: RTL column order, merged neighbouring columns [V] | Open issue: Arabic out of reading order [V] | unknown | current defects |
| Code licence | MIT [V] | "MinerU Open Source License" (Apache 2.0 plus conditions) since 3.1.0. **Attribution is required for any online service to third parties.** A separate licence is needed above 100M monthly active users or $20M monthly revenue [V] | MIT [V] | — |
| Model licences | Heron layout Apache-2.0; docling-models cdla-permissive-2.0/apache-2.0; **avoid SuryaOCR** (restricted) [V] | "Original models retain their licences"; PaddleOCR Apache-2.0 [V/U] | **Unstated** [V] | — |
| Paid services | none [V] | none [V] | none | none |

**Eliminated now as the primary engine:** docling.rs. Its model licences are unstated, it has a single dominant author, it states no stability policy, and its benchmarks are self-reported. It emits the same DoclingDocument JSON as Docling, so a Docling adapter would read it at almost no extra cost. **[P]** Keep it as a measured resource fallback only, and only after its model licences are confirmed.

## C. Minimum adapter per viable candidate [P, relative estimates]

**Common to all**
- Text pages are sent with OCR **off**. Scans stay on QBank's existing scan detection and Tesseract path, or use the engine's OCR. Either way, native-vs-OCR provenance is known per page, which closes the provenance gap both engines share.
- Element id = `sha256(source sha256, engine@version, item reference)`, plus page, bbox and content hash. Ids are stable because the engine version is pinned.
- Raw engine JSON is a temporary artifact covered by the 7-day rule (D2). It may be stored in `import_page.content` (retention fix WP18-T01) or in a job-scoped blob.

| | **Docling** | **MinerU** |
| --- | --- | --- |
| Integration method | Upstream `docling-serve-cpu` image as a compose sidecar on the internal network, called over REST from the worker. Docling is Python/torch and QBank is Node, so adding it to the app image would be the costlier choice. The sidecar is an upstream image with no code of ours, not a new service we maintain | pip install `mineru==4.4.6` into our own slim image (the official Docker images lag), then call `mineru-kit api-server` over REST, or the CLI per job |
| Adapter modules | REST client (multipart upload, poll, fetch JSON) · zod schema for the DoclingDocument subset used · normaliser (body tree → elements → `Line[]` plus tables plus pictures) | REST/CLI client · zod schema for `middle` 2.0 · normaliser (blocks/spans → lines, which MinerU does not provide; HTML table parsing) |
| Relative custom code | small (about one adapter folder) | small–medium (line reconstruction, HTML tables, unknown bbox units) |
| Contracts touched | none outside `sources` for L2. L3 additionally needs the structure-map contract (WP05-T01), now derived from DoclingDocument | same, plus a wrapper to insulate against schema churn |
| Operations | one more container: memory and CPU limits, pinned digest, models baked into the image (offline), concurrency 1 | own image build and model download, `MINERU_MODEL_SOURCE=local` |

## D. Replacement inventory

**Confirmed changes whatever the engine choice** (from earlier rounds):
- `domain/pipeline/value-filter.ts` (400-word cap, DF-09): REMOVE.
- `use-cases/link-keys.ts` (dead, DF-15): REMOVE after a knip check.
- `domain/media-links.ts:71-78` (unbounded `between`, DF-07): replace.

**Replaceable by an engine** (hypothesis until screening stage 2 passes):
- `adapters/stext.ts` `parseStext`
- `domain/lines.ts` (`groupLines`/`toLine`), `domain/columns.ts`
- `detection/lines/{layout,page-lines,read-lines}.ts`
- `domain/running-lines.ts`
- `adapters/pipeline-units.ts` (units, frames, filler)
- `adapters/page-regions.ts`, `domain/media-regions.ts`
- `domain/pipeline/{filler,image-class,picture-lines,virtual-text,sheet-layout}.ts`
- the survey parts of `domain/document-map/{survey-signals,sampling}.ts`
- `use-cases/detection-compat.ts`

**Kept:**
- `adapters/{run-tool,raster,png-encode,crops,question-crops}.ts`: renders and crops of the engine's figure and table boxes at native resolution.
- `readers.ts` Tesseract scan path: unless the engine's OCR measures better.
- The queue, worker and checkpoints in `read-pages.ts`: what is stored changes.
- Persistence, triage after save, and the whole study side.

**Not replaced by any engine:** the semantic layer.
- Roles, boundaries and numbering: `detection/roles/*`.
- Linking: `detection/link/*`.
- Checks and readiness.

Engine labels (header/footer, section header, caption, list item, table) simplify this layer; they do not perform it.

**Its fate (REPAIR on clean input vs REBUILD) is decided at evaluation stage 4.**

## E. Smallest credible evaluation procedure [P]

**Where it runs:**
- An isolated transient unit: `systemd-run --scope -p MemoryMax=8G -p MemorySwapMax=0 -p CPUQuota=400%`, or a container with `--memory=8g --memory-swap=8g --cpus=4`.
- Never the production server or its Docker host.
- Network on only for the one-time pinned install and model download, then offline (`DOCLING_ARTIFACTS_PATH`, `MINERU_MODEL_SOURCE=local`).
- **Blocker:** this Remote project container has **6 vCPU and 4 GiB RAM** [V, `nproc`/`free`], so the 8 GiB limit cannot be tested here. The owner must provide an environment (see H).

**Pinned versions:**
- docling 2.159.1 with the docling-serve 1.43.0 CPU image (by digest)
- mineru 4.4.6, basic tier, ONNX
- docling.rs 2.114.0 (resource-only, optional)

**Sources** (private, under `.data/eval/`, deleted within 7 days of the run):
- `.data/acceptance/files/PREP 2022 sample.pdf` [V present]
- the PREP 2024 Endocrine & Reproductive PDF (**not present locally**)
- `Allergy scan sample.pdf` for the OCR case [V present]
- one synthetic Arabic/RTL fixture from `tests/support/pdf-fixtures.ts`

**Stages:**

| Stage | Content | Effort |
| --- | --- | --- |
| 1 | Documentation and contract feasibility | **Done** (this document) |
| 2 | Physical screening of **16 pages**, every engine, the same pages (list below) | ~½–1 day of agent work |
| 3 | Resource run: each surviving engine on both whole books under the 8 GiB limit | hours of machine time |
| 4 | L2 adapter for **one** surviving engine in a dev-only harness; the existing detection and the fidelity scorer (WP03-T01) on PREP 2022 and 2024 truth (WP02-T02/T03) vs the current core | M |
| 5 | End-to-end comparison of the surviving candidate vs the current core; decision L2 or L3 | S |
| 6 | Sealed holdout (D10) before adoption | as WP19-T02 |

**The 16 screening pages:**
- PREP 2024: p14 and p44 (incidents), one explanation-overrun page, one table page, one figure page.
- PREP 2022: p1 (cover), p70, p80, p128, p159, p194 (scrambled tables), one running-header/logo page, one figure page.
- One scanned page.
- One RTL page.

**Measurements:**
- **Cold start:** load time and peak RSS at initialisation (cgroup `memory.peak`).
- **Per page:** seconds per page and peak RSS while processing.
- **Disk:** temporary disk and model disk.
- **Output:** JSON size.
- **Scaling:** memory growth from 16 pages to a whole book.
- **Under the limit:** behaviour with page windows (`page_range` / `MINERU_PROCESSING_WINDOW_SIZE`) and at the limit (OOM or graceful).
- **Physical checks against the rendered page** (visual truth, not engine agreement):
  - word order inside lines and table cells;
  - each critical token exact (decimals, units, signs, negations, ranges);
  - table cell relationships (row × column);
  - reading order never crossing columns;
  - headers, footers and logos labelled as furniture;
  - figures extracted at native resolution with correct boxes;
  - sub/superscripts kept.

**Stop rules (eliminate the engine or configuration at once):**
- any critical-token change on a native-text page;
- known scrambled tables wrong on more than 1 of the 5 table pages;
- reading order crossing columns on a two-column page;
- peak RSS above 6 GiB on a whole book with windowing on, or a crash at the 8 GiB limit;
- median above 30 s per page on 4 vCPU for text pages (a 300-page book would take more than about 2.5 h);
- a licence condition the owner rejects;
- needing a GPU.

**Not part of this evaluation:**
- no external AI requests (the 30-request pilot stays separate);
- no production data;
- no change to QBank code outside the dev-only harness in stage 4.

## F. Recommended order [P]

1. **Docling first.**
   - Cleanest licences (MIT, Apache/CDLA models).
   - Richest lossless structure for QBank's needs: item provenance with bbox and charspan, table cells with spans, furniture labels, sub/superscript.
   - Official REST image.
   - LF governance.
   - Main risk: memory (6.16 GB peak in 2024 with docling-parse). Stage 3 must measure it, including the pypdfium backend and page windows.
2. **MinerU basic second.** Screened on the same 16 pages in stage 2, because it is cheap once installed and its 2 GB minimum fits the budget better. Against it:
   - schema changed twice this year;
   - no line level;
   - undocumented bbox units and table spans;
   - Docker images lag;
   - attribution duty if QBank is offered to third parties.
3. **docling.rs**: resource-only measurement, and only after its model licences are confirmed. It could become a drop-in replacement behind the same adapter if Docling's memory fails.
4. **Repair existing**: the fallback if every engine is eliminated. WP06 then proceeds as written.

## G. Impact on planning documents [V edits made]

- **`COMPONENTS.md`:**
  - INTEGRATE category added.
  - C03–C06, C09 (physical part) and C12 marked *pending architecture evaluation*.
  - C07, C08, C10 and C11 rescoped to "on engine output; REPAIR vs REBUILD decided at stage 4".
- **`TASKS.md`:**
  - WP05-T01..T03 and WP06-T01..T05 → **PENDING-EVAL**. If an engine is adopted, WP06 shrinks to one adapter task plus the second-engine critical-token check (WP06-T05), whose value is re-assessed.
  - WP07–WP09 and WP10-T02 → **PENDING-EVAL** (scope depends on L2 vs L3).
  - New evaluation tasks **EV-T01..EV-T05** (stages 2–6 above).
- **Opportunity B** (MCQ interface, a later round): WP12–WP14 and COMPONENTS C19–C22 marked *pending MCQ-interface evaluation*. No research done.
- **Unchanged:**
  - REQUIREMENTS, DEFECTS, ACCEPTANCE (the engine is held to G2 and D7 like any code);
  - WP00–WP04, WP15–WP20;
  - MASTER_PLAN, not rewritten, per instruction.

## H. Blockers and owner approvals before evaluation

1. **PREP 2024 original (time-sensitive).**
   - Originals are purged 7 days after their import ends [V `run-import.ts`, default 7], except after a `partial_failure` [V].
   - Production was deployed 2026-12-18 15:36 UTC. If the book was imported on that release, its original expires **no earlier than about 2026-12-25**. If it was imported earlier, it may already be gone [U: import date unknown].
   - Backups keep 7 daily and 4 weekly archives, which may extend availability by up to about 4 weeks [V policy, U contents].
   - **Fastest unblock:** the owner supplies their own copy of the PDF. Otherwise, approve WP01-T02 (the read-only preservation script, A2) **before about 2026-12-24**.
2. **Evaluation environment:** an isolated machine or VM with 8 GiB RAM and 4 vCPU that does not share memory pressure with production. The owner allocates it; this round allocates nothing.
3. **Approval to install** pinned packages and images and download model weights there (one-time network access), then run offline.
4. **Approval to use** the PREP 2022 and 2024 PDFs and the scan sample for evaluation (private, deleted within 7 days).
5. **Truth for the 16 pages:** produced during stage 2 by visual checking (the WP02-T01 format). The full-book truth (WP02-T02/T03) is needed before stage 4.
6. **MinerU licence:** if MinerU survives, the owner accepts the attribution condition.

**Exact next proposed action (for approval):** EV-T01. Prepare the isolated 8 GiB / 4 vCPU environment the owner designates. Install docling-serve 1.43.0 (CPU image, pinned digest) and mineru 4.4.6 (basic tier), with their models, using one-time network access. Then run stage 2 on the 16 pages, offline.
