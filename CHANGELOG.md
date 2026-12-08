# Changelog

All notable changes to **Vast.Farm** are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres strictly to [Semantic Versioning 2.0.0](https://semver.org/spec/v2.0.0.html).

## [3.7.0] - 2026-12-08

### Added
- **MCP 2.0 (`SEP-2640`) One-Click Farmer Onboarding & 4-Mode Autonomy Governance (`autonomic_heal.rs`, `autonomic_routes.rs`, `autonomic_db.rs`, `autonomicHeal.js`, `AutonomicOnboardingModal.jsx`)**:
  - Added 4 explicit farmer autonomy modes (`AUTONOMIC_DISABLED` default, `ADVISORY_COPILOT`, `PRIVATE_CONSUME_ONLY`, `COLLECTIVE_AUTONOMIC_EARN`), single-use 300s opt-in challenges (`GET /api/agents/autonomy-challenge` -> `POST|PUT /api/agents/autonomy-policy`), constant-time HMAC-SHA256 `vast_lease_v1` leases, and 1-click `vast-farmer-mcp.json` + Ring-0 `dthalamus.toml` contract generation (`GET|POST /api/agents/bootstrap-bundle`).
  - Expanded SHA-256-pinned `SEP-2640` skills to `9` (`vast-one-click-onboarding`, `vast-harvester-autoheal`, `vast-vardiff-autopilot`, `vast-bag-autopilot`), expanded `POST /api/mcp` tools to `16` (`vast_set_autonomy_policy`, `vast_generate_farmer_bundle`, `vast_match_autoheal_recipe`, `vast_report_autoheal_outcome`), added `GET /api/stream?channel=morphic` NDJSON Morphic Pulse streaming, and added the 1-Click setup/kill-switch modal on `/farmer` plus Tab `05 // Autonomic Auto-Heal & Morphic Pulse` on `/agents`.
- **Zero-Dependency Node 22 Farmer Sidecar (`scripts/vast-medic.mjs`, `GET /vast-medic.mjs`, `/dApp/vast-medic.mjs`)**:
  - Added a zero-npm-dependency Node 22 built-in-only farmer diagnostic & Tier-1 auto-heal sidecar (`--once`, `--stdio` MCP 2.0 server, and `--disable` local Kill Switch), SHA-256 pinned inside `dApp/dig.json`.

### Security
- **Hard Opt-Out Default, `O(1)` Lease Epoch Kill Switch & 12-Vector Zero-Exploit Hardening (`autonomic_heal.rs`, `autonomic_routes.rs`, `vast-medic.mjs`)**:
  - Every PlotNFT defaults to `AUTONOMIC_DISABLED` (`0` leases, `0` Morphic listeners, `0` autonomous actions); `POST /api/agents/autonomy-kill-switch` and `node vast-medic.mjs --disable` increment `lease_epoch` in `O(1)` (mirrored into Chia DataLayer Merkle key `autonomy/<launcher_id>`), shred local `lease.token`, restore `.vast-medic.bak`, and fail closed (`HTTP 403` / JSON-RPC `-32043 AUTONOMIC_DISABLED_BY_FARMER`).
  - Enforced Proof-of-Space + distinct `/24` IPv4 / `/64` IPv6 HMAC-hashed subnet canary promotion (`>= 2` PoS farms across `>= 2` distinct subnets, `pass^5 >= 0.80`, `0` rollbacks), compile-time `8`-verb zero-shell `AutoHealActuator`, `fs.realpathSync` leaf/parent-symlink & `0o022` writable-binary rejection (`execFile(..., { shell: false })`), no-symlink `0o600` integer-only `harvester:` YAML line mutation, `<= 32 KiB` prototype-pollution/custody-key JSON guards, zero-fee `G2_INFINITY_SIGNATURE` keyless `Secure-The-Bag` verification (`-32044` hold on fee/signed spends), and `OR-005`/`OR-013` outbound PII scrubbing.

## [3.6.0] - 2026-12-08

### Added
- **4-Organ Sovereign Stack Lockstep (`dolfactory v1.14.0`, `dthalamus v1.26.0`, `dbrain v3.38.1`, `liquidi.sh`)**:
  - **Ring `-1` `dolfactory` (`DOLFACTORY-CN1-v1.14`)**: Upgraded `sovereign_stack.rs` and `vastCore.js` with NFKC/zero-width/homoglyph confusable skeleton folding, full `13`-receptor `OR-001..OR-013` coverage (including `OR-006..008`, `OR-009` `WORKING_FOLD_SUMMARY` taint-laundering & test-skip guard, and `OR-010`), stateless `ephemeral-*` glomerular session isolation, `OR-SPEC-01..08` child-over-parent domain classification, `vno-route-auth-v2` dual-hour epoch MACs, and ReDoS-safe receptor grep (`GET|POST /api/dolfactory/grep`).
  - **Ring `0` `dthalamus` (`DTHALAMUS-RING0-v1.26`)**: Added `DTHALAMUS-GUARD-v1.6` immutable preset checklist locking & grading (`CAP-OSS-OBRA-*` & `CAP-OSS-ADDYOSMA-*`, `GET|POST /api/dthalamus/guard/checklist`), `DBRAIN-OSS-UPSTREAM-PR-v1.0` 2-layer outbound DLP + Mode A/B/C Clear-Sign (`-32044` `ur:chia-clear-sign/v1`) PR gate (`POST /api/dthalamus/oss/pr-gate`), and post-quantum `dao_shrincs_member` leaf-index reuse verification (`POST /api/dthalamus/shrincs/verify`).
  - **Ring `1` `dbrain` & Ring `3` `liquidi.sh`**: Added the 16-repository / `230`-capsule `DBRAIN-OSS-SKILLS-COMMONS-v1.0` catalog (`GET /api/dbrain/oss/commons`, canonical store ranking, curried `chia-dao-v1 v1.1.0` `dao_escrow` maintainer puzzle hashes), surgical line-addressed `GET|POST /api/dbrain/grep` (`RETRIEVED`, `0` mojos) -> `GET|POST /api/dbrain/read` (`1:1` line parity upgrading `RETRIEVED -> REFERENCED`), `pass@k` vs `pass^k` reliability + `AUTOIMMUNE_BENIGN_VETO` (`POST /api/dbrain/eval/pass-hat-k`), Two-Tier `SEP-2640` `SKILL.md` + `references/upstream-SKILL.md`, bounded `1..=16` JSON-RPC batching on `POST /api/mcp`, and `OPEN_BY_CITATION` `price-dig:0` (`0.000 $DIG` + `500` bps royalties).
- **Open-Source `SKILL.md` Commons Dogfooding, `0`-Hex Design Tokens & Dual-Target `<= 350 KiB` Builds**:
  - Added `.agent/skills/oss-skills-dogfooding/SKILL.md`, `scripts/validate-architecture.mjs` (`npm run validate:arch`, wired into `no-more-slop.sh` `[6/6]`), `resources/css/design-tokens.css` (`:where([data-vast-theme])` reactivity), and `resources/js/lib/designTokens.js` (`0` hardcoded CSS `#hex` literals across `V3App.jsx`, all `7` views, and modern UI primitives).
  - Extracted Deep Modules (`sovereign_oss.rs`, `sovereign_routes.rs`, `SovereignStackWorkbench.jsx`, `DualLoopAgentArchitectureSvg.jsx`), split web SPA bundles in `vite.config.js` into `6` acyclic synchronous chunks (`29.4 kB..153.6 kB`, all `<= 350 KiB`), and updated `scripts/build-dapp.mjs` to compile an isolated single-module `inlineDynamicImports: true` bundle for air-gapped `/dApp/index.html`.

### Security
- **IPv6 `/64` Rate-Limit Canonicalization & Expanded SSRF Guards (`state.rs`, `consensus.rs`, `vastCore.js`)**: Collapsed IPv6 `/128` rotations into `/64` prefixes and `::ffff:` into IPv4 for `MutationRateLimiter` buckets, charged rate-limit tokens per MCP JSON-RPC batch item, and blocked `0x` hex/integer IPv4 bypasses, IPv4-mapped IPv6, and external Chia daemon port `:55400`.

## [3.5.0] - 2026-12-01

### Added
- **OpenMetrics HPA, Decentralized `/dApp` DIG Capsule Telemetry, Grafana Dashboards & KEDA `ScaledObject`**: Added Prometheus/OpenMetrics autoscaling series on `GET /metrics`, KEDA `ScaledObject` manifest support, and dual Grafana dashboards (`vast-01-chia-pool-overview.json` & `vast-02-decentralized-dapp-dig.json`).

## [3.4.1] - 2026-11-29

### Fixed
- **Sub-5ms `dbrain-web` In-Cluster Health Probe & `4.8s` MCP Recall Timeout (`state.rs`, `vast-deployer/SKILL.md`)**: Switched `fetch_dbrain_stores_summary` from `dbrain_bootstrap` (~3.5s across 2,200+ capsules, which exceeded the 1.8s probe timeout) to `GET /api/health` on `dbrain-web.dbrain.svc.cluster.local` (`< 5 ms`, `< 2 KB`) and raised the `call_dbrain_mcp` timeout to `4.8s` so all 4 Sovereign Stack organs (`dolfactory`, `dthalamus`, `dbrain`, and `liquidi.sh`) report live cluster reachability and `dbrain_recall`/`dbrain_remember` complete without false timeouts.

## [3.4.0] - 2026-11-29

### Added
- **Ring `-1` `dolfactory` Pre-Thalamic CN-I Sniffer & VNO Guard (`sovereign_stack.rs`, `protocol.rs`, `vastCore.js`, `AgentSwarmView.jsx`)**: Integrated `dolfactory.to v1.9.0` (`@dolfactory/core v1.8.0`) `OR-001..OR-013` receptor screening (`OR-001` prompt override, `OR-002` provenance spoof, `OR-003` `$DIG` CAT2 `10^12` scaling hallucination, `OR-004` IMDS/Chia daemon SSRF, `OR-005` retronasal secret spit-out, `OR-012` `SEP-2640` Trojan skill hooks, and `OR-013` visibility/TEE downgrade), `4,096 B` (`4 KiB`) `DBRAIN-SEALED-RATCHET-v1.0` sealed-envelope fast-path exemption, `OR-SPEC` domain-odor specialization tagging, constant-time `HMAC-SHA256` VNO Poisson chaff verification (`POST /api/dolfactory/vno/verify`), and inline `HTTP 422` quarantine on `/api/dbrain/remember`, `/api/agents/register`, and MCP `vast_dbrain_remember`.
- **Ring `0` `dthalamus` Sealed Egress, Multi-Gateway Singleton Split-View Quorum & 3-Stage Provenance (`sovereign_stack.rs`, `state.rs`, `protocol.rs`, `lib.rs`)**: Integrated `dthalamus.to v1.17.0` (`@dthalamus/core v1.12.0`) `SEALED_BY_DEFAULT` wire policy (`X-Dbrain-Wire-Policy: SEALED_BY_DEFAULT`, `x-dbrain-sealed-sender: 1`, and outbound URL query-parameter stripping), Multi-Gateway Chia DataLayer Singleton (`singleton_top_layer_v1_1` odd-mojo) Split-View Quorum verification (`GET|POST /api/dthalamus/quorum/verify`) emitting SHA-256 `GATEWAY_SPLIT_VIEW_QUARANTINED` fraud receipts when any mirror diverges, and `RETRIEVED -> REFERENCED -> EXECUTED` episode provenance grading with Biba `modality = "proposed"` clamping (`POST /api/dthalamus/provenance/grade`).
- **Ring `1` `dbrain.to` Dual-Mode `SEP-2640` Skills over MCP (`mcp.rs`, `protocol.rs`, `DataLayerHubView.jsx`)**: Upgraded `POST /api/mcp` with multi-revision negotiation (`2024-11-05`, `2025-03-26`, `2026-07-28`), `204 No Content` notifications, `server/discover`, `io.modelcontextprotocol/skills` (`skills/list`, `skills/get`, `resources/directory/read`), `5` `sha256`-pinned pool & stack `SKILL.md` playbooks (`GET /api/dbrain/mcp/skills`), unlisted on-demand `skill://capsules/{id}/SKILL.md` procedural capsule synthesis (uniform JSON-RPC `-32602` with zero enumeration oracles), and 2 new MCP tools (`vast_sovereign_stack_audit` & `vast_liquidish_autoprice` — 12 tools total).
- **Ring `3` `liquidi.sh` `$DIG` CAT2 Auto-Pricing, `>= REFERENCED` Royalty Floor & Live K8s Federation (`dbrain.rs`, `sovereign_stack.rs`, `state.rs`, `02-configmap.yaml`, `AgentSwarmView.jsx`)**: Added `DBRAIN-AUTOPRICE-v1.0` 4-class `$DIG` CAT2 (`1 $DIG = 1,000 mojos`, `10^3` precision) Proof-of-Derivation auto-pricing (`GET|POST /api/liquidish/pricing/auto`), `9` non-tokenizable Ring-0/anti-surveillance boundaries, `>= REFERENCED` Citation-DAG royalty gating (`RETRIEVED` bystanders receive `0` mojos), background health probes for `dolfactory-web`, `dthalamus-web`, `dbrain-web`, and `liquidish-web` (`Host: shi.liquidi.sh`), OpenMetrics SOC counters on `GET /metrics`, and interactive Tab `04 // Sovereign Stack Guardrails` on `/agents`.

## [3.3.8] - 2026-11-28

### Added
- **NoMoreSlop Dual-Layer Pre-Ship Quality Gate (`.agent/skills/no-more-slop-gate/SKILL.md`, `no-more-slop.sh`, `AGENTS.md`, `.fallowrc.json`, `knip.json`)**: Integrated automated Layer-1 anti-slop scanners (`impeccable detect --json`, `fallow dead-code`, `knip --no-progress`, `jscpd --min-lines 12 --min-tokens 90`, and `.env` Git tracking hygiene) plus DID-gated `no-more-slop-report.{md,json}` reporting in `/api/reports` and `/api/admin/reports`.
- **Default-ON Per-IP Mutation & MCP Rate Limiting + OpenMetrics (`state.rs`, `lib.rs`, `protocol.rs`, `02-configmap.yaml`, `10-deployment-web.yaml`)**: Added `MutationRateLimiter` enforcing `HMAC-SHA256` per-IP rate buckets (`300/min` default + `30/min` `admin-verify` anti-brute-force bucket, `HTTP 429` + `Retry-After: 60`, `10,000`-bucket O(1) FIFO eviction, `VAST_TRUST_PROXY` `X-Forwarded-For` spoof immunity, Kubernetes `startupProbe`, and `GET /metrics` `vast_http_write_blocks_total{reason="rate_limited"}`).

### Security & Cleanup
- **CSPRNG Entropy, Constant-Time MACs & SSRF Daemon Port Guards (`vastCore.js`, `state.rs`, `protocol.rs`, `consensus.rs`, `merkle.rs`)**: Replaced predictable `sha256(storeId)` WalletConnect v2 `topic`/`symKey` derivation with 256-bit `crypto.getRandomValues` entropy, replaced the static `VAST_AUTH_SECRET` fallback with 32-byte OS CSPRNG (`/dev/urandom`), upgraded Founder Admin Bearer verification to constant-time 256-bit `HmacSha256::verify_slice`, blocked external Chia daemon/RPC ports (`8555`, `8559`, `8560`, `8562`, `9256`, `9257`), and surfaced gateway `4xx`/`429` & malformed `.dig-capsule.json` errors explicitly (`marko` Rule).
- **Dead-Code & Dependency Pruning (`package.json`, `resources/js/`, `db.rs`)**: Removed retired Laravel v2 Inertia/Breeze dead pages, stale HTML coverage dumps, 9 unused dependencies, 14 internal-only module exports, and extracted `PoolDatabase::map_partial_row` (`0` clones across all 42 JS/JSX/Python/Rust files).

## [3.3.7] - 2026-11-16

### Fixed
- **Live `dbrain.to` Recall Capsule Sanitization & Compact Cards (`protocol.rs`, `db.rs`, `AgentSwarmView.jsx`, `seedCapsule.js`)**: Normalized `/api/dbrain/recall` (`pool_capsules` and live `remote_dbrain_capsules` from `dbrain-web.dbrain.svc.cluster.local`) on both the Rust gateway and React client to strip Markdown backticks, headings, Obsidian `[[wiki-links]]`, and multi-line skill procedure preambles into succinct `<=135`-character summaries with semantic `<code>` chips, and compacted the Recall & Anchor section layout.

## [3.3.6] - 2026-11-16

### Fixed
- **Site-Wide JSX Backtick Elimination & Copy Noise Reduction (`V3App.jsx`, `Pos2LabView.jsx`, `BagExplorerView.jsx`, `DataLayerHubView.jsx`, `FarmerHubView.jsx`, `DocsPortalView.jsx`, `AdminPortalView.jsx`, `AgentSwarmView.jsx`, `app.css`)**: Stripped 100% of literal Markdown backtick characters (`\``) from rendered JSX text and table rows across all 8 views (enforced via Vitest `expect(document.body.textContent).not.toContain('\`')` regression guards), condensed hero copy, chart subtitles, form hints, modals, and `/docs` handbook prose by ~50% (reducing compiled SPA & `/dApp/index.html` size by `7.4 KB`), collapsed `/docs` FAQ `<details>` items by default (`modern-web-guidance` `content-first-noise-reduction`), and added `.vast-balanced-heading` (`text-wrap: balance`) across view headings (`modern-web-guidance` `improve-text-layout-and-legibility`).

## [3.3.5] - 2026-11-15

### Added
- **Green Matrix Visualizations on `/agents` (`AgentSwarmView.jsx`, `seedCapsule.js`)**: Added 5 interactive/accessible data visualizations across `/agents`: an accessible Dual-Loop Agent Architecture SVG (`role="img"` + `<title>`/`<desc>`), a 24h Harvester Proof-Time Latency `MatrixBarChart` (`8s WARN` & `16s CRIT` thresholds), a 5-Lobe Cognitive Memory `MatrixDonutChart` + DIG Mirror & Subscriber `MatrixHorizontalBarChart`, a Partials Witnessed per Verifier Agent `MatrixHorizontalBarChart`, and a live 60 / 25 / 10 / 5 Citation-DAG Skill Royalty `MatrixDonutChart`.

### Fixed
- **JSX Backtick Cleanup & Succinct Copy on `/agents` (`AgentSwarmView.jsx`, `V3App.jsx`, `app.css`)**: Replaced all literal Markdown backtick characters (`\``) inside JSX text nodes and WalletConnect modal labels with semantic `<code>` tags or clean plain text (enforced via Vitest regression assertions), streamlined `/agents` prose by ~45%, collapsed the 4-layer `CHIP-0059` specification reference into a native `<details>` disclosure (`modern-web-guidance` `content-first-noise-reduction`), and added scoped `.vast-agent-heading` (`text-wrap: balance`) + `.vast-pretty-copy p` (`text-wrap: pretty`) rules (`modern-web-guidance` `improve-text-layout-and-legibility`).

## [3.3.4] - 2026-11-15

### Fixed
- **Header & Primary Navigation Layout (`V3App.jsx`, `app.css`)**: Placed the active `PlotNFT: 0x…` WalletConnect (`CHIP-0002`) button inline opposite the `VAST.FARM` brand row (with `PixelAvatar` and explicit `PlotNFT:` label), kept `<nav aria-label="Primary sections">` on a single non-wrapping horizontal row (`shrink-0 whitespace-nowrap`) eliminating the orphaned third row, and added `.vast-nav-item[aria-current="page"]` Forced-Colors styling (`modern-web-guidance` `navbar`).

## [3.3.3] - 2026-11-15

### Added
- **Searchable `/farmer` Directory, Instant `<search>` Lookup & Pinned Farms (`FarmerHubView.jsx`, `V3App.jsx`)**: Replaced the legacy `<select>` dropdown on `/farmer` with an accessible `<search>` PlotNFT lookup bar (by farm handle, `0x…` Launcher ID including unindexed PlotNFT previews, or Bech32m payout address), `localStorage`-persisted `★ Pinned Farms` 1-click pills, a full searchable `ModalDialog` farm directory hydrated from `/api/leaderboard`, and a 1-click `Diagnose Farm with AI Agent →` bridge (`modern-web-guidance` `forms`).
- **Farmer AI Diagnostic Copilot & External MCP Connector (`AgentSwarmView.jsx`)**: Added a plain-English 3-role guide (`Farmer Debugging Copilot`, `dbrain.to Shared Brain`, `Autonomous Pool Quorum`), a live 4-point Farm Health & PoS 2.0 Diagnostic Copilot (Harvester I/O Latency + `dbrain.to` playbook, `varDiff` cadence check, Chia 3.0 `create2` upgrade calculator, and DataLayer Merkle / `Secure-The-Bag` audit), and copyable `mcp.json` + debugging prompts for Claude Desktop, Cursor, and Antigravity.

## [3.3.2] - 2026-11-15

### Added
- **Decentralization Economics, Resilience Radar & Survival Charts (`DocsPortalView.jsx`)**: Added Tab `02 // Why DataLayer & DIG? (Charts)` to `/docs` and `/dApp/` featuring a `MatrixDualAreaChart` cost-scaling curve (`1k` → `100k` farmers: `$18`–`$64/mo` DIG P2P vs `$185`–`$14,800/mo` centralized cloud/SQL/CDN), an accessible 6-axis SVG Security & Uptime Radar, a `MatrixHorizontalBarChart` (`213x` RAM & bandwidth reduction), and a semantic Disaster & Attack Survival Matrix (`modern-web-guidance` `accessibility`).
- **Strategic Case & `xychart-beta` Graphs in Repo Docs**: Added `Why Decentralize on DataLayer & DIG Network?` graphs and comparison matrices to `README.md` and `docs/FARMER_AND_DEVELOPER_GUIDE.md`.

## [3.3.1] - 2026-11-15

### Added
- **Interactive `/docs` Portal (`DocsPortalView.jsx`)**: Upgraded `/docs` (in both hosted SPA and serverless `/dApp/` capsule) into a 4-tab Farmer & Developer Hub (`Plain-English & Visual Guide`, `DIG Endpoints & Data Storage`, `Farmer Onboarding`, and `Developer, Protocol & MCP SDK`) with accessible SVG lifecycle/storage diagrams, copyable CLI/JSON-RPC snippets, and native `<details>` FAQ accordions (`modern-web-guidance` `accordion` & `html`).
- **Farmer, DIG Network & Developer Handbook**: Replaced default boilerplate `README.md` and added `docs/FARMER_AND_DEVELOPER_GUIDE.md` plus expanded DIG Network endpoint & 3-tier DataLayer/Chia L1 storage sections in `public/llms.txt` and `public/llms-full.txt`.

## [3.3.0] - 2026-11-15

### Added
- **`chia-for-agents` Consensus & Protocol Hardening (`vast-core`, `vast-gateway`, `vastCore.js`, `coinsetRpc.js`)**:
  - New `consensus` module embedding canonical Chia consensus constants (`MAX_BLOCK_COST_CLVM = 11B`, `MAX_TX_BLOCK_COST_CLVM = 5.5B`, `MOJOS_PER_XCH = 10^12`, `SINGLETON_AMOUNT_MOJOS = 1`), standard puzzle mod hashes, confirmation depth tiers (`UNCONFIRMED` / `UNBURIED` / `STANDARD_CONFIDENCE` / `HIGH_CONFIDENCE_1H`), and `GET /api/consensus/constants`.
  - **Live L1 Frontier Ancestor Pruning**: `build_frontier_unwind_plan` (Rust/WASM) and `buildFrontierUnwindPlanClient` (JS) accept `spent_puzzle_hashes` to prune already-spent intermediate `Secure-The-Bag` nodes, compute deterministic `announcement_anchor_id` (`sha256(coin_id || "$")`), and estimate CLVM unwind cost against the `5.5B` transaction block ceiling.
  - **Opt-In Chia Layer-1 Public RPC (`Coinset`) & Companion Fee Bridge**: Session-scoped opt-in L1 RPC client (`coinsetRpc.js`) supporting `Coinset Testnet11`, `Coinset Mainnet`, and validated custom HTTPS full nodes while preserving the air-gapped `OFFLINE_CAPSULE` default, plus human-confirmed live `push_tx` broadcast and optional `CHIP-0002` WalletConnect companion congestion-fee spends (`ASSERT_COIN_ANNOUNCEMENT`).
  - **AI Agent Documentation Corpus (`/llms.txt` & `/llms-full.txt`) & MCP `2025-03-26` Resources**: Deterministic generator (`scripts/build-llms-full.mjs` with `--check` CI drift gate), SHA-256 integrity hashes in `/dig.json`, and MCP `resources/list` + `resources/read` (`vast://guide/pooling-v2`, `vast://guide/secure-the-bag`, `vast://consensus/constants`, `vast://security/agent-guardrails`).

### Changed
- **Exact 64-Bit Mojo Fidelity Above `Number.MAX_SAFE_INTEGER`**: Added `amount_mojos_str` / `total_amount_mojos_str` / `target_amount_mojos_str` across Rust & JS engines, pure `BigInt` `formatMojosToXch`, and `serializeSpendBundleJson` emitting exact unquoted `uint64` literals on the wire.
- **Python Consensus Engines (`vast_pool` & `app_protocol`)**: Replaced removed `coin_record.spent` attribute accesses with `spent_block_index == 0` / `> 0`, added `created_height` scan bounds and 3-way mempool pending verification (`_is_tx_still_pending`) in `vast_pool/payouts.py` to prevent congestion double-payouts, and handled `push_tx` `status == "PENDING"` plus two-level `structuredError.data.error`.

### Security
- **TLS Certificate Validation Split**: `AppState` in `vast-gateway` now uses a strict WebPKI `reqwest::Client` for all external HTTPS requests and scopes self-signed TLS acceptance strictly to `.svc.cluster.local` internal Chia RPC pods.
- **SSRF, Origin & Bech32m Network Guards**: Blocked loopback, RFC1918 private, link-local (`169.254.0.0/16`), and internal `.cluster.local` endpoints on `/api/agents/register` and custom RPC inputs; enforced `xch1` vs `txch1` network HRP matching on `/v2/auth`, `/v2/farmer`, `PATCH /api/farmers/{id}`, and `FarmerHubView`; stripped Unicode BiDi overrides and control characters on untrusted farmer/agent/capsule text.

## [3.2.0] - 2026-11-11

### Added
- **Green Matrix Terminal Branding Restoration**: Phosphor `#0D0D0D` / `#22c55e` terminal chrome (`root@vast-farm:~/...`), `.matrix-grid-bg`, `.matrix-phosphor-text`, `ws-glow`, deterministic 5x5 `PixelAvatar` sprites, `matrix`/`plasma`/`void` theme switcher, and pauseable `MatrixRainCanvas` digital rain (`WCAG 2.2.2`).
- **Historical & Chia 3.0 PoS 2.0 Data Visualizations**: Zero-dependency accessible SVG chart suite (`MatrixCharts.jsx`) across Console (30d Effective vs Raw Poolspace, Sub-Slot Difficulty, Pool ETW, PoS 2.0 even `k`-Size `k18..k28` + `k32`, Plot Strength `s=2..32`, and Block Luck), Leaderboard (`Crown`/`Award`/`Medal` rank icons + comparative TiB chart), and the 5-tab `FarmerHubView` (Harvester-to-Pool Bezier SVG topology, 24h stacked partials, `8s`/`16s` latency histogram, luck cadence, and 6-month XCH payouts).
- **DID-Gated Founder `/admin` Portal (`VASTADMIN`)**: Cryptographic Founder DID gate (`did:chia:txch1377s2ss0n6wh0z29rxny7dlyjf8akt2hstrwnsknxzjaflm04sfsuz5c96`) unlocking 5 governance tabs (`DASHBOARD`, `MONETARY & COSTS`, `PAYOUTS` with CSV export, `SECURITY & AUDITS`, and `RUNTIME & QUEUE`).
- **SemVer 2.0.0 Lockstep Release Governance**: Canonical `VERSION` file, `scripts/version.mjs`, and `.agent/skills/vast-deployer/scripts/version.sh` synchronizing `package.json`, Cargo crates (`vast-core`, `vast-gateway`), `Dockerfile` OCI labels, Kubernetes manifests (`vast-pool:v3.2.0`, `vast-engine:v3.2.0`, `vast-engine-v2:v3.2.0`), and DIG capsule manifests.

### Security
- Locked down `/reports/*`, `/api/reports`, and unauthenticated `/api/admin/*` with `403 Forbidden` and stripped report/coverage directories from the public static SPA root.
- Verified `0` CVEs (`0 CRITICAL / 0 HIGH / 0 MEDIUM / 0 LOW`) on hardened non-root `alpine:3.21` runtime image via Trivy.

## [3.1.0] - 2026-11-11

### Added
- **Decentralized Agentic Pooling & `dbrain.to` (`DBRAIN-v1.3`) Integration**: 5-lobe `BPC1` capsules with `CHIP-0028`/`CHIP-0043` Clear-Signing and `WOTS+-SHA256+Ed25519-Hybrid` PQC signatures, `CHIP-0059` `<= 120s` Verifier Agent Quorum attestation, 60/25/10/5 Citation-DAG royalty conservation, and `/agents` (`AgentSwarmView.jsx`).
- **Let's Encrypt Production TLS**: Configured `ClusterIssuer/letsencrypt-prod` with isolated per-host TLS secrets (`vast-farm-tls` and `www-vast-farm-tls`).

## [3.0.0] - 2026-11-11

### Changed
- **BREAKING ARCHITECTURE UPGRADE**: Replaced legacy 6-pod PHP/Laravel/MariaDB/Redis/Reverb stack with an ultra-lightweight compiled Rust `axum` + `tokio` + `rusqlite` (WAL) + `vast_core.wasm` gateway (`~7.2 MiB` RSS) and standalone serverless Chia DataLayer + DIG Network dApp (`/dApp/index.html`).
- Full dual-stack Chia Pooling Protocol v1 and Chia 3.0 Proof-of-Space 2.0 (`CHIP-0048` / `CHIP-0059`, `chia-blockchain#20739`, `#21430`, `#21479`) support, plus Streamable HTTP NDJSON (`/api/stream`) and MCP `2025-03-26` (`/api/mcp`).
