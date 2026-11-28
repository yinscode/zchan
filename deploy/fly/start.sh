#!/bin/bash
# Runs every zchan service in one machine, each restarted if it exits, plus Caddy and a
# daily wallet scan. Wallets and channels live on the volume at /var/lib/zchan.
set -uo pipefail
umask 0077
STATE=/var/lib/zchan
SERVICES=(upstream solver merchant-a merchant-b merchant-d playground)
chown zchan:zchan "$STATE"
chmod 0700 "$STATE"
as_zchan() { setpriv --reuid=zchan --regid=zchan --init-groups --no-new-privs "$@"; }

# Never start on an empty volume: that would create fresh wallets in place of the real ones.
if [ ! -f "$STATE/solver/seed" ]; then
  echo "the volume holds no wallets; waiting for the upload (deploy/fly/README.md)"
  exec sleep infinity
fi
if [ -z "${ZCHAN_ADMIN_TOKEN:-}" ]; then
  echo "ZCHAN_ADMIN_TOKEN is not set: fly secrets set ZCHAN_ADMIN_TOKEN=… (deploy/fly/README.md)"
  exec sleep infinity
fi
: "${ZCHAN_NODE_URL:?set ZCHAN_NODE_URL in fly.toml}"
chown -R zchan:zchan "$STATE"

PIDS=()
stop() { trap - INT TERM; kill "${PIDS[@]}" 2>/dev/null; pkill -INT -u zchan 2>/dev/null; wait; exit 0; }
trap stop INT TERM

# Each service, restarted five seconds after it exits (systemd's Restart=always).
keep() { ( trap 'kill $child 2>/dev/null; exit 0' INT TERM; while true; do "$@" & child=$!; wait $child; echo "$* exited ($?); restarting"; sleep 5; done ) & PIDS+=($!); }
keep as_zchan /usr/bin/caddy run --config /etc/caddy/Caddyfile --adapter caddyfile
for s in "${SERVICES[@]}"; do keep as_zchan /opt/zchan/run.sh "$s"; done

# The wallet scan (deploy/zchan-scan.cron on a droplet): half a minute after start, then
# every 24 hours, so an idle house or solver wallet never falls far behind. The first one
# also brings uploaded wallets up to the tip before anyone opens the playground.
(
  trap 'exit 0' INT TERM
  sleep 30 & wait $!
  while true; do
    for d in playground/house solver; do
      [ -d "$STATE/$d" ] || continue
      as_zchan /opt/zchan/bin/zchan-agent notes --data "$STATE/$d" --node "$ZCHAN_NODE_URL" >/dev/null 2>&1 \
        && echo "wallet scan: $d is at the tip" || echo "wallet scan failed: $d"
    done
    sleep 86400 & wait $!
  done
) & PIDS+=($!)

wait
