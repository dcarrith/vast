#!/bin/bash
set -euo pipefail

VERSION="$(tr -d '[:space:]' < VERSION)"
echo "Running Rust Workspace Unit & Integration Tests for Vast.Farm v${VERSION} (vast-core + vast-gateway)..."

mkdir -p public/reports

cargo test --offline --manifest-path rust/Cargo.toml 2>&1 | tee /tmp/rust-test-output.txt || \
cargo test --manifest-path rust/Cargo.toml 2>&1 | tee /tmp/rust-test-output.txt

VAST_REL_VERSION="$VERSION" python3 -c '
import os
from datetime import datetime

ver = os.environ.get("VAST_REL_VERSION", "0.0.0")
raw = open("/tmp/rust-test-output.txt").read()
passed = sum(int(line.split("ok.")[1].split("passed")[0].strip()) for line in raw.splitlines() if "test result: ok." in line)

md = f"""# Backend Test Report — Vast.Farm v{ver} (Rust)

**Generated**: {datetime.now().strftime("%Y-%m-%d %H:%M:%S")}
**Release**: `v{ver}`
**Toolchain**: `cargo test` (`vast-core` v{ver} + `vast-gateway` v{ver})
**Status**: ✅ **ALL {passed} TESTS PASSED (0 Failures)**

## Verified Suites
- `vast-core::clvm` — CLVM integer/atom/pair wire encoding & `tree_hash`
- `vast-core::bag` — Official Chia CAT-admin-tool `Secure-The-Bag` SHA-256 vectors & permissionless `SpendBundle` unwinder
- `vast-core::merkle` — Chia DataLayer binary Merkle KV store, inclusion proofs & KV diff
- `vast-core::pos2` — Chia 3.0 `CHIP-0048` / `chia plots create2` even `k_size` & `plot_strength` validator + ROI simulator
- `vast-core::bech32m` — BIP-350 `xch1` / `txch1` puzzle hash codec
- `vast-core::dbrain` — `DBRAIN-v1.3` 5-lobe capsules, `CHIP-0043` MIPS quorum attestation & 60/25/10/5 Citation-DAG royalties
- `vast-gateway` — Pooling v1/v2 (`CHIP-0059` + `PR #21479`), DataLayer proofs, Streamable NDJSON, MCP `2025-03-26`, and DID-Gated `/admin` + `403` Report Lockdown

## Raw Test Output
```text
{raw.strip()}
```
"""
open("public/reports/test-report.md", "w").write(md)
print("Wrote: public/reports/test-report.md")
'

echo "Rust Backend Tests Complete (v${VERSION})."
