#!/bin/bash
set -e

IMAGE="vast-pool:latest"

echo "Scanning $IMAGE for vulnerabilities..."

if command -v trivy &> /dev/null; then
    trivy image $IMAGE
elif command -v grype &> /dev/null; then
    grype $IMAGE
else
    echo "No scanner found. Please install trivy or grype."
    exit 1
fi

echo "Scan Complete."
