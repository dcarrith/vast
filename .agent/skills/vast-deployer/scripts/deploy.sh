#!/bin/bash
set -e

SKILL_DIR=$(dirname "$0")/..
PROJECT_ROOT=$(pwd)

echo "Building Docker Image..."
docker build -t vast-pool:latest -f $SKILL_DIR/resources/Dockerfile .

# NeuroSploit Integration
echo "Building NeuroSploit Images..."
if [ ! -d "/tmp/NeuroSploit" ]; then
    git clone https://github.com/CyberSecurityUP/NeuroSploit /tmp/NeuroSploit
    (cd /tmp/NeuroSploit && git checkout v3.3.0)
else
    (cd /tmp/NeuroSploit && git fetch --tags && git checkout v3.3.0)
fi
# Build NeuroSploit images
echo "Building NeuroSploit internal images..."
docker build -f /tmp/NeuroSploit/docker/Dockerfile.frontend -t neurosploit-frontend:latest /tmp/NeuroSploit
docker build -f /tmp/NeuroSploit/docker/Dockerfile.backend -t neurosploit-backend:latest /tmp/NeuroSploit
docker build -f /tmp/NeuroSploit/docker/Dockerfile.kali -t neurosploit-kali:latest /tmp/NeuroSploit

CLUSTER_NAME=$(kind get clusters | head -n1)
echo "Loading Image into Kind Cluster ($CLUSTER_NAME)..."
kind load docker-image vast-pool:latest --name $CLUSTER_NAME
# Load app images into kind
echo "Loading images into Kind..."
kind load docker-image neurosploit-frontend:latest --name $CLUSTER_NAME
kind load docker-image neurosploit-backend:latest --name $CLUSTER_NAME

kubectl apply -f .agent/skills/vast-deployer/resources/k8s/00-namespace.yaml
kubectl apply -f .agent/skills/vast-deployer/resources/k8s/06-neurosploit.yaml
kubectl rollout restart deployment/neurosploit-frontend -n vast
kubectl rollout restart deployment/neurosploit-backend -n vast

echo "Waiting for NeuroSploit deployments to roll out..."
kubectl rollout status deployment/neurosploit-backend -n vast --timeout=120s
kubectl rollout status deployment/neurosploit-frontend -n vast --timeout=120s

# Preload the Kali sandbox into the DinD daemon inside the backend pod
echo "Pre-loading the neurosploit-kali image into the DinD sidecar..."
POD=$(kubectl get pods -n vast -l app=neurosploit-backend --field-selector status.phase=Running --sort-by=.metadata.creationTimestamp | tail -1 | awk '{print $1}')

# Wait for DinD daemon to be ready
echo "Waiting for DinD daemon to be ready on pod $POD..."
until kubectl exec -i -n vast pod/$POD -c dind-daemon -- docker info > /dev/null 2>&1; do
  echo "Waiting for docker socket..."
  sleep 2
done

docker save neurosploit-kali:latest | kubectl exec -i -n vast pod/$POD -c dind-daemon -- docker load

echo "Applying Kubernetes Manifests..."
# Copy Chia Secrets to Vast Namespace
echo "Copying Chia Secrets..."
kubectl delete secret chia-ca-secret -n vast --ignore-not-found
kubectl delete secret chia-certificates-secret -n vast --ignore-not-found

kubectl get secret chia-ca-secret -n chia -o yaml | sed 's/namespace: chia/namespace: vast/' | sed '/resourceVersion:/d' | sed '/uid:/d' | kubectl apply -f -
kubectl get secret chia-certificates-secret -n chia -o yaml | sed 's/namespace: chia/namespace: vast/' | sed '/resourceVersion:/d' | sed '/uid:/d' | kubectl apply -f -

kubectl apply -f $SKILL_DIR/resources/k8s/

echo "Restarting Deployments..."
kubectl rollout restart deployment/vast-web -n vast
kubectl rollout restart deployment/vast-worker -n vast

echo "Waiting for deployments..."
kubectl rollout status deployment/vast-web -n vast --timeout=180s

echo "Running Database Migrations & Seeding Data..."
# Delete old jobs if they exist
kubectl delete job vast-migrate -n vast --ignore-not-found
kubectl delete job vast-seed -n vast --ignore-not-found
# Apply seed job (migrate:fresh --seed --force)
kubectl apply -f $SKILL_DIR/resources/k8s/03-seed-job.yaml
# Wait for seed to complete (may take up to 300s for full dataset)
kubectl wait --for=condition=complete job/vast-seed -n vast --timeout=300s

echo "Waiting for web deployment rollout..."
kubectl rollout status deployment/vast-web -n vast --timeout=180s

echo "Deployment Complete!"
echo "To view the application, run the following command in a separate terminal:"
echo "kubectl port-forward service/vast-web -n vast 8989:80"
echo "Then visit: http://localhost:8989"
