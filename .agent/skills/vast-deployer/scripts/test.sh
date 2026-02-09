#!/bin/bash
set -e

echo "Running Unit Tests..."
# Run tests inside a temporary container
docker run --rm vast-pool:latest php artisan test --coverage

echo "Tests Complete."
