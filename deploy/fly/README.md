# Hosting on Fly.io and Vercel

The same site as the droplet in [docs/deploy.md](../../docs/deploy.md), with no server
to keep and no node to run.

| Part | Where | Paths |
| --- | --- | --- |
| Solver, merchants A, B and D, the demo upstream API, the playground | Fly app `zchan-playground`: one shared-cpu-1x machine with 1 GB in `sin`, and the 1 GB volume `zchan_state` | `/api/*` (Vercel rewrites it to `https://zchan-playground.fly.dev`) |
| Landing page, `/play`, `/docs/`, `/status/` | Vercel project `zchan` ([deploy/vercel](../vercel)) | everything else |
| The chain | `grpcs://testnet.zec.rocks:443`, a public lightwalletd server ([testnet.md](../../docs/testnet.md#needs)) | |

**Always one machine.** The wallets and channels are SQLite files on one volume. Deploy
with `--ha=false` (`deploy.sh` does) and never `fly scale count` above 1. Never run the
same wallets in two places: both copies would sign channel states with the same keys.

Inside the machine, `start.sh` runs each service through the droplet's own
[`run.sh`](../run.sh) and restarts any that exits. Caddy listens on `:8080` and forwards
only `/api/*` to the playground; the solver and merchants stay on localhost.

**It stops when idle.** Fly stops the machine a minute or two after the last request and
starts it on the next one (`auto_stop_machines = "stop"`); a first request then takes
about 7 seconds. Nothing watches the chain while it is stopped, so:

- **A daily wake-up.** `deploy/fly/wake.sh` creates a second, tiny app
  (`zchan-playground-wake`) whose one machine runs once a day, asks for `/api/info` every
  30 seconds for six minutes, and exits. That keeps the main machine up long enough to
  scan its wallets and settle what is due.
  The GitHub workflow `.github/workflows/wake.yml` does the same once it is on the
  default branch; with it running, the wake app can be deleted.
- **Merchants close a day early.** `ZCHAN_MERCHANT_CLOSE_MARGIN = "4000"` in `fly.toml`
  makes each merchant close its channel 4,000 blocks before the lock height, more than
  the blocks between two wake-ups.
- **A judge's open channel is not covered.** Its lock is 2,000 blocks. If the machine
  sleeps through it, the judge's refund wins and the house bears the payments made on it.

`fly.toml` says how to keep the machine always on instead.

## First deploy

1. **Create the app, the volume and the admin token** (once):

   ```bash
   fly apps create zchan-playground
   ```

   ```bash
   fly volumes create zchan_state --app zchan-playground --region sin --size 1
   ```

   ```bash
   fly secrets set --app zchan-playground --stage ZCHAN_ADMIN_TOKEN="$(cat .demo/testnet/admin-token)"
   ```

2. **Build and deploy the services:**

   ```bash
   deploy/build-linux.sh
   ```

   ```bash
   deploy/fly/deploy.sh
   ```

   On an empty volume `start.sh` only waits. It never creates fresh wallets in place of
   the real ones.

3. **Upload the wallets and channels** (once). Stop every local service first, pack the
   five data directories, and compare the two checksums:

   ```bash
   pkill -f 'zchan-(solver|merchant|playground) --data'; pkill -f 'scripts/upstream.py'
   ```

   ```bash
   COPYFILE_DISABLE=1 tar --no-xattrs -C .demo/testnet -czf /tmp/zchan-state.tgz solver merchant-a merchant-b merchant-d playground && shasum -a 256 /tmp/zchan-state.tgz
   ```

   ```bash
   base64 < /tmp/zchan-state.tgz | fly ssh console --app zchan-playground -C "sh -c 'base64 -d > /tmp/s.tgz && sha256sum /tmp/s.tgz && tar -C /var/lib/zchan -xzf /tmp/s.tgz && chown -R zchan:zchan /var/lib/zchan && rm /tmp/s.tgz'"
   ```

   ```bash
   fly apps restart zchan-playground && rm /tmp/zchan-state.tgz
   ```

   The local copy is now a stale backup; don't start it again.

4. **Deploy the pages:**

   ```bash
   deploy/vercel/deploy.sh --prod
   ```

   Then attach the domain to the Vercel project and point its DNS at Vercel.

5. **Create the daily wake-up** (once):

   ```bash
   deploy/fly/wake.sh
   ```

6. **Check:**

   ```bash
   curl -s https://zchan-playground.fly.dev/api/info
   ```

   Open `/play` on the Vercel domain and run one session.

## Updating

| What changed | Command |
| --- | --- |
| Any page | `deploy/vercel/deploy.sh --prod` |
| Code | `deploy/build-linux.sh && deploy/fly/deploy.sh` (every service restarts for a few seconds) |

## Operating

| Task | Command |
| --- | --- |
| Logs | `fly logs --app zchan-playground` |
| A shell | `fly ssh console --app zchan-playground` |
| House balance | `curl -s localhost:8088/api/info` (in the shell) |
| Settings | `[env]` in `fly.toml`; the admin token with `fly secrets set` |

Topping up the house and renewing merchant channels are the commands in
[docs/deploy.md](../../docs/deploy.md#operating), run in the shell. There the admin token
is `$ZCHAN_ADMIN_TOKEN`, the node is `$ZCHAN_NODE_URL`, and wallet commands run as the
`zchan` user: `setpriv --reuid=zchan --regid=zchan --init-groups /opt/zchan/bin/zchan-agent …`.

**Daily wallet scan.** `start.sh` scans the house and solver wallets half a minute
after the machine starts and every 24 hours after that, in place of the droplet's cron job.
A machine that stops when idle is scanned each time it starts.
Look for `wallet scan` in the logs.

**Wallets that have been idle.** A wallet catches up through block ranges of 1,000
heights. Five weeks took 130 requests and about 20 minutes over `testnet.zec.rocks`.
Until a wallet has caught up, its balance and its sends wait; progress is stored every
5,000 blocks, so a restart does not lose it.
