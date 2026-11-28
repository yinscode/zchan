#!/usr/bin/env bash
# Stages the public site into DIR: landing page, playground page, docs (the viewer and
# its markdown), status page, shared stylesheet and social preview.
#   deploy/stage-site.sh DIR
set -euo pipefail
cd "$(dirname "$0")/.."
: "${1:?usage: deploy/stage-site.sh DIR}"
DOCS=(quickstart agents use-cases design x402-zchannel mpp-zchannel security privacy demo deploy testnet)
mkdir -p "$1/docs" "$1/status"
cp site/index.html site/base.css site/og.png "$1/"
cp crates/zchan/src/playground.html "$1/play.html"
cp site/docs/index.html "$1/docs/"
cp site/status/index.html "$1/status/"
for d in "${DOCS[@]}"; do cp "docs/$d.md" "$1/docs/"; done
