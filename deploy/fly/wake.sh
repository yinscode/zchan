#!/usr/bin/env bash
# Creates the daily wake-up for a zchan app that stops when idle: a second, tiny Fly app
# whose one machine runs once a day, asks the playground for /api/info every 30 seconds
# for six minutes, and exits. Each request keeps the main machine awake, which is long
# enough for it to scan its wallets and for merchants to close channels near their lock
# height. Run once; run again to replace the machine.
#   deploy/fly/wake.sh [APP]     APP defaults to zchan-playground
set -euo pipefail
APP="${1:-zchan-playground}"
WAKE="$APP-wake"
fly apps list | grep -qw "$WAKE" || fly apps create "$WAKE"
for m in $(fly machine list --app "$WAKE" --quiet 2>/dev/null); do fly machine destroy "$m" --app "$WAKE" --force; done
fly machine run alpine:3.20 --app "$WAKE" --region sin --schedule daily --restart no \
  --vm-size shared-cpu-1x --vm-memory 256 --entrypoint sh -- \
  -c "for i in 1 2 3 4 5 6 7 8 9 10 11 12; do wget -q -T 20 -O /dev/null https://$APP.fly.dev/api/info && echo awake || echo no answer; sleep 30; done"
