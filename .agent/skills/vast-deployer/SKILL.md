---
name: vast-deployer
description: >
  Deploys the Vast Chia Pool application to a local Kubernetes cluster (kind) as microservices. Includes build, deployment, testing, and security scanning. Use this skill when the user wants to deploy the application to a Kubernetes environment, run tests in a containerized environment, or perform security scans on the application image.
---

# Vast Deployer Skill

This skill provides a complete workflow for packaging and deploying the Vast Chia Pool application to a Kubernetes cluster.

## Capabilities

1.  **Containerization**: Builds a production-ready Docker image for the Laravel application (PHP-FPM + Nginx).
2.  **Kubernetes Deployment**: Deploys the application as microservices to a local `kind` cluster.
    *   **Web Service**: Serves the frontend and API.
    *   **Worker Service**: Processes background queues.
    *   **Autoscaling**: Configured HPA for the web service.
3.  **Testing**: Runs unit tests and generates code coverage reports.
4.  **Security**: Performs vulnerability scanning on the built image.

## Usage

### Prerequisites

*   Docker installed and running.
*   `kind` cluster running (context: `kind-higgs-cluster`).
*   `kubectl` installed and configured.
*   `php` and `composer` installed locally (optional, for local testing).

### Workflow

1.  **Build and Deploy**:
    To build the Docker image and deploy to the cluster:
    ```bash
    ./.agent/skills/vast-deployer/scripts/deploy.sh
    ```

2.  **Run Tests**:
    To run unit tests and generate coverage:
    ```bash
    ./.agent/skills/vast-deployer/scripts/test.sh
    ```

3.  **Security Scan**:
    To scan the Docker image for vulnerabilities:
    ```bash
    ./.agent/skills/vast-deployer/scripts/scan.sh
    ```

## Architecture

The application is deployed as a set of microservices:

*   **vast-web**: The main web application (Nginx + PHP-FPM). Handles HTTP requests.
*   **vast-worker**: A background worker (PHP Artisan Queue) for processing asynchronous tasks (e.g., payout calculations).
*   **Database**: Connects to an existing database service in the cluster (e.g., `higgs-db`) or provisions a new one.
*   **Redis**: Connects to a Redis service for caching and queues.

## Configuration

Configuration is handled via Kubernetes ConfigMaps and Secrets. Ensure `apps/vast-config` and `apps/vast-secrets` are present or created by the deployment script.
