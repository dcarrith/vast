#!/usr/bin/env bash
# ==============================================================================
# vast.farm & Decentralized Pool dApp — Dashboard Provisioner -> 'monitoring'
# ==============================================================================
set -euo pipefail

OBS_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
DASH_DIR="${OBS_DIR}/dashboards"
DRY_RUN=false
if [[ "${1:-}" == "--dry-run" ]]; then
  DRY_RUN=true
fi

CM_YAML="$(
  kubectl create configmap grafana-dashboard-vast \
    -n monitoring \
    --from-file=vast-01-chia-pool-overview.json="${DASH_DIR}/vast-01-chia-pool-overview.json" \
    --from-file=vast-02-decentralized-dapp-dig.json="${DASH_DIR}/vast-02-decentralized-dapp-dig.json" \
    --dry-run=client -o yaml \
  | kubectl label --local -f - grafana_dashboard="1" app.kubernetes.io/part-of="vast" -o yaml \
  | kubectl annotate --local -f - grafana_folder="09 - vast.farm & Decentralized Pool dApp" -o yaml
)"

if [[ "$DRY_RUN" == "true" ]]; then
  echo "$CM_YAML"
  exit 0
fi

echo "$CM_YAML" | kubectl apply -f -
echo "✓ Provisioned 2 vast.farm & Decentralized Pool dApp dashboards into namespace 'monitoring'"
