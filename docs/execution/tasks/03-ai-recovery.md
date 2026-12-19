# Task specs: WP10–WP11 (AI auditor and pilot, reread and recovery)

## WP10 AI architecture and bounded pilot (D9)
Defaults: risk medium (privacy, fabrication) · rollback: capability stays off by default · CG-AI ·
capability: strong reasoning for T02 · **runtime AI requests allowed: 0** until A9.

#### WP10-T01 Verify the AI inventory and per-dispatch accounting
- **Req:** AI-01, AI-03, AI-05 · **Defects:** DF-14, DF-15. **Reuse:** `permittedAi`, `QBANK_AI_DISPATCH_CAP`, `QBANK_AI_DISPATCH_LEDGER`, `step-cache.ts`.
- **Steps:** table of every capability (map, OCR correction, roles, answer find, verify, explanation, classification, media, duplicates): caller, input, output, model approval, default, dead or live; confirm retries, failures and fallbacks each count one dispatch; confirm step cache keys include the owner (no cross-user reuse).
- **Tests:** ✗ a retried request increments the ledger twice; ✗ a cache entry from account A is not served to B.
- **Accept:** inventory in evidence; dead items queued for WP09-T05.

#### WP10-T02 ★ AI structure proposals by element id (off by default)
- **Req:** AI-02. Four roles on the new contract: document survey, representative layout, independent audit of accepted questions (risk-weighted + random sample, not triggered by local doubt), targeted ambiguity. Input: compact element lists (id, box, text) plus page image only when needed; output: regions/relations/conflicts by id. Validator rejects unknown ids; no question text is taken from AI. Reconciliation: agreement = supporting evidence; disagreement → deterministic checks; unresolved → hold.
- **Tests:** fake provider returns a proposal with an unknown id → rejected; ✗ a proposal containing new text is rejected; default config sends 0 requests.

#### WP10-T03 Pilot protocol and privacy review
- Request plan (≤ 30, counting every dispatch): 2 document surveys, 8 page maps, 4 audits (2 known-bad, 2 good, unlabelled), 4 ambiguity, 6 reproducibility, 4 stronger-model, 2 reserve. Named provider and model (the owner's subscription; DEC-30/35 boundaries), isolated local instance, `QBANK_AI_DISPATCH_CAP=30`, ledger on. Pages from WP02-T04 only, never holdout. Stop rules: fabricated text; > 25% schema-invalid after 8; page maps no better than local; cap reached. Adoption criteria: audit flags both bad pages with ≤ 1 false alarm; boundaries right on ≥ 7/8; table cells right on all table pages; zero fabrication. Data minimization: page images only for the 8 pages; no account data.

#### WP10-T04 Run the pilot — **Approval A9**
- Execute exactly the protocol; record requests, tokens, latency, schema-valid rate, accuracy, review load. The cap is never reset. **Accept:** report with ADOPT / NO-ADOPTION recommendation.

#### WP10-T05 Adoption decision — **Approval A9b**
- Owner decides. ADOPT → enable chosen roles as opt-in capabilities (still off by default) with tests; NO-ADOPTION → roles stay disabled, report kept. Production AI policy unchanged otherwise.

## WP11 Safe reread, repair and recovery
Defaults: risk high (existing questions) · rollback: batch undo; reread writes go through `reread-aside` · CG-WRITES · capability: careful.

#### WP11-T01 Reread matching by location and content
- **Req:** REC-02, RDY-05 · **Defects:** DF-11. Match old ↔ new by source pages + region content hash + option set, then printed number as a hint only; manual corrections, accepted answers and versions never overwritten; a changed reading goes to `reimport_text` for owner review (existing path).
- **Tests:** repeated printed numbers; ✗ an inferred number never decides a match.

#### WP11-T02 Unmatched and expired-original handling
- **Req:** REC-02, REC-03. An unmatched previous question gets a review reason (not ready, not deleted); contradictory evidence recorded; an expired original → hold with "source needed" and a re-upload flow that matches by source sha256. ✗ a stale ready question cannot survive a reread that contradicts it.

#### WP11-T03 Verify the six operations stay distinct
- **Req:** REC-01. Retry, reread, recheck saved content, re-assemble, enhance, reclassify: one integration test each proving which tables change; OCR and AI outside write transactions (short transactions).

#### WP11-T04 Production re-screening — **Approvals A11 (status batch), A10 (decorative media)**
- After R4 is in production: re-run the new core read-only over sources whose originals still exist (≤ 7 days) and over saved questions' text for integrity checks; dry-run report (would hold / would release / decorative media to drop from study); apply via the WP04-T03 batch tool. Sources whose originals expired: report only; owner may re-upload.
