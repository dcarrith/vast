# NoMoreSlop Pre-Ship Quality Gate Report — Vast.Farm v3.4.1

**Generated**: 2026-11-29T16:43:48Z
**Release**: `v3.4.1`
**Status**: ✅ **ALL LAYER-1 SCANNERS & LAYER-2 SECURITY CONTROLS PASSED**

## Layer 1 — Deterministic Anti-Slop Scanners (30% Floor)
| Scanner | Scope | Findings | Result |
| :--- | :--- | :---: | :---: |
| `impeccable detect --json` | `resources/js/` | `0` | ✅ PASS |
| `fallow dead-code` | Workspace JS/JSX & `package.json` | `0` | ✅ PASS |
| `knip --no-progress` | `resources/**`, `scripts/*.mjs`, `package.json` | `0` | ✅ PASS |
| `jscpd --min-lines 12 --min-tokens 90` | `resources/js`, `rust/`, `scripts/` | `0` | ✅ PASS |
| Secret & `.env` Git Hygiene | `git ls-files` | `0` | ✅ PASS |

## Layer 2 — Domain Logic, Protocol & Security Controls (70% Ceiling)
1. **Default-ON Per-IP Rate Limiting**: Enforced across `POST|PUT|PATCH|DELETE` on `/api/*`, `/partial`, `/v2/partial`, `/farmer`, `/v2/farmer`, `/v2/auth`, and `POST /api/mcp` (`HTTP 429` + `Retry-After: 60`, `30/min` `admin-verify` bucket, `10,000`-bucket FIFO eviction, `VAST_TRUST_PROXY` `X-Forwarded-For` spoof immunity, `/metrics` `vast_http_write_blocks_total`).
2. **CSPRNG Keys & Constant-Time MACs**: 256-bit OS/WebCrypto CSPRNG keys for `VAST_AUTH_SECRET` runtime fallback and `buildWalletConnectChip0002Uri` (`topic` + `symKey`), plus constant-time 32-byte `HmacSha256::verify_slice` on Founder Admin tokens.
3. **SSRF Host & Port Allowlisting**: Blocks loopback, RFC-1918, `169.254.169.254`, `.svc.cluster.local`, embedded credentials, and external Chia daemon ports (`8555`, `8559`, `8560`, `8562`, `9256`, `9257`).
4. **Fail-Closed Cryptographic Verification**: 32-byte SHA-256 DataLayer Merkle inclusion proofs, `Secure-The-Bag` CLVM coin trees, and `CHIP-0043` MIPS Clear-Sign attestations reject malformed or tampered inputs.
5. **Anti-Enumeration Protocol Hygiene**: Uniform JSON-RPC `-32602` error envelopes on `/api/mcp` lookups and strict `403 Forbidden` on `/reports/*`.
6. **Zero Silent Catch Swallowing**: Gateway `4xx`/`429` rejections and malformed `.dig-capsule.json` imports surface actionable alerts rather than silently fabricating local successes.
7. **Accessible Craft-Floor UI**: `0` `impeccable` anti-patterns, pauseable `MatrixRainCanvas` (`WCAG 2.2.2`), deferred field validation, and `0` literal backtick clutter.
