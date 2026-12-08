---
name: oss-skills-dogfooding
description: Dogfoods the 16-repository (230-capsule) Open-Source SKILL.md Commons (DBRAIN-OSS-SKILLS-COMMONS-v1.0) across Vast.Farm's Rust Axum/WASM backend and Vite/React 18 + DIG Network dApp. Enforces Ring-0 GUARD pre-mutation checklist locks (obra/superpowers & addyosmani/web-quality-skills), surgical dbrain grep -> read recall, Deep-Module complexity ceilings (mattpocock/skills), <= 350 KiB Vite chunks + self-contained /dApp/index.html capsules, 0-hex semantic CSS design tokens, SplitMix64 & pass^k statistical reliability (trailofbits/skills), zero-drift llms.txt GEO discovery, and Mode A Clear-Signed upstream OSS PR contributions.
---

# Open-Source `SKILL.md` Commons Dogfooding (`DBRAIN-OSS-SKILLS-COMMONS-v1.0`)

Vast.Farm actively dogfoods the 16 Chia DataLayer-notarized open-source skill repositories (`230` `.dig` capsules, `OPEN_BY_CITATION`, `0.000 $DIG` base recall + `500` bps `chia-dao-v1` `dao_escrow` maintainer royalties) synchronized across `dbrain.to v3.38.1`, `dolfactory.to v1.14.0`, and `dthalamus.to v1.26.0`.

## 1. Pre-Mutation Ring-0 Checklist Lock (`obra/superpowers` & `EveryInc/compound-engineering-plugin`)

Before modifying multi-file Rust consensus/gateway code or React views:
1. Lock an immutable Ring-0 pre-mutation checklist via `dthalamus_lock_checklist` (`ServerName: "dthalamus"` or `POST /api/dthalamus/guard/checklist`):
   - **Backend / Protocol / Consensus**: `presetCapsuleId: "CAP-OSS-OBRA-3A31C5E5A93E"` (`obra/superpowers` TDD & verification-before-completion: root-cause trace, zero test deletion/weakening, fresh `cargo test` + `clippy` + `vitest` output).
   - **Frontend / Bundle / Design System**: `presetCapsuleId: "CAP-OSS-ADDYOSMA-09862D41844F"` (`addyosmani/web-quality-skills`: `<= 350 KiB` production chunks, semantic CSS design tokens with `0` hardcoded `#hex` literals, WCAG AA keyboard/focus/contrast parity).
2. After running verification suites, grade every check against concrete execution traces via `dthalamus_grade_checklist`.

## 2. Surgical Zero-Bloat Recall (`dbrain v3.38.1` + `dolfactory v1.14.0`)

Never dump entire multi-file skill repositories into Turn-1 system prompts:
1. **Line-Addressed Search (`RETRIEVED`)**: Search capsules with `dbrain_grep` (`GET|POST /api/dbrain/grep`, bounded `<= 256`-char ReDoS-safe pattern, `contextLines <= 3`).
2. **Surgical Slice Read (`RETRIEVED -> REFERENCED`)**: Read only the exact lines needed via `dbrain_read` (`GET|POST /api/dbrain/read`, `startLine`..`endLine`, max `250` lines), which automatically upgrades citation provenance from bystander `RETRIEVED` (`0` mojos) to royalty-eligible `REFERENCED`.
3. **Two-Tier `SEP-2640` Manifests**: Serve concise wrapper `skill://capsules/{id}/SKILL.md` descriptors on discovery and fetch verbatim upstream markdown via `skill://capsules/{id}/references/upstream-SKILL.md` only on demand.
4. **Pre-Thalamic Screening (`OR-001..OR-013`)**: Screen external payloads and `WORKING_FOLD_SUMMARY` blocks (`OR-009` taint-laundering & confusable homoglyph skeleton guard) via `dolfactory_sniff` (`GET|POST /api/dolfactory/sniff`).

## 3. Deep Modules & Complexity Ceilings (`mattpocock/skills` & `garrytan/gstack`)

Prefer **Deep Modules** (narrow, well-typed public interface hiding rich domain invariants) over 3,000-line shallow monoliths:
- Every Rust source file under `rust/vast-core/src/` and `rust/vast-gateway/src/` and every React view under `resources/js/views/` MUST stay `<= 2,250` lines (enforced by `npm run validate:arch`).
- Keep Sovereign 4-Organ OSS Commons primitives isolated in `rust/vast-core/src/sovereign_oss.rs`, Axum handlers in `rust/vast-gateway/src/sovereign_routes.rs`, and interactive UI panels in `resources/js/Components/SovereignStackWorkbench.jsx` and `resources/js/Components/DualLoopAgentArchitectureSvg.jsx`.

## 4. `0`-Hex Semantic Tokens & `<= 350 KiB` Dual-Target Builds (`addyosmani/web-quality-skills`, `pbakaus/impeccable`, `shadcn/ui`)

1. **Semantic CSS Custom Properties (`0` Hardcoded `#hex` in Views)**:
   - All palette and surface hex literals live exclusively in `resources/css/design-tokens.css` (with `:where([data-vast-theme="plasma"|"void"])` low-specificity overrides) and are referenced in JS/SVG via `VAST_UI_TOKENS` (`resources/js/lib/designTokens.js`).
   - `V3App.jsx`, `resources/js/views/*.jsx`, `resources/js/Components/modern/*.jsx`, `DualLoopAgentArchitectureSvg.jsx`, and `SovereignStackWorkbench.jsx` MUST contain `0` hardcoded 3/4/6/8-digit CSS `#hex` color literals.
2. **Dual-Target Bundle Budget**:
   - Web SPA (`dist/assets/*.js`): Acyclic `manualChunks` in `vite.config.js` (`vendor`, `vast-core`, `vast-ui-primitives`, `vast-sovereign-agents`, `vast-pool-views`) keeps every chunk `<= 350 KiB` while preserving synchronous tab transitions.
   - Air-Gapped DIG Capsule (`dApp/index.html`): `scripts/build-dapp.mjs` compiles an isolated `inlineDynamicImports: true` bundle in `.tmp/dapp-inline` so `/dApp/index.html` has `0` relative `./` chunk imports and works offline over `dig://` and `file://`.

## 5. Statistical Reliability, Security & GEO (`trailofbits/skills`, `affaan-m/everything-claude-code`, `coreyhaines31/marketingskills`)

1. **Property Fuzzing & `pass^k` Reliability**:
   - Maintain deterministic SplitMix64 property tests (`rust/vast-core/src/sovereign_oss.rs`) across Merkle/royalty conservation and `evaluate_pass_at_k_and_pass_hat_k` (`pass^k = (c/n)^k` multi-trial reliability + `AUTOIMMUNE_BENIGN_VETO` false-positive quarantine check).
2. **Network, Rate-Limit & Post-Quantum Hardening**:
   - Canonicalize IPv6 `/128` rotations into `/64` prefixes and `::ffff:` into IPv4 in `AppState::canonicalize_rate_limit_ip`.
   - Block `0x` hex-encoded IPv4 literals and Chia daemon port `:55400` in `validate_external_endpoint`, and reject reused post-quantum `dao_shrincs_member` leaf indices (`SHRINCS_STATEFUL_LEAF_REUSE_DETECTED`).
3. **GEO Discovery & Safe Upstream OSS PRs**:
   - Keep `public/llms.txt` and `public/llms-full.txt` in lockstep (`npm run llms:check`).
   - Route any upstream contribution to the 16 OSS skill repos through `POST /api/dthalamus/oss/pr-gate` (`DBRAIN-OSS-UPSTREAM-PR-v1.0`): 2-layer DLP (`private_paths`, `proprietary_identifiers`, `chia_private_material`) + Mode A Tier-2 Clear-Signing (`-32044` `ur:chia-clear-sign/v1`).

## 6. Deterministic Validation Command

Run the full dogfooding + NoMoreSlop gate before shipping:

```bash
npm run build
npm test
cargo test --manifest-path rust/Cargo.toml
cargo clippy --manifest-path rust/Cargo.toml --all-targets -- -D warnings
npm run slop:check
```
