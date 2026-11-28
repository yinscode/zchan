#!/usr/bin/env bash
# Deploys the static site (landing, playground page, docs, status) to Vercel. The
# playground's API stays on Fly: vercel.json rewrites /api/* to it.
#   deploy/vercel/deploy.sh            a preview deployment
#   deploy/vercel/deploy.sh --prod     production
#   STAGE_ONLY=1 deploy/vercel/deploy.sh   stage the site in deploy/vercel/.stage and stop
set -euo pipefail
cd "$(dirname "$0")"
rm -rf .stage
../stage-site.sh "$PWD/.stage"
cp vercel.json .stage/
mkdir -p .stage/.vercel && cp project.json .stage/.vercel/project.json 2>/dev/null || true
[ "${STAGE_ONLY:-0}" = 1 ] && { echo "staged in deploy/vercel/.stage"; exit 0; }
cd .stage
[ -f .vercel/project.json ] || vercel link --yes --project zchan
vercel deploy --yes "$@"
# Remember the linked project, so the next deploy goes to the same one.
[ -f .vercel/project.json ] && cp .vercel/project.json ../project.json
