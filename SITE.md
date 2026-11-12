# SITE.md — Vast.Farm v3.0 Architecture & Sitemap

## Vision
**Vast.Farm v3.0** is an ultra-lightweight, zero-trust Chia 3.0 Pooling & Decentralized Client platform powered by **Rust (`axum` + `rusqlite` WAL + `vast-core` WASM)**, **Chia 3.0 Proof-of-Space 2.0 (`CHIP-0048` / `CHIP-0059`)**, **CLVM Secure-The-Bag self-custody coin trees**, and **Chia DataLayer + DIG Network (`/dApp/`) serverless state**.

## Core Routes & Views
1. **`/` — Command Console**: Live NDJSON partial & block telemetry (`/api/stream`), Effective PoS 2.0 Poolspace, 30-day velocity chart, Recent Blocks, and Quick Connect (`https://vast.farm/v2` & `https://vast.farm`).
2. **`/pos2` — Chia 3.0 PoS 2.0 Plotter Lab**: Interactive `CHIP-0048` & `chia plots create2` (`chia-blockchain#21430`) calculator supporting even k-sizes (`18, 20, 22, 24, 26, 28`) and `plot_strength` (`2..32`), Hellman bit-drop resistance gauge, XCH ROI, and CLI generator.
3. **`/bags` — Secure-The-Bag Explorer & Unwinder**: Visual CLVM `(1 . conditions)` coin-tree verifier and 1-click signature-free (`G2_INFINITY`) Chia `SpendBundle` generator for permissionless farmer self-unwind.
4. **`/datalayer` — DataLayer, DIG Capsule & MCP Hub**: Client-side SHA-256 Merkle inclusion proof verifier (with 1-byte tamper simulation), `.dig-capsule.json` air-gapped export/import, custom DIG peer binding, and interactive MCP `2025-03-26` tool playground.
5. **`/leaderboard` — Harvester Leaderboard**: Ranked PoS 2.0 & hybrid harvesters anchored in the current DataLayer Merkle root.
6. **`/farmer` — Farmer Hub & WalletConnect (`CHIP-0002`)**: Sage / Goby / CHIP-0059 authentication, live PoS 2.0 partial submission, and `PR #21479` backwards-compatible `PUT /v2/farmer` settings.
7. **`/docs` — Architecture & Security Audit**: Live Rust test, Vitest coverage, Clippy static analysis, and Trivy 0-CVE security reports.
8. **`/dApp/` — Standalone Serverless DIG Network Capsule**: Single-file self-contained bundle (`dApp/index.html` + `dApp/dig.json` + `vast_core.wasm`) operable directly from `dig://`, IPFS, or `file://` with zero backend servers.
