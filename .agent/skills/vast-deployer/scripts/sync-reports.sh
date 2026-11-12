#!/bin/bash
set -euo pipefail

VERSION="$(tr -d '[:space:]' < VERSION)"
echo "Syncing reports for Vast.Farm v${VERSION} to Kubernetes pods..."

PODS=$(kubectl get pods -n vast -l app=vast,tier=web --no-headers -o custom-columns=":metadata.name")

if [ -z "$PODS" ]; then
    echo "ERROR: No vast-web pods found in namespace 'vast'"
    exit 1
fi

REPORT_DIR="public/reports"

for POD in $PODS; do
    echo "  → Syncing reports to $POD:/var/lib/vast/reports..."
    for FILE in "$REPORT_DIR"/*; do
        if [ -f "$FILE" ]; then
            kubectl cp "$FILE" "vast/$POD:/var/lib/vast/reports/$(basename "$FILE")"
        fi
    done
    echo "    ✓ $POD synced"
done

echo "All vast-web pods now serve the latest v${VERSION} audit & security reports (DID-gated via /admin)."
