# Task specs: WP19–WP20 (integration, acceptance, release; once per train)

Trains (MASTER_PLAN §5): R0 safety · R1 study · R2 platform · R3 retention · R4 import core.
Defaults: risk high · capability: coordinator; independent reviewer for WP19-T04 · approvals as listed.

#### WP19-T01 Integrated regression G1–G7
- On `develop` after merging the train's tasks in dependency order: `G check --full` once; G2 when the train touches import or rendering; G3 for touched SC rows; G4 baselines; G5 matrix; G6 baselines; G7 for R3. Evidence: one report per train.

#### WP19-T02 Holdout run (R4 only)
- Unseal the holdout (agents read it only now); run G2; if it fails, the failing book becomes regression material and the owner seals a replacement (D10); fixes go back to WP06–WP09; then repeat with the new holdout.

#### WP19-T03 Full product journey on real content
- The 26 steps of ACCEPTANCE §9 on a non-production instance with real owner content; each pass/fail recorded.

#### WP19-T04 Independent review
- `boundary-review` skill on the train's diff against `main`: authorization, data loss, contract drift, duplicated logic, Genesis limits. Findings fixed or recorded.

#### WP19-T05 Release candidate freeze
- Record the `develop` commit, fingerprint, evidence links and known limitations in `STATE.md`.

#### WP20-T01 Backup verification before release
- ACCEPTANCE §12 steps 1–2 on production status; a fresh backup taken right before deployment.

#### WP20-T02 Owner acceptance (G8) — **Approval A13a**
- Owner runs the checklist items relevant to the train on the candidate; signs in `STATE.md`.

#### WP20-T03 Merge and deploy — **Approval A13**
- Ask «هل ندمج develop في main؟»; on the owner's word merge `develop` → `main` (DEC-37, DEC-44); Coolify deploys; record deployment id.

#### WP20-T04 Production verification
- ACCEPTANCE §10; any failure → rollback per ACCEPTANCE §13 and a defect row.

#### WP20-T05 Post-release cleanup
- Remove finished worktrees and merged task branches (owner approval for branch deletion); delete temporary evidence whose deadline passed (A3); confirm no dev-only harness reached `main`.
