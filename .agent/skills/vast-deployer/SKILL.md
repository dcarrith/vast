---
name: vast-deployer
description: >
  Deploys the Vast.Farm Chia Pool application (Rust Axum Gateway + WebAssembly + Chia 3.0 PoS 2.0 + Chia DataLayer + DIG Network Serverless Capsule + DID-Gated Founder Admin) to a local or production Kubernetes cluster (`kind`) using strict SemVer 2.0.0 release governance. Includes SemVer lockstep synchronization, immutable `:vX.Y.Z` multi-stage Rust/WASM/Node22/Alpine3.21 container builds, Chia Pooling v1 & v2 consensus engine deployment, `cargo test` & `vitest` coverage reports, `cargo clippy` static analysis, and Trivy security scanning.
---

# Vast Deployer Skill (SemVer 2.0.0 — Rust + Chia 3.0 PoS 2.0 + DataLayer + DIG + DID Admin)

Packages, versions, tests, audits, and deploys the Vast.Farm decentralized Chia pool to Kubernetes following strict **Semantic Versioning 2.0.0** (`MAJOR.MINOR.PATCH`).

## Architecture

- **`vast-web` (`rust/vast-gateway` + `rust/vast-core`)**: Hardened non-root (`uid=1001`) `alpine:3.21` container running a compiled Rust `axum` + `tokio` + `rusqlite` (WAL) + `vast_core.wasm` binary (~7.2 MiB RSS, ~20 MB image, 0 CVEs). Replaces PHP-FPM, Nginx, Supervisor, MariaDB, Redis, Laravel Worker, and Laravel Reverb.
- **`vast-engine`**: Chia 2.7.x Pooling Protocol v1 consensus engine (`vast-engine.vast.svc.cluster.local:8443`).
- **`vast-engine-v2`**: Chia 3.0 Proof-of-Space 2.0 (`CHIP-0048` / `CHIP-0059` + `BagService`) Pooling Protocol v2 consensus engine (`vast-engine-v2.vast.svc.cluster.local:8443`).
- **Chia DataLayer & DIG Network Capsule (`/dApp/` + `/dig.json` + `/api/dl/*`)**: Self-contained serverless dApp & SHA-256 Merkle KV store enabling client-side balance verification and permissionless CLVM `Secure-The-Bag` `SpendBundle` unwinding without trusting any server.
- **DID-Gated Founder `/admin` Vault (`VASTADMIN`)**: Restricts `/api/admin/*` and `/api/reports` to Founder DID `did:chia:txch1377s2ss0n6wh0z29rxny7dlyjf8akt2hstrwnsknxzjaflm04sfsuz5c96` (`VAST_ADMIN_DIDS`), while direct `/reports/*` returns `403 Forbidden`.
- **Agentic Telemetry, `dbrain.to` Cortex Bridge & MCP (`GET /api/stream` + `/api/dbrain/*` + `/api/agents/*` + `POST /api/mcp`)**: Unbuffered Streamable HTTP NDJSON telemetry, Model Context Protocol (`2025-03-26`) JSON-RPC 2.0 server (10 tools), and cross-namespace `DBRAIN-v1.3` (`http://dbrain-web.dbrain.svc.cluster.local:80/api/mcp`) integration.
  - *Operational Note (Self-Annealed)*: `vast-gateway` enforces a strict `2 MiB` streaming byte ceiling (`4.8s` timeout) in `call_dbrain_mcp` and probes `GET /api/health` (`< 5 ms`, `< 2 KB`) across `dolfactory-web`, `dthalamus-web`, `dbrain-web`, and `liquidish-web` (`Host: shi.liquidi.sh`) so steady-state pod RSS stays ~5–8 MiB even when `dbrain.to` holds thousands of capsules.
  - *TLS / Ingress Note (Self-Annealed)*: `04-issuer.yaml` and `30-ingress.yaml` use `ClusterIssuer/letsencrypt-prod` with isolated per-host TLS secrets (`vast-farm-tls` and `www-vast-farm-tls`).

## SemVer 2.0.0 Governance Rules (MANDATORY)

Every `vast-deployer` rollout MUST follow Semantic Versioning 2.0.0 (`https://semver.org`):

1. **Single Canonical Version (`VERSION` + `CHANGELOG.md`)**:
   - **MAJOR (`--bump major`)**: Incompatible Chia Pooling protocol, REST/MCP API, or DataLayer/DIG capsule schema changes.
   - **MINOR (`--bump minor`)**: Backward-compatible new features, dashboards, visualizations, MCP tools, or protocol extensions.
   - **PATCH (`--bump patch`)**: Backward-compatible bug fixes, performance tuning, or base-image CVE remediations.
   - Update `CHANGELOG.md` for every release and commit with a Conventional Commit (`feat(...)`, `fix(...)`, `chore(release): ...`) + annotated Git tag `vX.Y.Z`.
2. **Zero-Drift Lockstep (`scripts/version.mjs` / `version.sh`)**:
   - `VERSION`, `package.json`, `rust/vast-core/Cargo.toml`, `rust/vast-gateway/Cargo.toml`, `rust/Cargo.lock`, `resources/js/lib/seedCapsule.js`, all 3 Dockerfiles (`ARG VAST_VERSION` + OCI `org.opencontainers.image.*` labels), `02-configmap.yaml`, and all 3 Kubernetes Deployment manifests (`10-deployment-web.yaml`, `13-deployment-engine.yaml`, `14-deployment-engine-v2.yaml`) are locked to the exact same SemVer string.
   - `vast-gateway` reads `env!("CARGO_PKG_VERSION")` at compile time so `/api/health`, `/api/dashboard`, `/dig.json`, `/api/stream`, and `/api/mcp` never drift from `Cargo.toml`.
3. **Immutable Image Tags (Never `:latest` in K8s Manifests)**:
   - Kubernetes Deployments pin immutable SemVer tags (`vast-pool:vX.Y.Z`, `vast-engine:vX.Y.Z`, `vast-engine-v2:vX.Y.Z`) and record rollout provenance via `kubernetes.io/change-cause="vast-deployer release vX.Y.Z (<git-sha>)"`.
   - `deploy.sh` automatically runs `version.mjs --check` before building and aborts if drift or `:latest` tags are present in Kubernetes manifests.

## Workflows

### 1. SemVer Lockstep Check or Bump
```bash
# Verify all 13 files are synchronized and K8s manifests avoid :latest
./.agent/skills/vast-deployer/scripts/version.sh --check

# Bump version (patch | minor | major) across all 13 files
./.agent/skills/vast-deployer/scripts/version.sh --bump patch
```

### 2. Backend Rust Unit & Integration Tests
```bash
./.agent/skills/vast-deployer/scripts/test.sh
```

### 3. Frontend, SemVer Lockstep & Serverless dApp Tests (Vitest + V8 Coverage)
```bash
./.agent/skills/vast-deployer/scripts/test-frontend.sh
```

### 4. Static Analysis & NoMoreSlop Quality Gate (`cargo clippy` + `impeccable` + `fallow` + `knip` + `jscpd`)
```bash
./.agent/skills/vast-deployer/scripts/analyze.sh
# Or run the standalone NoMoreSlop Dual-Layer Quality Gate directly:
./.agent/skills/vast-deployer/scripts/no-more-slop.sh
```

### 5. Build and Deploy Immutable SemVer Release to `kind` (Includes Grafana Dashboards)
```bash
# Deploy current VERSION (or pass --bump patch|minor|major and --tag)
./.agent/skills/vast-deployer/scripts/deploy.sh --tag

# Hot-reload only the vast.farm & Decentralized dApp Grafana dashboards into https://grafana.cerebreal.ai:
bash /Users/dcarrith/Repositories/vast/observability/provision-dashboards.sh
```
See `observability/OBSERVABILITY.md` for full details on `vast-01-chia-pool-overview.json` and `vast-02-decentralized-dapp-dig.json`.

### 6. Container Security Scan (`trivy image vast-pool:v<VERSION>`)
```bash
./.agent/skills/vast-deployer/scripts/scan.sh
```

### 7. Sync Audit Reports to Running Pods (DID-Gated via `/admin`)
```bash
./.agent/skills/vast-deployer/scripts/sync-reports.sh
```
