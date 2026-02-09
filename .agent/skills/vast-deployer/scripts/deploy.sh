#!/bin/bash
set -e

SKILL_DIR=$(dirname "$0")/..
PROJECT_ROOT=$(pwd) # Assumes script runs from project root or checks relative path?
# Better: use absolute paths.
# If running from skill dir?
# Let's assume user runs this from project root as per SKILL.md.

echo "Building Docker Image..."
docker build -t vast-pool:latest -f $SKILL_DIR/resources/Dockerfile .

echo "Loading Image into Kind Cluster..."
kind load docker-image vast-pool:latest --name higgs-cluster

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
kubectl rollout status deployment/vast-web -n vast --timeout=60s

echo "Running Database Migrations..."
# Delete old job if exists
kubectl delete job vast-migrate -n vast --ignore-not-found
# Apply migration job
kubectl apply -f $SKILL_DIR/resources/k8s/02-migration-job.yaml
# Wait for migration to complete
kubectl wait --for=condition=complete job/vast-migrate -n vast --timeout=60s

echo "Waiting for web deployment rollout..."
kubectl rollout status deployment/vast-web -n vast --timeout=60s

echo "Deployment Complete!"
echo "To view the application, run the following command in a separate terminal:"
echo "kubectl port-forward service/vast-web -n vast 8989:80"
echo "Then visit: http://localhost:8989"
