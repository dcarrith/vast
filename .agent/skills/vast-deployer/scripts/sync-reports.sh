#!/bin/bash
set -e

echo "Syncing reports to Kubernetes pods..."

# Get all running vast-web pod names
PODS=$(kubectl get pods -n vast --no-headers -o custom-columns=":metadata.name" | grep "^vast-web-")

if [ -z "$PODS" ]; then
    echo "ERROR: No vast-web pods found in namespace 'vast'"
    exit 1
fi

REPORT_DIR="public/reports"
COVERAGE_DIR="public/coverage"

if [ ! -d "$REPORT_DIR" ]; then
    echo "ERROR: No reports directory found. Run test.sh, scan.sh, and analyze.sh first."
    exit 1
fi

for POD in $PODS; do
    echo "  → Syncing to $POD..."

    # Copy each report file individually to avoid nested directory issues
    for FILE in "$REPORT_DIR"/*; do
        if [ -f "$FILE" ]; then
            kubectl cp "$FILE" "vast/$POD:/var/www/html/$REPORT_DIR/$(basename "$FILE")"
        fi
    done

    # Copy coverage HTML if it exists
    if [ -d "$COVERAGE_DIR" ]; then
        # Remove old coverage dir in pod and copy fresh
        kubectl exec -n vast "$POD" -- rm -rf /var/www/html/public/coverage 2>/dev/null || true
        kubectl cp "$COVERAGE_DIR" "vast/$POD:/var/www/html/public/coverage"
    fi

    # Copy frontend coverage HTML if it exists
    if [ -d "public/frontend-coverage" ]; then
        kubectl exec -n vast "$POD" -- rm -rf /var/www/html/public/frontend-coverage 2>/dev/null || true
        kubectl cp "public/frontend-coverage" "vast/$POD:/var/www/html/public/frontend-coverage"
    fi

    echo "    ✓ $POD synced"
done

echo ""
echo "Reports Synced."
echo "All vast-web pods now have the latest reports."
