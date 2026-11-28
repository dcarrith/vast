---
name: no-more-slop-gate
description: >-
  Enforces the NoMoreSlop.com dual-layer quality gate (30% deterministic CLI scanners + 70% design/logic/security review) before shipping backend, protocol, or frontend changes. Use before finalizing multi-file features, new endpoints, cryptographic/auth flows, or React/JSX & Rust updates.
---

# NoMoreSlop Pre-Ship Quality Gate (`nomoreslop.com`)

Automated linters and vulnerability scanners catch roughly **30%** of AI-generated issues (syntax, CVEs, unused exports, structural clones, deterministic UI tells). The remaining **70%** are **design-level, domain-logic, and fail-open security flaws** that pass every scanner cleanly. Run both layers before shipping (`npm run slop:check` / `./.agent/skills/vast-deployer/scripts/no-more-slop.sh`).

---

## Layer 1: Deterministic Anti-Slop Scanners (The 30% Floor)

Run applicable scanners against touched directories before concluding a feature:

1. **Frontend UI & AI-Tell Detector (`impeccable`)**:
   ```bash
   impeccable detect --json resources/js/
   ```
   - Flags 62 deterministic UI anti-patterns: WCAG AA contrast failures, nested card kits, tracked-out ALL-CAPS eyebrows above every heading, tiny touch targets, bounce/layout transitions, and generic AI color tells.
   - Respect incumbent brand/design systems (`ThemeContext.jsx` Green Matrix / Plasma / Void terminal tokens) when refining an existing page; fix genuine contrast, hierarchy, touch-target, and copy issues without breaking established site identity.

2. **Dead Code, Unused Exports & Architecture Drift (`fallow` & `knip`)**:
   ```bash
   NO_COLOR=1 fallow dead-code
   knip --no-progress
   ```
   - Zero unreferenced helper files, dead exports, or stray dependencies left behind by iterative edits.

3. **Copy/Paste Structural Clone Check (`jscpd`)**:
   ```bash
   jscpd --min-lines 12 --min-tokens 90 --threshold 0 --exit-code 1 resources/js rust/vast-core/src rust/vast-gateway/src scripts
   ```
   - Extract shared protocol/validation/SQLite helpers instead of copy-pasting multi-line blocks across routes, views, or crates.

4. **Secret & `.env` Hygiene**:
   ```bash
   git status --short && git ls-files | grep -E '^\.env$|/\.env$|\.env\.' | grep -vE '^\.env\.example$' || true
   ```
   - Never commit `.env` files, private keys, live bearer tokens, or machine-local paths.

---

## Layer 2: Logic, Protocol & Security Checklist (The 70% Automated Tools Miss)

Audit every new or modified endpoint, parser, and UI control against these 7 domain-logic failure modes:

1. **Rate Limiting Defaults to ON**:
   - Public HTTP/JSON-RPC endpoints (`POST|PUT|PATCH|DELETE /api/*`, `/partial`, `/v2/partial`, `/farmer`, `/v2/farmer`, `/v2/auth`, `POST /api/mcp`) MUST enforce per-IP `HMAC-SHA256` rate limiting **by default** (`HTTP 429` + `Retry-After: 60`, bounded `10,000`-bucket FIFO eviction, and `VAST_TRUST_PROXY` opt-in `X-Forwarded-For` spoof protection).
2. **Authenticated Encryption & Non-Predictable Keys**:
   - Secrets, bearer tokens, and pairing URIs (`buildWalletConnectChip0002Uri`, `VAST_AUTH_SECRET`) MUST derive keys from OS/WebCrypto CSPRNG entropy and verify 256-bit `HMAC-SHA256` tags in constant time (`mac.verify_slice`) — never predictable URLs, `storeId` hashes, or hardcoded fallback strings.
3. **SSRF Hostname Allowlisting + Transport Hygiene**:
   - External URLs/URIs (`validate_external_endpoint`, `validateExternalEndpointClient`) MUST block loopback, RFC-1918 private ranges, link-local `169.254.169.254`, `.svc.cluster.local`, embedded credentials, and sensitive Chia daemon/RPC ports (`8555`, `8559`, `8560`, `8562`, `9256`, `9257`).
4. **Fail-Closed Integrity Verification (Zero Silent Fallback on Missing Digests)**:
   - DataLayer Merkle proofs (`verify_merkle_proof`), `Secure-The-Bag` CLVM coin trees, and `CHIP-0043` MIPS quorum attestations MUST verify 32-byte `SHA-256` digests before consumption and **fail closed** when a required digest or signature is missing, malformed, or mismatched.
5. **No Public Enumeration Oracles**:
   - Public lookup endpoints (`POST /api/mcp` `resources/read`, `tools/call`) MUST return uniform JSON-RPC `-32602` protocol error codes rather than leaking internal filesystem paths or private store state, while `/reports/*` enforces `403 Forbidden`.
6. **Zero Silent Catch Swallowing (`marko` Rule)**:
   - Never write empty `catch {}` blocks that turn server `4xx`/`429` rejections or corrupt user file imports into fake local successes or silent no-ops; document non-critical offline/serverless `/dApp/` fallbacks explicitly.
7. **Plain, Actionable UI Copy (`frontend-design` / `impeccable` Rule)**:
   - Buttons state the exact verb + object (`Verify L1 & Unwind`, `Recall Capsules`, `Verify Founder DID & Unlock`); errors state what failed and how to fix it without apologizing or rendering raw Markdown backtick clutter.
