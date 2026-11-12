# Changelog

All notable changes to **Vast.Farm** are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres strictly to [Semantic Versioning 2.0.0](https://semver.org/spec/v2.0.0.html).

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
