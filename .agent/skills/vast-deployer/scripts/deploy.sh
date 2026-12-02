#!/bin/bash
#
# Vast.Farm SemVer 2.0.0 Deployment Script (Rust + Chia 3.0 PoS2 + DataLayer + DIG Capsule)
#
# Usage:
#   ./deploy.sh [--bump patch|minor|major] [--version X.Y.Z] [--tag] [--dry-run] [--skip-build] [--scanners] [--fresh]
#
set -euo pipefail

RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m'

DRY_RUN=false
SKIP_BUILD=false
DEPLOY_SCANNERS=false
FRESH_SEED=false
CREATE_GIT_TAG=false
BUMP_LEVEL=""
SET_VERSION=""

while [ $# -gt 0 ]; do
    case "$1" in
        --dry-run) DRY_RUN=true; shift ;;
        --skip-build) SKIP_BUILD=true; shift ;;
        --scanners) DEPLOY_SCANNERS=true; shift ;;
        --fresh) FRESH_SEED=true; shift ;;
        --tag) CREATE_GIT_TAG=true; shift ;;
        --bump)
            if [ $# -lt 2 ]; then
                echo -e "${RED}Error: --bump requires <patch|minor|major>${NC}"
                exit 1
            fi
            BUMP_LEVEL="$2"
            shift 2
            ;;
        --version)
            if [ $# -lt 2 ]; then
                echo -e "${RED}Error: --version requires <MAJOR.MINOR.PATCH>${NC}"
                exit 1
            fi
            SET_VERSION="$2"
            shift 2
            ;;
        *)
            echo -e "${RED}Unknown option: $1${NC}"
            exit 1
            ;;
    esac
done

SKILL_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
REPO_ROOT="$(cd "$SKILL_DIR/../../.." && pwd)"
cd "$REPO_ROOT"

if [ -n "$BUMP_LEVEL" ] && [ -n "$SET_VERSION" ]; then
    echo -e "${RED}Error: --bump and --version are mutually exclusive.${NC}"
    exit 1
fi

if [ -n "$BUMP_LEVEL" ]; then
    node scripts/version.mjs --bump "$BUMP_LEVEL"
elif [ -n "$SET_VERSION" ]; then
    node scripts/version.mjs --set "$SET_VERSION"
fi

# Mandatory SemVer 2.0.0 pre-flight lockstep verification (rejects drift & :latest tags)
node scripts/version.mjs --check

VERSION="$(node scripts/version.mjs --current)"
IMAGE_TAG="v${VERSION//+/_}"
GIT_SHA="$(git rev-parse --short HEAD 2>/dev/null || echo dev)"
BUILD_DATE="$(date -u +%Y-%m-%dT%H:%M:%SZ)"

K8S_DIR="$SKILL_DIR/resources/k8s"
CLUSTER_NAME="kind"
NAMESPACE="vast"
CHIA_NAMESPACE="chia"

POOL_IMAGE="vast-pool:${IMAGE_TAG}"
ENGINE_IMAGE="vast-engine:${IMAGE_TAG}"
ENGINE_V2_IMAGE="vast-engine-v2:${IMAGE_TAG}"

echo "============================================"
echo "  Vast.Farm v${VERSION} SemVer Deployment"
echo "============================================"
echo "Release:         v${VERSION} (commit ${GIT_SHA})"
echo "Gateway image:   ${POOL_IMAGE}"
echo "Engine images:   ${ENGINE_IMAGE}, ${ENGINE_V2_IMAGE}"
echo "Cluster:         ${CLUSTER_NAME} (ns: ${NAMESPACE})"
echo "Skip build:      ${SKIP_BUILD}"
echo "Fresh SQLite:    ${FRESH_SEED}"
echo ""

if [ "$DRY_RUN" = true ]; then
    for f in "$K8S_DIR"/*.yaml; do
        echo "----- $f -----"
        cat "$f"
    done
    exit 0
fi

if ! docker info >/dev/null 2>&1; then
    echo -e "${RED}Error: Docker is not running. Start Docker first.${NC}"
    exit 1
fi

if ! command -v kubectl &> /dev/null; then
    echo -e "${RED}Error: kubectl not found. Install kubectl first.${NC}"
    exit 1
fi

mkdir -p public/reports

if [ "$SKIP_BUILD" = false ]; then
    echo "============================================"
    echo "  BUILD PHASE (SemVer v${VERSION} · ${GIT_SHA})"
    echo "============================================"

    echo "Building ${POOL_IMAGE} (Rust Gateway + WASM + Serverless DIG Capsule)..."
    docker build \
        --build-arg VAST_VERSION="${VERSION}" \
        --build-arg VAST_GIT_SHA="${GIT_SHA}" \
        --build-arg VAST_BUILD_DATE="${BUILD_DATE}" \
        -t "${POOL_IMAGE}" \
        -t vast-pool:latest \
        -f "$SKILL_DIR/resources/Dockerfile" \
        .

    echo "Building ${ENGINE_IMAGE} (Chia Pooling v1 Consensus Engine)..."
    docker build \
        --build-arg VAST_VERSION="${VERSION}" \
        --build-arg VAST_GIT_SHA="${GIT_SHA}" \
        -t "${ENGINE_IMAGE}" \
        -t vast-engine:latest \
        -f "$SKILL_DIR/resources/Dockerfile.engine" \
        .

    echo "Building ${ENGINE_V2_IMAGE} (Chia 3.0 PoS 2.0 Pooling v2 Consensus Engine)..."
    docker build \
        --build-arg VAST_VERSION="${VERSION}" \
        --build-arg VAST_GIT_SHA="${GIT_SHA}" \
        -t "${ENGINE_V2_IMAGE}" \
        -t vast-engine-v2:latest \
        -f "$SKILL_DIR/resources/Dockerfile.engine-v2" \
        .

    echo "Loading immutable SemVer images (${IMAGE_TAG}) into Kind cluster (${CLUSTER_NAME})..."
    kind load docker-image "${POOL_IMAGE}" --name "$CLUSTER_NAME"
    kind load docker-image "${ENGINE_IMAGE}" --name "$CLUSTER_NAME"
    kind load docker-image "${ENGINE_V2_IMAGE}" --name "$CLUSTER_NAME"
else
    echo "Skipping Docker build (reusing ${POOL_IMAGE}, ${ENGINE_IMAGE}, ${ENGINE_V2_IMAGE})."
fi

echo ""
echo "============================================"
echo "  DEPLOY PHASE (v${VERSION})"
echo "============================================"

# Sync Chia TLS secrets from `chia` namespace to `vast` namespace if present
echo "Syncing Chia TLS secrets from $CHIA_NAMESPACE to $NAMESPACE..."
kubectl apply -f "$K8S_DIR/00-namespace.yaml"
for secret in chia-ca-secret chia-certificates-secret; do
    if kubectl get secret "$secret" -n "$CHIA_NAMESPACE" >/dev/null 2>&1; then
        kubectl get secret "$secret" -n "$CHIA_NAMESPACE" -o yaml \
            | sed -e "s/namespace: $CHIA_NAMESPACE/namespace: $NAMESPACE/" \
                  -e '/resourceVersion:/d' \
                  -e '/uid:/d' \
                  -e '/creationTimestamp:/d' \
            | kubectl apply -n "$NAMESPACE" -f -
    fi
done

# Retire obsolete legacy PHP / MariaDB / Redis / Reverb / Worker workloads & stale self-signed certs
echo "Decommissioning legacy PHP/MariaDB/Redis/Reverb workloads..."
kubectl delete deployment vast-worker vast-reverb mariadb vast-redis -n "$NAMESPACE" --ignore-not-found >/dev/null 2>&1 || true
kubectl delete service vast-reverb mariadb vast-redis -n "$NAMESPACE" --ignore-not-found >/dev/null 2>&1 || true
kubectl delete ingress vast-reverb -n "$NAMESPACE" --ignore-not-found >/dev/null 2>&1 || true
kubectl delete certificate vast-tls-secret -n "$NAMESPACE" --ignore-not-found >/dev/null 2>&1 || true
kubectl delete secret vast-tls-secret -n "$NAMESPACE" --ignore-not-found >/dev/null 2>&1 || true
kubectl delete job vast-migrate vast-seed vuln-scanner -n "$NAMESPACE" --ignore-not-found >/dev/null 2>&1 || true

if [ "$DEPLOY_SCANNERS" = false ]; then
    kubectl delete deployment neurosploit-backend -n "$NAMESPACE" --ignore-not-found >/dev/null 2>&1 || true
    kubectl delete statefulset neurosploit-redis -n "$NAMESPACE" --ignore-not-found >/dev/null 2>&1 || true
fi

echo "Applying Vast.Farm v${VERSION} Kubernetes manifests..."
kubectl delete hpa vast-web-hpa -n "$NAMESPACE" --ignore-not-found >/dev/null 2>&1 || true
kubectl apply -f "$K8S_DIR"

kubectl annotate deployment/vast-web deployment/vast-engine deployment/vast-engine-v2 \
    -n "$NAMESPACE" \
    kubernetes.io/change-cause="vast-deployer release v${VERSION} (${GIT_SHA})" \
    --overwrite >/dev/null

if [ "$FRESH_SEED" = true ]; then
    echo -e "${YELLOW}--fresh: resetting SQLite WAL database on vast-storage...${NC}"
    FIRST_POD=$(kubectl get pods -n "$NAMESPACE" -l app=vast,tier=web -o jsonpath='{.items[0].metadata.name}' 2>/dev/null || true)
    if [ -n "$FIRST_POD" ]; then
        kubectl exec -n "$NAMESPACE" "$FIRST_POD" -- rm -f /var/lib/vast/vast.sqlite /var/lib/vast/vast.sqlite-wal /var/lib/vast/vast.sqlite-shm || true
    fi
fi

echo "Rolling out Rust Gateway (vast-web -> ${POOL_IMAGE})..."
kubectl rollout restart deployment/vast-web -n "$NAMESPACE"
kubectl rollout status deployment/vast-web -n "$NAMESPACE" --timeout=120s

echo "Verifying Chia Pooling Engines (v1 -> ${ENGINE_IMAGE}, PoS 2.0 v2 -> ${ENGINE_V2_IMAGE})..."
kubectl rollout status deployment/vast-engine -n "$NAMESPACE" --timeout=180s
kubectl rollout status deployment/vast-engine-v2 -n "$NAMESPACE" --timeout=180s

if kubectl get ns monitoring >/dev/null 2>&1 && [ -f "$REPO_ROOT/observability/provision-dashboards.sh" ]; then
    echo "Provisioning vast.farm & Decentralized Pool dApp Grafana dashboards into central 'monitoring' stack..."
    bash "$REPO_ROOT/observability/provision-dashboards.sh"
fi

if [ "$CREATE_GIT_TAG" = true ]; then
    if git rev-parse "v${VERSION}" >/dev/null 2>&1; then
        echo "Git tag v${VERSION} already exists at $(git rev-parse --short "v${VERSION}")."
    elif [ -n "$(git status --porcelain)" ]; then
        echo -e "${YELLOW}Warning: Working tree has uncommitted changes; commit first before creating annotated tag v${VERSION}.${NC}"
    else
        git tag -a "v${VERSION}" -m "Release Vast.Farm v${VERSION}"
        echo -e "${GREEN}Created annotated SemVer Git tag: v${VERSION}${NC}"
    fi
fi

echo ""
echo "============================================"
echo -e "  ${GREEN}Vast.Farm v${VERSION} Deployment Complete!${NC}"
echo "============================================"
echo "  Release:     v${VERSION} (${GIT_SHA})"
echo "  Image:       ${POOL_IMAGE}"
echo "  Gateway:     https://vast.farm"
echo "  Founder UI:  https://vast.farm/admin"
echo "  Serverless:  https://vast.farm/dApp/"
echo "  Pool v2:     https://vast.farm/v2/pool_info"
echo "  DataLayer:   https://vast.farm/api/dl/root"
echo "  MCP Server:  https://vast.farm/api/mcp"
echo ""
