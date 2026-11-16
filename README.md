# Vast.Farm — Decentralized Chia 3.0 PoS 2.0, DataLayer & DIG Network Pool

> **Zero-Custody Chia Pooling (`CHIP-0048` / `CHIP-0059`) · Rust + WebAssembly Gateway (`~7.2 MiB` RSS) · Chia DataLayer Merkle Ledger · Serverless DIG Network Capsule (`/dApp/`) · `Secure-The-Bag` CLVM Coin-Tree Payouts · `dbrain.to` Verifier Swarm**

[![SemVer](https://img.shields.io/badge/version-v3.3.4-22c55e?style=flat-square)](./VERSION)
[![Chia 3.0 PoS 2.0](https://img.shields.io/badge/Chia_3.0-CHIP--0048_%26_CHIP--0059-06b6d4?style=flat-square)](./docs/FARMER_AND_DEVELOPER_GUIDE.md)
[![DIG Network](https://img.shields.io/badge/DIG_Network-Serverless_dApp-eab308?style=flat-square)](./scripts/build-dapp.mjs)
[![Container Security](https://img.shields.io/badge/Trivy_CVEs-0_Found-22c55e?style=flat-square)](./.agent/skills/vast-deployer/SKILL.md)

---

## Plain-English Summary (How Vast.Farm Works)

Most crypto mining/farming pools operate like a private bank: you point your drives at their closed server, trust their private SQL database not to lose your points, and wait for an operator's hot wallet to send payouts.

**Vast.Farm replaces blind trust with verifiable math across three layers:**

1. **An Unstoppable BitTorrent-Style Website (`DIG Network`)**: The Vast.Farm web app (`dApp/index.html` + `vast_core.wasm`) and pool receipt book are published into a **Chia DataLayer Singleton** on-chain and mirrored peer-to-peer across the **DIG Network**. Even if `https://vast.farm` went offline tomorrow, you can open the pool dApp from any DIG peer or saved `.html` file.
2. **Your Blockchain PlotNFT *Is* Your Account**: There is no email signup, no password, and you never hand over wallet keys. When you point a Chia **PlotNFT** at Vast.Farm, your farm registers automatically on its very first Proof-of-Space partial.
3. **A Keyless "Glass Vault" for Payouts (`Secure-The-Bag`)**: Every `0.875 XCH` pool block reward locks into a deterministic CLVM coin tree on the Chia blockchain where each farmer's exact wallet address and mojo payout are baked into the smart coin itself. No pool admin key can redirect funds, and any farmer can unwind and claim their XCH directly to their wallet at any time.

📖 **Full Illustrated Handbook**: See **[docs/FARMER_AND_DEVELOPER_GUIDE.md](./docs/FARMER_AND_DEVELOPER_GUIDE.md)** (and the interactive `/docs` tab inside the live app & `/dApp/`).

---

## Why Decentralize a Chia Pool on DataLayer & DIG Network?

Traditional pools punish **operators** with linearly exploding SQL/CDN cloud bills, DDoS fragility, and custodial hot-wallet liability — while forcing **farmers** to blindly trust opaque database numbers. Combining **Chia DataLayer + DIG Network + `Secure-The-Bag`** flips the economics and security curve:

```mermaid
xychart-beta
    title "Monthly Pool Infrastructure & CDN Cost (USD/mo: Centralized Bars vs Vast.Farm DIG P2P Line)"
    x-axis ["1k Farmers", "5k Farmers", "10k Farmers", "25k Farmers", "50k Farmers", "100k Farmers"]
    y-axis "Monthly Cost (USD)" 0 --> 15000
    bar [185, 790, 1560, 3750, 7400, 14800]
    line [18, 24, 30, 38, 49, 64]
```

| Dimension | Legacy Centralized Pool | Vast.Farm (`DataLayer` + `DIG` + `Secure-The-Bag`) |
| :--- | :--- | :--- |
| **Traffic & Bandwidth Scaling** | Cloud/CDN cost grows linearly `$O(N)$` as farmers poll dashboards | **P2P swarm self-seeding (`~99.5%` lower cost at 100k farmers)** via DIG `get_kv_diff` deltas |
| **Core Server Memory** | `~1,536 MiB` across 6 PHP/Nginx/SQL/Redis/Worker/WS pods | **`~7.2 MiB` RSS (`213x` lighter)** single non-root Rust binary |
| **Share & Point Auditability** | Zero — private SQL rows ("trust the operator") | **100% SHA-256 Merkle-provable in `< 1 ms`** (`vast_core.wasm` vs Chia L1 root) |
| **Hot-Wallet Hack / Exit Risk** | **100% of unpaid XCH** sits behind an operator private key | **`0 XCH` at risk** — rewards lock in keyless CLVM `Secure-The-Bag` coin trees |
| **DDoS & DNS Seizure Survival** | Single cloud outage or domain lock kills dashboard & claims | **Unstoppable** (`dig://766173...3031/dApp/`, `localhost:4161`, `*.dig.net`, offline `file://`) |

---

## Decentralized Endpoints (DIG Network + Chia Pooling)

Vast.Farm separates **reading/verifying/claiming** (100% serverless on the DIG Network) from **real-time 28-second partial proof intake** (active HTTPS consensus verifier):

| Plane | Endpoint / URI | Who Uses It |
| :--- | :--- | :--- |
| **Native DIG Capsule URI** | `dig://766173746661726d646174616c6179657273696e676c65746f6e763330303031/dApp/index.html` | DIG browsers, wallets & AI agents |
| **Local Sovereign DIG Node** | `http://localhost:4161/766173746661726d646174616c6179657273696e676c65746f6e763330303031/dApp/index.html` | Farmers running a local `dig-node` (zero DNS/cloud needed) |
| **Public DIG Propagator Mesh** | `https://766173746661726d646174616c6179657273696e676c65746f6e763330303031.dig.net/dApp/index.html` | Any standard browser via DIG peer gateways |
| **HTTPS Mirror & Offline File** | `https://vast.farm/dApp/index.html` *(or local `file:///.../dApp/index.html`)* | Standard browsers & air-gapped machines |
| **PlotNFT Live Partial Intake** | `https://vast.farm` *(or any federated `DBRAIN-v1.3` Verifier Gateway)* | Chia Farmer daemon (`chia plotnft create -s pool -u ...`) |

- **Canonical Chia DataLayer Singleton Store ID**: `0x766173746661726d646174616c6179657273696e676c65746f6e763330303031` *(ASCII: `vastfarmdatalayersingletonv30001`)*
- **Pool Target Puzzle Hash**: `0x344587cf06a39db471d2cc027504e8688a0a67cce961253500c956c73603fd58`
- **Pool Fee**: `1.0%` (`100 bps`) · **Minimum Difficulty**: `10`

---

## System & Storage Architecture

```mermaid
flowchart LR
    subgraph Farm["1. Farmer Hardware (Self-Custody)"]
        Harvester["Chia Harvester\nPoS 2.0 (k18..k28) & PoS 1.0 (k32)"]
        Wallet["Chia / Sage / Goby Wallet\n(PlotNFT Owner + xch1/txch1)"]
    end

    subgraph Intake["2. Real-Time Partial Intake (~7.2 MiB RSS)"]
        Gateway["Rust Axum Gateway\n(/v2/farmer, /v2/partial)"]
        Engines["vast-engine (v1) &\nvast-engine-v2 (CHIP-0048/0059)"]
        Quorum["dBrain Verifier Quorum\n(3-of-4 Clear-Sign <= 120s)"]
    end

    subgraph PublicState["3. Decentralized Public State"]
        DL["Chia DataLayer Singleton\n0x76617374...303031"]
        DIG["DIG Network P2P Mesh\n(dig://... / localhost:4161 / *.dig.net)"]
    end

    subgraph L1["4. Chia Layer-1 Blockchain"]
        PlotNFT["1-Mojo PlotNFT Singleton\n(Farmer Identity)"]
        Bag["Secure-The-Bag CLVM Tree\n(Keyless 0.875 XCH Escrow)"]
    end

    Wallet -->|"Mints / Updates"| PlotNFT
    Harvester -->|"POST /v2/partial (<= 28s)"| Gateway
    Gateway --> Engines
    Gateway <--> Quorum
    Gateway -->|"Epoch KV Diff + SHA-256 Root"| DL
    DL -->|"P2P Sync"| DIG
    Engines -->|"Locks Block Rewards"| Bag
    DIG -->|"Serves Serverless /dApp/"| Wallet
    Wallet -->|"Signature-Free SpendBundle"| Bag
```

---

## 3-Minute Farmer Quickstart

### 1. Join Vast.Farm with a PlotNFT (Zero Re-Plotting Required if Switching!)
```bash
# Inspect Vast.Farm pool parameters first
chia plotnft inspect_pool -u https://vast.farm

# Create a new PlotNFT pointed at Vast.Farm:
chia plotnft create -s pool -u https://vast.farm -m 0.00001

# OR move an existing PlotNFT from another pool:
chia plotnft change_pool -i <PLOTNFT_WALLET_ID> -s pool -u https://vast.farm -m 0.00001
```

### 2. Plot Chia 3.0 Proof-of-Space 2.0 (`CHIP-0048`) or Farm Existing `k32` Plots
```bash
# Allowed PoS 2.0 even k-sizes: 18, 20, 22, 24, 26, 28 | Plot strength (-s): 2..32
chia plots create2 -k 28 -s 16 -n 4 -t /mnt/nvme0/tmp -d /mnt/jbod0/plots -c <YOUR_PLOTNFT_CONTRACT_ADDRESS>
```

### 3. Verify Your Points & Unwind Payouts from Any DIG Endpoint
Open `https://vast.farm/dApp/` (or `http://localhost:4161/766173746661726d646174616c6179657273696e676c65746f6e763330303031/dApp/index.html`), paste your **PlotNFT Launcher ID (`0x...`)**:
- **DataLayer & DIG tab**: Mathematically verifies your balance against the Chia L1 DataLayer SHA-256 Merkle root in WebAssembly (`vast_core.wasm`).
- **Secure-The-Bag tab**: Generates a signature-free CLVM `SpendBundle` (with optional live **Coinset** L1 frontier pruning and human-confirmed `push_tx`) to sweep your XCH straight into your wallet.

---

## Repository Layout & Developer Commands

| Path | Purpose |
| :--- | :--- |
| `rust/vast-core/` | Pure Rust cryptographic library (`Secure-The-Bag` CLVM coin trees, Chia DataLayer SHA-256 Merkle proofs, PoS 2.0 math, Bech32m, `DBRAIN-v1.3` PQC verification, consensus constants) compiled to both native & `wasm32-unknown-unknown`. |
| `rust/vast-gateway/` | High-concurrency `axum` + `tokio` + `rusqlite` (WAL) server exposing Chia Pooling v1 & v2, DataLayer proofs, Streamable HTTP (`/api/stream`), DID-gated `/admin`, and MCP `2025-03-26` (`POST /api/mcp`). |
| `resources/js/` | React 19 Green Matrix SPA & offline-capable Serverless DIG Capsule (`/dApp/`). |
| `vast_pool/` & `app_protocol/` | Chia Pooling v1 & Chia 3.0 PoS 2.0 (`CHIP-0048`/`CHIP-0059`) consensus engines. |
| `scripts/build-dapp.mjs` | Compiles `dist/` into the single-file, zero-server DIG Network capsule (`dApp/index.html` + `dApp/dig.json`). |
| `scripts/version.mjs` | SemVer 2.0.0 13-file lockstep verifier & version bumper. |
| `docs/FARMER_AND_DEVELOPER_GUIDE.md` | Complete illustrated Farmer, DIG Network, Storage & Developer Handbook. |

### Build, Test & Deploy (`vast-deployer`)
```bash
# 1. Verify SemVer 2.0.0 lockstep & LLMs agent reference zero-drift
./.agent/skills/vast-deployer/scripts/version.sh --check
npm run llms:check

# 2. Run Rust backend tests, Clippy static analysis & Vitest frontend suite
./.agent/skills/vast-deployer/scripts/test.sh
./.agent/skills/vast-deployer/scripts/analyze.sh
./.agent/skills/vast-deployer/scripts/test-frontend.sh

# 3. Build production SPA + Serverless DIG Capsule (dApp/index.html + dApp/dig.json)
npm run build

# 4. Deploy immutable :vX.Y.Z images to Kubernetes (kind) & run Trivy 0-CVE scan
./.agent/skills/vast-deployer/scripts/deploy.sh --tag
./.agent/skills/vast-deployer/scripts/scan.sh
```

---

## AI Agent & MCP Discovery

- **Concise Agent Index**: [`/llms.txt`](./public/llms.txt)
- **Single-File Technical Reference**: [`/llms-full.txt`](./public/llms-full.txt)
- **Consensus Constants JSON**: `GET /api/consensus/constants`
- **Model Context Protocol (`2025-03-26`)**: `POST /api/mcp` (`10` tools + `4` `vast://*` resources)
