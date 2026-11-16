# Vast.Farm — Complete Farmer, DIG Network & Developer Handbook (`v3.3.2`)

This guide explains **how Vast.Farm works in plain English**, **what the decentralized DIG Network endpoints look like**, **how farmers register and manage their farms**, **where every piece of data is stored**, and **how developers & AI agents integrate with the protocol**.

---

## Table of Contents

1. [The Big Picture in Plain English](#1-the-big-picture-in-plain-english)
2. [What Is the Decentralized Endpoint on the DIG Network?](#2-what-is-the-decentralized-endpoint-on-the-dig-network)
3. [How Farmers Register Their Farms (Step-by-Step)](#3-how-farmers-register-their-farms-step-by-step)
4. [Where Is Farmer Data Stored? (The 3-Tier Storage Model)](#4-where-is-farmer-data-stored-the-3-tier-storage-model)
5. [How Payouts Work (`Secure-The-Bag` Glass Vault)](#5-how-payouts-work-secure-the-bag-glass-vault)
6. [Developer, API & AI Agent (`MCP 2025-03-26`) Reference](#6-developer-api--ai-agent-mcp-2025-03-26-reference)

---

## 1. The Big Picture in Plain English

If you have ever used a traditional mining or farming pool, three things could go wrong:
1. **The website goes down** (DDoS, expired domain, cloud outage) and you cannot see your stats or request a payout.
2. **The pool's private database breaks or cheats**, quietly shaving your points with no way for you to audit the math.
3. **The pool's payout wallet gets hacked or frozen**, trapping everyone's unpaid coins.

**Vast.Farm eliminates all three single points of failure:**

- **Unstoppable Website (`DIG Network` + `Chia DataLayer`)**: Instead of living only on one cloud server, the entire Vast.Farm web app (`dApp/index.html` + `vast_core.wasm`) is bundled into a single self-contained **Serverless Capsule**, hashed with SHA-256, anchored to a **Chia DataLayer Singleton** on the blockchain, and shared peer-to-peer across **DIG Network** nodes (similar to how BitTorrent shares files, except verified by the Chia blockchain!).
- **Passwordless Registration (`PlotNFT`)**: You never create an account with an email or password. Your **PlotNFT** on the Chia blockchain *is* your farm's identity.
- **Keyless Payout Vault (`Secure-The-Bag`)**: When the pool wins a block (`0.875 XCH` pool share), the XCH is locked into a mathematical **CLVM Coin Tree** on Chia Layer-1 where each leaf coin is hard-wired to a specific farmer's wallet address. There is **no admin private key** that can move those coins anywhere else. Even if Vast.Farm vanished overnight, you can open the DIG dApp from any peer on Earth and claim your XCH directly to your wallet.

```mermaid
flowchart TD
    Farmer["👩‍🌾 Chia Farmer\n(PlotNFT + PoS 1.0 / PoS 2.0 Drives)"]
    Gateway["⚡ Live Partial Intake\nhttps://vast.farm\n(or Federated Verifier Agent)"]
    DL["⛓️ Chia DataLayer Singleton\nStore: 0x76617374...303031\n(On-Chain SHA-256 Merkle Root)"]
    DIG["🌐 DIG Network P2P Mesh\ndig://76617374...303031/dApp/index.html\n(Mirrors UI + Farmer Proofs Globally)"]
    Bag["🔐 Chia L1 Secure-The-Bag Tree\n(Keyless CLVM Escrow Coins)"]
    Wallet["💰 Farmer Chia Wallet\n(xch1... / txch1...)"]

    Farmer -->|"1. Submits <= 28s Partials\n(POST /v2/partial)"| Gateway
    Gateway -->|"2. Publishes Epoch KV Diff\n(farmer/*, bag/*, block/*)"| DL
    DL -->|"3. Replicates P2P"| DIG
    Gateway -->|"4. Locks 0.875 XCH Block Rewards"| Bag
    DIG -->|"5. Farmer Opens Serverless dApp\n& Verifies Merkle Proof"| Farmer
    Farmer -->|"6. Broadcasts Signature-Free\nUnwind SpendBundle"| Bag
    Bag -->|"7. Releases Exact Mojo Share"| Wallet
```

### Why Running on Chia DataLayer + DIG Network Beats Every Traditional Pool

1. **Inverted Cloud Economics (More Farmers = More P2P Seeds, Not Higher Cloud Bills)**:
   - On a legacy pool, 50,000 farmers refreshing dashboards every 10 seconds hammer your central SQL server and rack up thousands of dollars per month in CDN egress.
   - With **DataLayer + DIG Network**, the `488 KiB` `/dApp/index.html` capsule and pool ledger propagate peer-to-peer via tiny `get_kv_diff` epoch deltas, keeping Vast.Farm's origin server at **`~7.2 MiB` RAM (`213x` lighter than a `1,536 MiB` PHP/SQL/Redis stack)** and cutting scaling bandwidth costs by **99.5%**.
2. **Zero Custodial Hot-Wallet Liability (`Secure-The-Bag` + DataLayer Blueprints)**:
   - Operators never hold a hot-wallet private key containing farmers' unpaid XCH, eliminating the #1 target for hackers, insiders, and regulatory freezes.
3. **Mathematical Point Honesty (`< 1 ms` Client Merkle Proofs)**:
   - Every farmer's browser hashes `farmer/0x<launcher_id>` up to the Chia L1 DataLayer Singleton Merkle Root via `vast_core.wasm`. Silent point-skimming is mathematically impossible without immediate public detection.
4. **DDoS, DNS-Seizure & Disk-Wipe Immunity**:
   - Even under a `100 Gbps` DDoS attack, domain registrar lock, or total origin disk failure, farmers still load `dig://766173...3031/dApp/index.html` from `localhost:4161` or any `*.dig.net` peer and unwind their L1 `Secure-The-Bag` payouts without interruption.

```mermaid
xychart-beta
    title "Monthly Pool Web, DB & Bandwidth Cost (USD/mo: Centralized Bars vs Vast.Farm DIG Line)"
    x-axis ["1k Farmers", "5k Farmers", "10k Farmers", "25k Farmers", "50k Farmers", "100k Farmers"]
    y-axis "Monthly Cost (USD)" 0 --> 15000
    bar [185, 790, 1560, 3750, 7400, 14800]
    line [18, 24, 30, 38, 49, 64]
```

---

## 2. What Is the Decentralized Endpoint on the DIG Network?

Once Vast.Farm's dApp and state store are deployed to Chia DataLayer and propagated across the **DIG Network**, Vast.Farm uses a **two-plane architecture**:

1. **The Read / Verify / Claim Plane (100% Serverless on DIG Network)** — used by your browser, wallet, or AI agent to inspect stats, verify DataLayer Merkle proofs, and unwind `Secure-The-Bag` XCH payouts.
2. **The Real-Time Partial Intake Plane (`pool_url`)** — used by your background `chia_farmer` daemon to submit Proof-of-Space partials within Chia's strict **28-second** (`<= 120s` `CHIP-0059`) consensus window.

### Complete Endpoint Matrix

Every DIG endpoint resolves to Vast.Farm's immutable 32-byte Chia DataLayer Singleton Store ID:
`0x766173746661726d646174616c6179657273696e676c65746f6e763330303031` *(ASCII hex for `vastfarmdatalayersingletonv30001`)*.

| Access Method | Exact Endpoint / URI | When to Use It |
| :--- | :--- | :--- |
| **1. Native DIG Protocol URI** | `dig://766173746661726d646174616c6179657273696e676c65746f6e763330303031/dApp/index.html` | Canonical protocol-native address for DIG-enabled browsers, wallets, and autonomous agents. Immune to DNS seizure or domain expiration. |
| **2. Local Sovereign DIG Node** | `http://localhost:4161/766173746661726d646174616c6179657273696e676c65746f6e763330303031/dApp/index.html` | **Gold standard for sovereign farmers.** Run `chia data subscribe` + a local DIG node (`dig-node`); your machine syncs the store over P2P and serves the verified dApp locally with zero cloud or DNS dependency. |
| **3. Public DIG Peer / Subdomain Gateways** | `https://766173746661726d646174616c6179657273696e676c65746f6e763330303031.dig.net/dApp/index.html` *(or `https://<any-dig-peer>/<store_id>/dApp/index.html`)* | Zero-install access from any laptop or phone browser via any DIG Network propagator node. Your browser still verifies SHA-256 Merkle proofs locally via `vast_core.wasm`! |
| **4. HTTPS Edge Mirror & Offline Capsule** | `https://vast.farm/dApp/index.html` *(or save `dApp/index.html` locally as `file:///.../dApp/index.html`)* | Instant web access or air-gapped cold-storage payout unwinding. Defaults to `OFFLINE_CAPSULE` mode (zero external network requests) until you opt into **Coinset** L1 RPC. |
| **5. PlotNFT `pool_url` (Partial Intake)** | `https://vast.farm` *(or any federated `DBRAIN-v1.3` Verifier Agent HTTPS URL)* | Configured inside your Chia PlotNFT (`chia plotnft create -s pool -u https://vast.farm`) so your harvester can POST real-time partials (`POST /v2/partial` & `POST /partial`). |

> **Why doesn't the Chia Farmer daemon put `dig://...` directly in `pool_url`?**
> Because `dig://` (like IPFS or BitTorrent) distributes **verifiable files and blockchain state trees**, whereas Chia's pooling protocol (`CHIP-0059`) requires an interactive two-way verifier to check signage-point freshness within seconds and sign/credit live partial proofs. By combining fast HTTPS/Quorum partial intake with DIG Network state + `Secure-The-Bag` L1 payouts, you get **sub-millisecond farming speed** AND **100% serverless, censorship-proof accounting and payouts**.

---

## 3. How Farmers Register Their Farms (Step-by-Step)

You **never** fill out a signup form on Vast.Farm. Registration happens automatically through the Chia blockchain in three steps:

```mermaid
sequenceDiagram
    autonumber
    actor Farmer as Farmer (Chia GUI / Sage / CLI)
    participant L1 as Chia Layer-1 Blockchain
    participant Daemon as Local chia_farmer Daemon
    participant Pool as Vast.Farm Gateway (/v2/*)
    participant DL as Chia DataLayer + DIG Network

    Farmer->>Pool: GET /v2/pool_info (inspect 1% fee & target_puzzle_hash)
    Farmer->>L1: Mint or update 1-mojo PlotNFT Singleton (pool_url = https://vast.farm)
    L1-->>Daemon: PlotNFT confirmed -> permanent 32-byte Launcher ID (0x...)
    Daemon->>Pool: POST /v2/farmer (Launcher ID + BLS Auth Key + Payout Address)
    Pool->>L1: Verify PlotNFT Singleton exists & targets Vast.Farm puzzle hash
    Pool-->>Daemon: 200 OK (Registered! Initial difficulty assigned)
    loop Every eligible signage point (~9s)
        Daemon->>Pool: POST /v2/partial (PoS 2.0 k18..k28 or PoS 1.0 k32 proof)
        Pool->>DL: Update farmer/0x<launcher_id> points & recompute SHA-256 Merkle root
    end
```

### Option A: Register Using Chia Desktop GUI or Sage Wallet
1. Open the **Pool** tab in the official Chia GUI (or **PlotNFTs** inside **Sage Wallet**).
2. Click **Add a Plot NFT** -> choose **Connect to pool** -> enter **`https://vast.farm`**.
3. Confirm the pool parameters displayed by your wallet:
   - **Fee**: `1%` (`100 bps`)
   - **Target Puzzle Hash**: `0x344587cf06a39db471d2cc027504e8688a0a67cce961253500c956c73603fd58`
   - **Relative Lock Height**: `100` blocks
4. Submit the transaction and wait ~1–2 minutes for Chia L1 confirmation.
5. Create plots attached to that PlotNFT (or if you switched an existing PlotNFT, keep farming your existing plots — **zero re-plotting needed!**).

### Option B: Register Using Headless Chia CLI
```bash
# 1. Inspect Vast.Farm's live pool descriptor
chia plotnft inspect_pool -u https://vast.farm

# 2a. Create a brand-new PlotNFT joined to Vast.Farm
chia plotnft create -s pool -u https://vast.farm -m 0.00001

# 2b. OR switch an existing PlotNFT from solo or another pool (no re-plotting!)
chia plotnft show
chia plotnft change_pool -i <PLOTNFT_WALLET_ID> -s pool -u https://vast.farm -m 0.00001
```

### Creating Chia 3.0 Proof-of-Space 2.0 Plots (`CHIP-0048`)
Vast.Farm supports both classic PoS 1.0 (`k32`) plots and upcoming **Chia 3.0 Proof-of-Space 2.0** (`chia plots create2`) plots simultaneously under the same PlotNFT:
```bash
# Allowed PoS 2.0 even k-sizes: 18, 20, 22, 24, 26, 28
# Allowed plot_strength (-s): 2 through 32 (higher strength = higher compression resistance & effective weight)
chia plots create2 \
  -k 28 \
  -s 16 \
  -n 8 \
  -t /mnt/nvme0/tmp \
  -d /mnt/jbod0/plots \
  -c <YOUR_PLOTNFT_CONTRACT_ADDRESS>
```
*(Tip: Use the **PoS 2.0 Lab** tab at `/pos2` or `/dApp/` to model exact TiB footprint, compression resistance, and daily XCH yield across `k18..k28` and strengths `s=2..32` before plotting!)*

### Updating Payout Address, Display Name, or Difficulty
- **Automatic via Chia Client**: Whenever you change `payout_instructions` in your Chia `config.yaml` or GUI, your farmer sends `PUT /v2/farmer` (including full compatibility with `chia-blockchain#21479` `signature: null` payloads).
- **Interactive via Vast.Farm `/farmer` or `/dApp/`**: Click **Connect Wallet** to pair **Sage Wallet** or **Goby** over **WalletConnect (`CHIP-0002`)**, or paste your Launcher ID in **Farmer Hub** -> **Payouts & Settings** to validate your Bech32m address (`txch1...` on `testnet11`, `xch1...` on `mainnet`) and tune difficulty.

---

## 4. Where Is Farmer Data Stored? (The 3-Tier Storage Model)

Vast.Farm never stores private keys, wallet mnemonics, emails, or passwords anywhere. Every operational record belongs to one of **three clearly separated tiers**:

```mermaid
erDiagram
    CHIA_L1_BLOCKCHAIN ||--o{ PLOTNFT_SINGLETON : "owns identity"
    CHIA_L1_BLOCKCHAIN ||--o{ SECURE_THE_BAG_COIN_TREE : "escrows XCH"
    CHIA_L1_BLOCKCHAIN ||--|| DATALAYER_SINGLETON_ROOT : "anchors 32B SHA-256 root"
    DATALAYER_SINGLETON_ROOT ||--|{ DIG_MERKLE_KV_STORE : "verifies"
    DIG_MERKLE_KV_STORE ||--o{ FARMER_RECORD : "farmer/0x<launcher_id>"
    DIG_MERKLE_KV_STORE ||--o{ BAG_RECORD : "bag/<bag_id>"
    DIG_MERKLE_KV_STORE ||--o{ BLOCK_RECORD : "block/<height>"
    DIG_MERKLE_KV_STORE ||--o{ DBRAIN_CAPSULE : "agent/* & dbrain/*"
    DIG_MERKLE_KV_STORE ||--|| DAPP_BUNDLE : "/dApp/index.html + vast_core.wasm"
```

### Tier 1: Chia Layer-1 Blockchain (Immutable Coin Set — Identity & Money)
Stored permanently across every Chia full node worldwide:
- **Your PlotNFT Singleton (`1 mojo`)**: Proves your ownership of `launcher_id` (`0x...`), your BLS authentication key, and which pool you are currently assigned to. Only *your* wallet key can move your PlotNFT to another pool.
- **`Secure-The-Bag` Payout Coins (`0.875 XCH` per pool block)**: Actual XCH rewards sit on Chia L1 inside curried `(1 . conditions)` CLVM smart coins — never in a pool operator's custodial wallet.
- **DataLayer Singleton Coin (`1 mojo`)**: Publishes the latest 32-byte SHA-256 Merkle Root of Vast.Farm's DataLayer store (`0x76617374...303031`) on-chain every epoch.

### Tier 2: Chia DataLayer Merkle KV Store + DIG Network P2P Mesh (Auditable Public Ledger & dApp)
Replicated across Chia DataLayer subscribers (`chia data subscribe -i 0x76617374...303031`) and **DIG Network** archive peers:

| DataLayer Key | Stored JSON Value | Why It Is Stored Here |
| :--- | :--- | :--- |
| `pool/meta` | Pool version (`3.3.2`), `fee_basis_points` (`100`), `epoch`, active farmer/agent counts, total raw & effective PoS 2.0 TiB, total 24h points | Gives every DIG mirror & agent an authenticated pool header. |
| `farmer/0x<launcher_id>` | `display_name`, `payout_puzzle_hash`, `payout_address_xch`, `difficulty`, `points_24h`, `pos1_points`, `pos2_points`, `raw_tib`, `effective_tib`, `avg_plot_strength`, `preferred_k_size`, `blocks_won`, `total_paid_mojos` | Lets any farmer verify in <1 ms via `vast_core.wasm` that their exact points and payout share are included in the L1 Merkle root. |
| `bag/<bag_id>` | `epoch`, `block_height`, `root_puzzle_hash`, `root_coin_id`, `total_amount_mojos`, `leaf_count`, `status` | Enables 100% offline/serverless `SpendBundle` construction in `/dApp/` to claim payouts without asking the pool server. |
| `block/<height>` | `header_hash`, `farmer_launcher_id`, `proof_version`, `k_size`, `plot_strength`, `reward_mojos`, `bag_id`, `bag_root_hash` | Permanent, verifiable block-win attribution history. |
| `agent/<agent_id>` | Agent DID, `dbrain_store_id`, `partials_witnessed`, `royalty_bps`, `status` (`ACTIVE_QUORUM`) | Tracks decentralized `DBRAIN-v1.3` Verifier Swarm nodes. |
| `dbrain/<capsule_id>` | `BPC1` 5-lobe cognitive capsule hash, author DID, `dig_urn`, PQC signature envelope | Anchors shared pooling intelligence with `dbrain.to`. |
| `/dApp/*` & `/dig.json` | Self-contained `/dApp/index.html`, `/dApp/vast_core.wasm`, `/dApp/llms.txt`, `/dApp/llms-full.txt` + SHA-256 integrity map | Allows any DIG peer (`dig://...`) to serve the full UI serverless. |

### Tier 3: Rust Edge Gateway (`rusqlite` WAL) & Browser Local Storage (High-Speed Ephemeral Telemetry)
- **Gateway (`vast.sqlite` WAL, `~7.2 MiB` RAM)**: Holds high-frequency partial replay-prevention hashes, rolling 24-hour harvester latency histograms (`0–1s`..`16s+`), and DID-gated `/admin` operational metrics.
- **Farmer's Browser**: Stores **only** `vast_farmer_id` (your public `0x...` Launcher ID) and `vast_theme` (`matrix` / `plasma` / `void`) in `localStorage`. Opt-in **Coinset** L1 RPC mode and admin session tokens live strictly in tab memory and clear when closed.

---

## 5. How Payouts Work (`Secure-The-Bag` Glass Vault)

Traditional pools batch payouts from a centralized hot wallet once a day (and if that hot wallet is compromised or offline, farmers lose out). Vast.Farm uses **Chia's signature-free CLVM `Secure-The-Bag` coin-tree pattern**:

1. **Deterministic Tree Construction**: At each payout epoch, Vast.Farm sorts unpaid farmer targets (`puzzle_hash`, `amount` in exact `uint64` mojos — zero-mojo targets filtered out) and pairs them bottom-up (`leaf_width = 2` or `3`) into curried `(1 . conditions)` CLVM parent puzzles (`CREATE_COIN 0x33` + `CREATE_COIN_ANNOUNCEMENT "$" 0x3c`) until a single `root_puzzle_hash` remains.
2. **M-of-N Verifier Quorum Attestation (`CHIP-0043` Clear-Sign)**: `DBRAIN-v1.3` Verifier Agents independently recompute the exact `root_puzzle_hash` from the DataLayer farmer points and co-sign a `3-of-4` MIPS + `WOTS+-SHA256+Ed25519` PQC attestation within `<= 120s`.
3. **Permissionless Unwinding (Even If Pool Servers Disappear)**:
   - Because every internal node puzzle is literally `(1 . quoted_conditions)`, its solution is `()` (`0x80`) and its BLS signature is the **G2 identity element** (`0xc000...00` — zero private keys!).
   - Any farmer opens `/bags` (on `https://vast.farm` or any `dig://` capsule), clicks **Unwind SpendBundle**, and gets the exact `SpendBundle` JSON needed to walk from the unspent ancestor down to their wallet's leaf coin.
   - **Live L1 Frontier Pruning (`Coinset`)**: If another farmer in the same bag already unwound the root coin on-chain (`spent_block_index > 0`), Vast.Farm automatically prunes already-spent ancestor hops (`pruned_spent_hops`) so your transaction never hits `DOUBLE_SPEND`!
   - **Congestion Fee-Bumping**: During mempool fee spikes, you can attach a 1-click **WalletConnect (`CHIP-0002`)** companion fee coin asserting `ASSERT_COIN_ANNOUNCEMENT` (`0x3d`) on `SHA256(first_unspent_coin_id || "$")`.

---

## 6. Developer, API & AI Agent (`MCP 2025-03-26`) Reference

### Core REST & Pooling Protocol Endpoints

| Method & Path | Description |
| :--- | :--- |
| `GET /pool_info` · `GET /v2/pool_info` | Chia Pooling v1 & Chia 3.0 Pooling v2 (`CHIP-0048`/`CHIP-0059`) descriptors. |
| `POST /v2/auth` | PlotNFT / DID challenge-response authentication. |
| `GET\|POST\|PUT /farmer` · `/v2/farmer` | Farmer lookup, registration, and payout/difficulty updates (supports `chia-blockchain#21479` `signature: null` back-compat; content-negotiates `Accept: text/html` on `/farmer` for SPA browser refreshes). |
| `POST /partial` · `POST /v2/partial` | Submits PoS 1.0 (`k32`) or Chia 3.0 PoS 2.0 (`k18..k28` even, `plot_strength=2..32`) partials. |
| `GET /api/dashboard` | Full pool telemetry, 30-day history, PoS 2.0 `k`-size/strength breakdown, top harvesters, bags, and DataLayer root. |
| `GET /api/farmers/{launcher_id}` | Farmer profile, DataLayer Merkle inclusion proof, 24h partial buckets, harvester topology, luck cadence, and 6-month earnings. |
| `GET /api/dl/root` · `/snapshot` · `/diff` | Current DataLayer SHA-256 Merkle root, full portable `.dig-capsule.json` snapshot, and epoch KV diff. |
| `GET /api/dl/proof/{*target}` · `POST /api/dl/verify` | Generate or statelessly verify a Chia DataLayer SHA-256 Merkle inclusion proof (`farmer/0x...`, `bag/...`, `pool/meta`). |
| `GET /api/bags` · `POST /api/bags/unwind` | List `Secure-The-Bag` coin trees and build frontier-pruned, signature-free CLVM `SpendBundle`s (`spent_puzzle_hashes` supported). |
| `GET /api/consensus/constants` | Verified Chia consensus constants (`MAX_BLOCK_COST_CLVM`, `MAX_TX_CLVM_COST`, mojo units, genesis challenges, uncurried puzzle mod hashes). |
| `GET /api/stream` | Unbuffered Streamable HTTP NDJSON event stream (`hello`, `partial_accepted`, `merkle_epoch`, `keepalive`; pass `?frames=N` for bounded reads). |
| `POST /api/mcp` | Model Context Protocol (`2025-03-26`) JSON-RPC 2.0 server (`10` tools + `4` `vast://*` resources). |
| `GET /dig.json` · `GET /dApp/dig.json` | DIG Network Capsule manifest with SHA-256 asset integrity hashes. |
| `GET /llms.txt` · `GET /llms-full.txt` | Deterministic LLM & autonomous agent technical reference corpus. |

### Critical Developer Rules (Chia Coin-Set & Precision Gotchas)
1. **64-Bit Mojo Fidelity (`BigInt` / `u64`)**: `1 XCH = 10^12` mojos. Amounts above `9,007,199,254,740,991` mojos (`Number.MAX_SAFE_INTEGER`, ~`9,007.199 XCH`) silently corrupt odd mojos in JavaScript `Number` (`float64`). Always read `*_mojos_str` fields using `BigInt` or Rust `u64`, and serialize wire `SpendBundle` JSON via `serializeSpendBundleJson`.
2. **`spent_block_index > 0` (Never `.spent`)**: `CoinRecord.spent` was removed in `chia_rs` `2.7+`. Always check `coin_record.spent_block_index > 0` for spent coins and `=== 0` for unspent coins.
3. **Network Bech32m HRP Matching**: `xch1...` and `txch1...` decode to the same 32-byte puzzle hash; Vast.Farm strictly enforces `txch1` on `testnet11` and `xch1` on `mainnet` so farmers never accidentally configure cross-network addresses.
4. **Handle `push_tx` `PENDING` Without Double-Paying**: Full-node `push_tx` can return `{ "success": true, "status": "PENDING" }` when an ancestor is in mempool, or `{ "success": false, "structured_error": { "data": { "error": "..." } } }` on rejection. Never re-mint a duplicate payout bag while a prior bag is in mempool.

### Example: End-to-End Verification & MCP Tool Call
```bash
# 1. Verify a farmer's DataLayer Merkle proof statelessly
PROOF=$(curl -sS https://vast.farm/api/dl/proof/farmer/0x1111111111111111111111111111111111111111111111111111111111111111)
ROOT=$(echo "$PROOF" | jq -r .root_hash)
curl -sS -X POST https://vast.farm/api/dl/verify \
  -H "Content-Type: application/json" \
  -d "{\"proof\": $PROOF, \"expected_root_hash\": \"$ROOT\"}" | jq .

# 2. List all 10 MCP tools & 4 vast://* resources
curl -sS -X POST https://vast.farm/api/mcp \
  -H "Content-Type: application/json" \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list","params":{}}' | jq .
```
