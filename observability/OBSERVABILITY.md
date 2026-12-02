# `vast.farm` & Decentralized Pool `dApp` — Grafana Observability Guide

This directory contains the Grafana dashboard provisioning JSONs for **`vast.farm`** (Chia 3.0 Proof-of-Space 2.0 Pool) and **`https://vast.farm/dApp/`** (the self-contained serverless **DIG-Network-Capsule** decentralized pool dApp), deployed into the **consolidated `monitoring` stack** (`https://grafana.cerebreal.ai` / `https://grafana.higgs.global`, managed by `/Users/dcarrith/Repositories/cerebrealai` and `iscerebrealai-deployer`).

---

## 1. Provisioned Dashboards (`ConfigMap/grafana-dashboard-vast`, folder `09 - vast.farm & Decentralized Pool dApp`)

1. `dashboards/vast-01-chia-pool-overview.json` (`uid: vast-chia-pool-v1`) — **`vast.farm — 1. Chia 3.0 PoS 2.0 Pool, Farmers, Consensus Engines & Secure-The-Bag`**
   - Tracks active PlotNFT farmers, effective PoS 2.0 vs raw TiB, PoS 2.0 point share %, Chia netspace EiB, blocks farmed, ETW hours, CLVM `Secure-The-Bag` payout trees, `/partial` & `/v2/*` protocol throughput, and `vast-web` / `vast-engine` / `vast-engine-v2` container telemetry.
2. `dashboards/vast-02-decentralized-dapp-dig.json` (`uid: vast-decentralized-dapp-v1`) — **`vast.farm/dApp — 2. Decentralized DIG Capsule, Chia DataLayer Singleton & Peer Mesh`**
   - Dedicated dashboard for the decentralized pool dApp: tracks `DIG-Network-Capsule` verification status, `/dApp/index.html` self-contained bundle size, SHA-256 pinned manifest assets, Chia DataLayer Singleton Merkle epoch & KV entries, `/dApp/*` loads, `/api/dl/*` client-side Merkle proof verifications, external `dig://` / IPFS peer mirror CORS requests, `CHIP-0043` DID quorum agents, and HPA concurrency saturation.

---

## 2. Automatic Deployment via `vast-deployer`

Running `./.agent/skills/vast-deployer/scripts/deploy.sh` automatically executes `observability/provision-dashboards.sh` when namespace `monitoring` is present.

---

## 3. Standalone Dashboard Update (For Humans & AI Agents)

```bash
# 1. Dry-run YAML preview:
bash /Users/dcarrith/Repositories/vast/observability/provision-dashboards.sh --dry-run

# 2. Live hot-reload into central Grafana (<= 10s via dashboards-sidecar):
bash /Users/dcarrith/Repositories/vast/observability/provision-dashboards.sh
```
