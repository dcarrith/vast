#!/bin/bash
set -euo pipefail

VERSION="$(tr -d '[:space:]' < VERSION)"
echo "Running Vitest Frontend, SemVer Lockstep & Serverless DIG Crypto Tests for Vast.Farm v${VERSION}..."

mkdir -p public/reports public/frontend-coverage

node scripts/build-llms-full.mjs --check
npx vitest run --coverage 2>&1 | tee /tmp/frontend-test-output.txt

VAST_REL_VERSION="$VERSION" python3 -c '
import json, os
from datetime import datetime

ver = os.environ.get("VAST_REL_VERSION", "0.0.0")
summary_path = "public/frontend-coverage/coverage-summary.json"
stmts = lines = funcs = branches = "n/a"
if os.path.exists(summary_path):
    total = json.load(open(summary_path)).get("total", {})
    s_pct = total.get("statements", {}).get("pct", 0)
    l_pct = total.get("lines", {}).get("pct", 0)
    f_pct = total.get("functions", {}).get("pct", 0)
    b_pct = total.get("branches", {}).get("pct", 0)
    stmts, lines, funcs, branches = f"{s_pct}%", f"{l_pct}%", f"{f_pct}%", f"{b_pct}%"

md = f"""# Frontend & Serverless dApp Test Report — Vast.Farm v{ver} (Vitest + V8)

**Generated**: {datetime.now().strftime("%Y-%m-%d %H:%M:%S")}
**Release**: `v{ver}`
**Status**: ✅ **ALL SUITES PASSED**

| Metric | Coverage |
|--------|----------|
| Lines | {lines} |
| Statements | {stmts} |
| Functions | {funcs} |
| Branches | {branches} |

## Verified Capabilities (`v{ver}`)
- SemVer 2.0.0 lockstep verification across `VERSION`, `package.json`, `Cargo.toml`, Dockerfiles, and K8s manifests (`vast-pool:v{ver}`)
- Green Matrix terminal theme, pauseable `MatrixRainCanvas` digital rain (`WCAG 2.2.2`), and `PixelAvatar` sprites
- Console 30d Dual-Series Poolspace, Difficulty, ETW, PoS 2.0 `k`-Size (`k18..k28` + `k32`), and Strength (`s=2..32`) charts
- 5-tab `FarmerHubView` (Harvester -> Diamond -> Pool topology SVG, 24h partials, proof-time latency thresholds, luck cadence, and 6m payouts)
- DID-gated `VASTADMIN` Founder `/admin` portal (`did:chia:txch1377s2ss...`) with `403` public report lockdown
- Client-side Chia `Secure-The-Bag` SHA-256 CLVM tree verification & `SpendBundle` unwinding
- Client-side Chia DataLayer Merkle proof verification & 1-byte tamper rejection
- Chia 3.0 PoS 2.0 `CHIP-0048` / `chia plots create2` interactive simulator
- Accessible `ResponsiveTable`, `AccessibleTabs`, `CopyButton`, and native `<dialog>` primitives
"""
open("public/reports/frontend-test-report.md", "w").write(md)
print("Wrote: public/reports/frontend-test-report.md")
'

echo "Frontend Tests Complete (v${VERSION})."
