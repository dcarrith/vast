#!/bin/bash
set -euo pipefail

VERSION="$(tr -d '[:space:]' < VERSION)"
echo "Running Rust Clippy Static Analysis for Vast.Farm v${VERSION} (strict -D warnings)..."

mkdir -p public/reports

cargo clippy --offline --manifest-path rust/Cargo.toml --all-targets -- -D warnings 2>&1 | tee /tmp/clippy-output.txt || \
cargo clippy --manifest-path rust/Cargo.toml --all-targets -- -D warnings 2>&1 | tee /tmp/clippy-output.txt

VAST_REL_VERSION="$VERSION" python3 -c '
import json, os
from datetime import datetime

ver = os.environ.get("VAST_REL_VERSION", "0.0.0")
md = f"""# Static Analysis Report — Vast.Farm v{ver} (`cargo clippy`)

**Generated**: {datetime.now().strftime("%Y-%m-%d %H:%M:%S")}
**Release**: `v{ver}`
**Command**: `cargo clippy --all-targets -- -D warnings`
**Result**: ✅ **0 Warnings / 0 Errors**

All crates (`vast-core` v{ver} and `vast-gateway` v{ver}) passed strict Rust borrow-checker, type-safety, and Clippy lint verification with `-D warnings`.
"""
open("public/reports/analysis-report.md", "w").write(md)
open("public/reports/analysis-report.json", "w").write(json.dumps({"version": ver, "errors": 0, "warnings": 0, "tool": "cargo-clippy"}))
print("Wrote: public/reports/analysis-report.md")
'

bash "$(dirname "${BASH_SOURCE[0]}")/no-more-slop.sh"

echo "Static Analysis & NoMoreSlop Gate Complete (v${VERSION})."
