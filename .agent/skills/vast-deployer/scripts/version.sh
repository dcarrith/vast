#!/bin/bash
#
# Vast.Farm SemVer 2.0.0 Lockstep Manager (`vast-deployer`)
#
# Usage:
#   ./.agent/skills/vast-deployer/scripts/version.sh --check
#   ./.agent/skills/vast-deployer/scripts/version.sh --current
#   ./.agent/skills/vast-deployer/scripts/version.sh --bump <patch|minor|major> [--pre rc.1]
#   ./.agent/skills/vast-deployer/scripts/version.sh --set <X.Y.Z>
#
set -euo pipefail

node scripts/version.mjs "$@"
