#!/usr/bin/env bash
# Deploys the zchan services to Fly.io. Build the Linux binaries first
# (deploy/build-linux.sh). Usage: deploy/fly/deploy.sh [extra `fly deploy` flags]
#   STAGE_ONLY=1 deploy/fly/deploy.sh    stage the bundle in deploy/fly/.stage and stop
# Always one machine (--ha=false): two would run the same wallets twice.
set -euo pipefail
cd "$(dirname "$0")/../.."
[ -x deploy/dist/zchan-playground ] || { echo "no Linux binaries: run deploy/build-linux.sh first" >&2; exit 1; }
S=deploy/fly/.stage
rm -rf "$S" && mkdir -p "$S/bin"
cp deploy/dist/zchan-{solver,merchant,agent,playground} "$S/bin/"
cp deploy/run.sh scripts/upstream.py "$S/"
cp deploy/fly/{Dockerfile,Caddyfile,start.sh,fly.toml} "$S/"
[ "${STAGE_ONLY:-0}" = 1 ] && { echo "staged in $S"; exit 0; }
cd "$S" && fly deploy --ha=false "$@"
