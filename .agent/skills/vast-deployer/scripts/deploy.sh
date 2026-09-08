#!/bin/bash
#
# Vast Chia Pool Deployment Script
#
# Usage:
#   ./deploy.sh [--dry-run] [--skip-build] [--scanners] [--fresh]
#
#   --dry-run      Print k8s manifests without applying
#   --skip-build   Skip Docker build (reuse existing images)
#   --scanners     Also build + deploy NeuroSploit (opt-in; the scanner set is
#                  NOT deployed by default — see the neurosploit-backend
#                  crash-loop history in the vast namespace)
#   --fresh        Run migrate:fresh --seed (DESTRUCTIVE: drops and reseeds
#                  all pool data). Default deploys only run
#                  `php artisan migrate --force` (non-destructive).
#
# Layout:
#   resources/k8s/          main stack (always applied)
#   resources/k8s-seed/     destructive fresh-seed job (only with --fresh)
#   resources/k8s-scanners/ NeuroSploit (only with --scanners)
# kubectl applies directories recursively, so the optional sets live in
# sibling directories and are never part of the blanket apply.
#
set -euo pipefail

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Flags
DRY_RUN=false
SKIP_BUILD=false
DEPLOY_SCANNERS=false
FRESH_SEED=false

# Parse arguments
for arg in "$@"; do
    case $arg in
        --dry-run) DRY_RUN=true ;;
        --skip-build) SKIP_BUILD=true ;;
        --scanners) DEPLOY_SCANNERS=true ;;
        --fresh) FRESH_SEED=true ;;
        *) echo -e "${RED}Unknown option: $arg${NC}"; exit 1 ;;
    esac
done

if [ "$DRY_RUN" = true ]; then
    echo -e "${YELLOW}[DRY RUN] Will print manifests, not apply.${NC}"
fi

SKILL_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
K8S_DIR="$SKILL_DIR/resources/k8s"
K8S_SEED_DIR="$SKILL_DIR/resources/k8s-seed"
K8S_SCANNERS_DIR="$SKILL_DIR/resources/k8s-scanners"
CLUSTER_NAME="kind"
NAMESPACE="vast"
CHIA_NAMESPACE="chia"

echo "============================================"
echo "  Vast Chia Pool Deployment"
echo "============================================"
echo "Cluster:         $CLUSTER_NAME"
echo "Namespace:       $NAMESPACE"
echo "Skip build:      $SKIP_BUILD"
echo "Deploy scanners: $DEPLOY_SCANNERS"
echo "Fresh seed:      $FRESH_SEED"
echo ""

# Check Docker is running
if ! docker info >/dev/null 2>&1; then
    echo -e "${RED}Error: Docker is not running. Start Docker first.${NC}"
    exit 1
fi

# Check kubectl is available
if ! command -v kubectl &> /dev/null; then
    echo -e "${RED}Error: kubectl not found. Install kubectl first.${NC}"
    exit 1
fi

# Check current context
CURRENT_CONTEXT=$(kubectl config current-context 2>/dev/null || echo "unknown")
echo "Current kubectl context: $CURRENT_CONTEXT"
echo ""

# ============================================
# BUILD PHASE
# ============================================
if [ "$SKIP_BUILD" = false ]; then
    echo "============================================"
    echo "  BUILD PHASE"
    echo "============================================"

    # Build the main pool image (Laravel site)
    echo "Building Pool Image..."
    docker build \
        -t vast-pool:latest \
        -f "$SKILL_DIR/resources/Dockerfile" \
        --build-arg VITE_REVERB_APP_KEY=vast-reverb-key \
        --build-arg VITE_REVERB_HOST=vast.farm \
        --build-arg VITE_REVERB_PORT=443 \
        --build-arg VITE_REVERB_SCHEME=https \
        .

    # Build the pool protocol engine (v1) image
    echo "Building Pool Engine Image..."
    docker build \
        -t vast-engine:latest \
        -f "$SKILL_DIR/resources/Dockerfile.engine" \
        .

    # Build the pool2 (Chia 3.0 / PoS2) pool protocol engine (v2) image
    echo "Building Pool Engine V2 Image..."
    docker build \
        -t vast-engine-v2:latest \
        -f "$SKILL_DIR/resources/Dockerfile.engine-v2" \
        .

    # Build the NeuroSploit scanner image (opt-in only)
    if [ "$DEPLOY_SCANNERS" = true ]; then
        echo "Building NeuroSploit Image..."
        docker build \
            -t neurosploit:latest \
            -f "$SKILL_DIR/resources/Dockerfile.neurosploit" \
            "$SKILL_DIR/resources"
    fi

    echo "Loading images into Kind cluster..."
    kind load docker-image vast-pool:latest --name "$CLUSTER_NAME"
    kind load docker-image vast-engine:latest --name "$CLUSTER_NAME"
    kind load docker-image vast-engine-v2:latest --name "$CLUSTER_NAME"
    if [ "$DEPLOY_SCANNERS" = true ]; then
        kind load docker-image neurosploit:latest --name "$CLUSTER_NAME"
    fi
else
    echo "Skipping build (using existing images)."
fi

# ============================================
# DRY RUN PHASE
# ============================================
if [ "$DRY_RUN" = true ]; then
    echo ""
    echo "============================================"
    echo "  DRY RUN — Printing Manifests"
    echo "============================================"
    for f in "$K8S_DIR"/*.yaml; do
        echo ""
        echo "----- $f -----"
        cat "$f"
    done
    if [ "$FRESH_SEED" = true ]; then
        for f in "$K8S_SEED_DIR"/*.yaml; do
            echo ""
            echo "----- $f (only applied with --fresh) -----"
            cat "$f"
        done
    fi
    if [ "$DEPLOY_SCANNERS" = true ]; then
        for f in "$K8S_SCANNERS_DIR"/*.yaml; do
            echo ""
            echo "----- $f (only applied with --scanners) -----"
            cat "$f"
        done
    fi
    echo ""
    echo -e "${YELLOW}[DRY RUN] No changes applied.${NC}"
    exit 0
fi

# ============================================
# DEPLOY PHASE
# ============================================
echo ""
echo "============================================"
echo "  DEPLOY PHASE"
echo "============================================"

# Ensure the Chia TLS secrets (CA + per-service certs) exist in the vast
# namespace so web/engine pod mounts resolve immediately at apply time.
echo "Ensuring Chia TLS secrets exist in $NAMESPACE..."
for secret in chia-ca-secret chia-certificates-secret; do
    if ! kubectl get secret "$secret" -n "$NAMESPACE" >/dev/null 2>&1; then
        kubectl get secret "$secret" -n "$CHIA_NAMESPACE" -o yaml \
            | sed "s/namespace: $CHIA_NAMESPACE/namespace: $NAMESPACE/" \
            | kubectl apply -n "$NAMESPACE" -f -
    fi
done

# Preload the NeuroSploit image into the dind daemon (scanner sidecars pull
# it via HTTP from the in-cluster dind). Only relevant with --scanners.
if [ "$DEPLOY_SCANNERS" = true ]; then
    echo "Preloading NeuroSploit image into in-cluster dind daemon..."
    DIND_IP=$(kubectl get pod -n "$NAMESPACE" -l app=dind -o jsonpath='{.items[0].status.podIP}' 2>/dev/null || true)
    if [ -n "$DIND_IP" ]; then
        docker save neurosploit:latest | kubectl exec -i -n "$NAMESPACE" dind-0 -- sh -c "apk add --no-cache xz >/dev/null 2>&1; cat | docker load" 2>/dev/null || \
        docker save neurosploit:latest | kubectl exec -i -n "$NAMESPACE" dind-0 -- cat > /tmp/neurosploit.tar && \
        kubectl exec -n "$NAMESPACE" dind-0 -- docker load < /tmp/neurosploit.tar || \
        echo -e "${YELLOW}Warning: Could not preload NeuroSploit into dind (dind may not be ready).${NC}"
    else
        echo -e "${YELLOW}Warning: dind pod not found. NeuroSploit sidecars may fail to pull.${NC}"
    fi
fi

# Job specs are immutable — re-applying an existing Job is a no-op, so delete
# the one-shot migrate job first to make `migrate --force` re-run on deploy.
echo "Resetting one-shot jobs..."
kubectl delete job vast-migrate -n "$NAMESPACE" --ignore-not-found

# Main stack: namespace, db, redis, config, migrate job, PVCs, TLS, secrets,
# engine, web/worker/reverb, services, ingress, HPA. Does NOT include the
# destructive seed job or the scanners (separate sibling directories).
echo "Applying Kubernetes manifests..."
kubectl apply -f "$K8S_DIR"

# Wait for the non-destructive migration job.
echo "Waiting for database migration job..."
kubectl wait --for=condition=complete job/vast-migrate -n "$NAMESPACE" --timeout=300s

# Fresh seed (DESTRUCTIVE: drops and reseeds all pool data) — only --fresh.
if [ "$FRESH_SEED" = true ]; then
    echo -e "${YELLOW}--fresh: running migrate:fresh --seed (destroys existing pool data)${NC}"
    kubectl delete job vast-seed -n "$NAMESPACE" --ignore-not-found
    kubectl apply -f "$K8S_SEED_DIR/03-seed-job.yaml"
    echo "Waiting for fresh seed job..."
    kubectl wait --for=condition=complete job/vast-seed -n "$NAMESPACE" --timeout=300s
fi

# Scanners are opt-in; otherwise clean up a previously deployed scanner set
# (the crash-looping neurosploit-backend is torn down on normal deploys).
if [ "$DEPLOY_SCANNERS" = true ]; then
    echo "Applying scanner manifests..."
    kubectl apply -f "$K8S_SCANNERS_DIR"
else
    echo "Cleaning up previously deployed NeuroSploit (opt-in not set)..."
    kubectl delete deployment neurosploit-backend -n "$NAMESPACE" --ignore-not-found
    kubectl delete statefulset neurosploit-redis -n "$NAMESPACE" --ignore-not-found
    kubectl delete secret neurosploit-secrets -n "$NAMESPACE" --ignore-not-found
    kubectl delete configmap neurosploit-config -n "$NAMESPACE" --ignore-not-found
    kubectl delete pvc data-neurosploit-redis-0 -n "$NAMESPACE" --ignore-not-found 2>/dev/null || true
fi

# Roll out updated images to the Laravel tiers.
echo "Rolling out updated images..."
kubectl rollout restart deployment/vast-web -n "$NAMESPACE"
kubectl rollout restart deployment/vast-worker -n "$NAMESPACE"
kubectl rollout restart deployment/vast-reverb -n "$NAMESPACE"
kubectl rollout status deployment/vast-web -n "$NAMESPACE" --timeout=120s
kubectl rollout status deployment/vast-worker -n "$NAMESPACE" --timeout=120s
kubectl rollout status deployment/vast-reverb -n "$NAMESPACE" --timeout=120s

# Roll out the pool protocol engines (v1 + pool2 v2).
echo "Rolling out pool engines..."
kubectl rollout restart deployment/vast-engine -n "$NAMESPACE"
kubectl rollout status deployment/vast-engine -n "$NAMESPACE" --timeout=180s
kubectl rollout restart deployment/vast-engine-v2 -n "$NAMESPACE"
kubectl rollout status deployment/vast-engine-v2 -n "$NAMESPACE" --timeout=180s

echo ""
echo "============================================"
echo -e "  ${GREEN}Deployment complete!${NC}"
echo "============================================"
echo ""
echo "Port-forward the web service to test:"
echo "  kubectl port-forward service/vast-web -n $NAMESPACE 8989:80"
echo ""
