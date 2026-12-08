<!--
Author:    rhaveen-sa
Version:   0.1.11
Filename:  deploy_public_vm.md
Pathname:  doc/runbooks/deploy_public_vm.md
Purpose:   Run the public demo always-on on one small VM (Google Cloud e2-micro or a grokbot sandbox VM): safety model, prompt for the deploy agent, checks
-->
# Runbook: public demo on an always-on VM

Plan and diagram: `doc/tasks/todo.md`, Task 11. Files: `compose.public.yaml`, `docker/public/Dockerfile`, `src/public-guard.js`.

## Safety model (what protects the public demo)
| Risk | Protection | Proof |
|---|---|---|
| A visitor changes or deletes the model key, or starts the idealo sign-in | `PUBLIC_DEMO=1` locks `POST /api/llm`, `DELETE /api/llm/key`, idealo connect, reconnect and OAuth callback (403) | `scripts/public_guard_check.mjs`, live check 2026-12-04 |
| A visitor uses up the model credit | 20 chats per IP per hour, 300 chats per day for everyone; the guided story uses no model; the TrustBoris free plan stops at its 5 USD credit | live check: 21st chat gave 429 |
| Request floods | 120 API requests per IP per minute and 20,000 per day for all visitors together (protects the gateway's 1 GB data allowance); limiter memory capped at 5000 IPs | live check: 121st request gave 429 |
| Lock bypass with `/API/LLM`, `/api/llm/`, `/api/%6Clm` | the guard compares a normalised path; the app routes strictly in public mode | live check: all variants 403 or 404, settings unchanged |
| A copied `.env` switches the protections off | `compose.public.yaml` pins `PUBLIC_DEMO`, `SERVE_DIST`, `HOST`, `PORT`, `WALLET_DB` | `docker compose config` |
| Source, `.env` or the database is read over the web | Only the built UI (`dist`) is served; other paths return the app page | live check: `/.env`, `/src/server.js`, `/data/wallet.sqlite` |
| Model URL or key digits shown | `GET /api/llm` hides the base URL, the key's last 4 characters and the provider list | live check |
| The wallet is called directly | The wallet listens on 127.0.0.1 inside its container; the port is never published; the only way in is the TrustBoris tunnel, which needs the project key | gateway answers "Caller credential missing or invalid", tunnel answers `ingress_key_required` |
| Clickjacking, script injection | `Content-Security-Policy` (own scripts only), `X-Frame-Options: DENY`, `nosniff`, `no-referrer` | live check |
| The VM fills up | memory 256 + 128 + 512 MB, CPU 1.75, process limits, logs at most 10 MB per service, one small SQLite volume | `compose.public.yaml` |
| Container escape | non-root users, `cap_drop: ALL`, `no-new-privileges`, no Docker socket mount | `compose.public.yaml` |
| Real money | none: the app has no payment step, the idealo catalogue cannot order | by design |

Accepted for a demo: the sign-in is a demo sign-in, so any visitor can act as Parent (approve, reset the demo wallet).
`TRUST_PROXY` must equal the number of proxies in front of the app (default 1). If there is no proxy, set `TRUST_PROXY=0`,
or visitors can fake their IP; the daily chat limit still holds.

Keys on a third-party VM: the VM provider can read the keys you put on it. Use the TrustBoris project key with its 5 USD cap,
no other provider key, and rotate the keys after the hackathon (`boris env pull` gives the new values).

## Prompt for the deploy agent (copy from here)
Do not paste any key into the prompt. The agent stops at the steps marked OWNER and waits.

```text
Deploy the public demo of https://github.com/mikomeller/12_family_shopper_agent on this VM. Follow
doc/runbooks/deploy_public_vm.md exactly. Do not change any file in the repository.

Requirements: Linux, Docker Engine with the compose plugin, at least 1 GB RAM free and 3 GB disk, and a public HTTPS
URL that forwards to port 8080 on this VM. If one is missing, stop and tell me.

1. git clone https://github.com/mikomeller/12_family_shopper_agent && cd 12_family_shopper_agent && git checkout main
2. Create the file .env with mode 600 (touch .env && chmod 600 .env). Do not fill in values yourself.
   OWNER: tell me the public HTTPS URL of this VM, then wait. I send one message with a command that writes .env.
   Run that command once in the repo folder. Never print, log or repeat .env or that message.
3. docker compose -f compose.public.yaml build
4. docker compose -f compose.public.yaml up -d wallet
5. OWNER: sign in to TrustBoris inside the tunnel container. Run this in an interactive terminal, then wait:
   docker compose -f compose.public.yaml run --rm tunnel boris login --device
   (choose Yes, open the link, confirm the code)
6. OWNER (once per machine): make the tunnel code for this VM. This disconnects any other machine's tunnel for the project:
   docker compose -f compose.public.yaml run -d --name boris-tunnel tunnel boris tunnel 8765 --foreground --project calm-aspen-4952 --new-code --await-confirmation --plain
   docker attach boris-tunnel
   Answer y to "Make a new connection code", confirm the code on the trustboris.ai page it prints,
   answer y to "Expose 127.0.0.1:8765 ...", wait for "Connected", then detach with Ctrl-P Ctrl-Q (not Ctrl-C).
   Then stop the one-off container: docker rm -f boris-tunnel   (the code stays saved in the boris-home volume)
7. docker compose -f compose.public.yaml up -d tunnel app
   The tunnel service runs with --yes: it connects without a person, also after a restart or a VM reboot.
8. Check and report the output of each:
   - docker compose -f compose.public.yaml ps   (wallet, tunnel and app up; wallet and app healthy)
   - docker compose -f compose.public.yaml logs --tail 20 tunnel   (contains "Connected")
   - curl -s -o /dev/null -w "%{http_code}" https://<PUBLIC_URL>/                                    (200)
   - curl -s -o /dev/null -w "%{http_code}" -X POST -H "X-Family-Member: parent" https://<PUBLIC_URL>/api/llm   (403)
   - curl -s https://<PUBLIC_URL>/.env | head -c 15                                                  (<!doctype html>)
   - curl -s -H "X-Family-Member: teen" https://<PUBLIC_URL>/api/state | head -c 200                 (budgets JSON)
   - docker stats --no-stream                                                                        (memory under the limits)
Never publish port 8765, never mount /var/run/docker.sock, never set PUBLIC_DEMO=0, never print the contents of .env.
```

## The .env on the VM (OWNER, one command on the Mac)
In the repo folder on the Mac: `python3 scripts/make_vm_env.py --origin https://<public URL>`.
It copies the TrustBoris values from the Mac `.env`, makes a new `WALLET_TOKEN_SECRET`, prints only variable names
and puts one message on the clipboard. Paste it into the deploy agent's chat at step 2. The clipboard is cleared
after 2 minutes. Accepted for a demo: the deploy agent and its provider can read the keys (see "Keys on a third-party VM").
Other ways: `--terminal` (a command for a terminal on the VM) or `--ssh user@vm:<repo folder>`.
- Add `--bind 0.0.0.0` only if the VM's proxy reaches the app over the network; `--trust-proxy 0` if no proxy.

The file then holds these names:
```
OPENAI_BASE_URL=        # TrustBoris LLM Gateway URL
OPENAI_API_KEY=         # TrustBoris project key
BORIS_AGENT_URL=
BORIS_AGENT_HEADER=x-boris-api-key
BORIS_AGENT_KEY=        # TrustBoris project key
WALLET_TOKEN_SECRET=    # new random value: openssl rand -hex 32
PUBLIC_ORIGIN=https://<the public URL, no trailing slash>
TRUST_PROXY=1           # number of proxies in front of the app; 0 if none
APP_BIND=0.0.0.0        # only if the VM's proxy reaches the app over the network; default 127.0.0.1
APP_PORT=8080
# optional: PUBLIC_CHAT_PER_HOUR=20  PUBLIC_CHAT_PER_DAY=300  PUBLIC_API_PER_MINUTE=120  PUBLIC_API_PER_DAY=20000
#           PUBLIC_IDEALO_CALLS_PER_DAY=150
```
Do not set `WALLET_DB`, `PUBLIC_DEMO` or `HOST` in this file; the image sets them.

## Visible in the public repo (not secrets)
The TrustBoris project slug (`calm-aspen-4952`) and the gateway host names appear in the docs. They are addresses, not keys:
every call still needs the project key. To hide them, use a new Boris project for the release.

## Google Cloud e2-micro with a fixed HTTPS link (Task 13)
Free-tier VM (US regions only), Caddy with a Let's Encrypt certificate for `<IP with dashes>.sslip.io`. Only TCP 80
and 443 are open; 8080 and 8765 stay closed. The `.env` goes from the Mac over SSH.

On the Mac (OWNER signs in first: `gcloud auth login`, then `gcloud config set project <project id>`):
```bash
gcloud services enable compute.googleapis.com
gcloud compute addresses create shopper-ip --region us-central1
gcloud compute firewall-rules create shopper-web --allow tcp:80,tcp:443 --target-tags shopper-web
gcloud compute instances create shopper --zone us-central1-a --machine-type e2-micro \
  --image-family debian-12 --image-project debian-cloud --boot-disk-size 30GB --boot-disk-type pd-standard \
  --address shopper-ip --tags shopper-web
gcloud compute config-ssh   # adds the host shopper.us-central1-a.<project id> to ~/.ssh/config
```
On the VM (`ssh shopper.us-central1-a.<project id>`): 2 GB swap, Docker, then the clone (prompt steps 1, 3 and 4).
```bash
sudo fallocate -l 2G /swapfile && sudo chmod 600 /swapfile && sudo mkswap /swapfile && sudo swapon /swapfile
echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab
curl -fsSL https://get.docker.com | sudo sh && sudo usermod -aG docker "$USER"
```
The `.env` from the Mac (IP with dashes, for example `34-1-2-3`):
```bash
python3 scripts/make_vm_env.py --origin https://<IP with dashes>.sslip.io --ssh shopper.us-central1-a.<project id>:12_family_shopper_agent
```
Then prompt steps 5 to 7, with `--profile https` on every `docker compose` command, and step 7 as
`docker compose -f compose.public.yaml --profile https up -d tunnel app caddy`.

Costs and limits: the e2-micro and 30 GB standard disk are in the free tier; the static IPv4 address may cost about
3.65 USD per month (not verified). Delete with `gcloud compute instances delete shopper --zone us-central1-a` and
`gcloud compute addresses delete shopper-ip --region us-central1`.

## Live idealo on the VM (2026-12-08)

The VM cannot sign in to idealo itself: idealo returns the sign-in only to `http://localhost:6274/oauth/callback`, and the
public demo locks the connect, reconnect and callback routes. So the sign-in is made on the Mac, into a separate file, and
copied to the VM. Without the file the VM uses the sample catalogue (with GTA 6 and a whisky for the content filter).

- The Mac file: `.data/vm-idealo-oauth.json` in the main checkout (git-ignored, mode 600). It has its own refresh token,
  separate from the Mac's `.data/idealo-oauth.json`, so the Mac and the VM do not cancel each other's sign-in.
- On the VM the app reads `IDEALO_OAUTH_FILE=/idealo/idealo-oauth.json` on the volume `idealo-auth`, mounted only in `app`.
- The server checks the saved sign-in at start and at most every 5 minutes (`verifySavedIdealoTokens`). No browser is needed.

Steps (after the VM runs a `main` that contains this change):
1. Mac: `scp .data/vm-idealo-oauth.json <vm>:/tmp/idealo-oauth.json`
2. VM, in the repo folder:
   `docker compose -f compose.public.yaml run --rm -T --no-deps app sh -c 'umask 077; cat > /idealo/idealo-oauth.json' < /tmp/idealo-oauth.json && rm /tmp/idealo-oauth.json`
   (runs as the `app` user, so the server can save renewed tokens)
3. VM: `docker compose -f compose.public.yaml restart app`, then `docker compose -f compose.public.yaml logs --tail 5 app`
   shows "idealo catalogue: live (saved sign-in verified)".
4. Check: `curl -s https://<PUBLIC_URL>/api/idealo/status` shows `"catalogue":"live"`; `POST /api/idealo/connect` stays 403.

Back to the sample catalogue: `docker compose -f compose.public.yaml run --rm -T --no-deps app rm -f /idealo/idealo-oauth.json`,
then restart `app`. A new token file: repeat the Mac sign-in (see `doc/tasks/todo.md`, Task 17) and steps 1 to 3.

Risk (owner accepted, 2026-12-08): every visitor searches idealo with the owner's idealo account. The per-IP and daily
limits of `src/public-guard.js` still apply.
Daily cap (owner's decision, 2026-12-08, lowered the same day): at most 150 idealo calls per UTC day in the public demo (`PUBLIC_IDEALO_CALLS_PER_DAY`,
`src/idealo-quota.js`; a connect counts as one call). Above it the VM uses the sample catalogue until the next day, so
the idealo trial limit of 500 calls per day is never used up. The count of the day is saved in `/idealo/idealo-calls.json` (next to the token), so an app restart keeps it. The idealo trial limit is per account and also counts calls from the Mac and from recordings. When idealo itself answers "Limit Exceeded", the app shows a calm note and uses the sample catalogue. If the refresh token expires, the VM falls back to the sample catalogue.
Speed (2026-12-08): the chat caches idealo read calls for 10 minutes (`src/idealo-cache.js`; a cache hit takes no quota),
runs the catalogue calls of one model round at the same time and shows 2 offer pages per product. The order check always
asks idealo again. Where a slow answer spends its time:

```bash
sudo docker compose -f compose.public.yaml logs --since 10m app | grep "chat timing"
```

Proof 2026-12-08 on the Mac: `PUBLIC_DEMO=1` server with only the token file: log "live (saved sign-in verified)",
`/api/idealo/status` catalogue live, connect and reconnect 403, Teen GTA 5 PS5 (19,94 €) -> `CONTENT_BLOCKED` "age 18 games".

## Always-on tunnel
The tunnel service runs `boris tunnel` with `--yes` (owner's decision, 2026-12-04). A restart, a crash or a VM reboot
reconnects without a person. Every caller still needs the project key, and the wallet still checks each member token.
A person is needed only on a new machine: a code that another machine used needs `--new-code` plus a confirmation on
the trustboris.ai page (step 6).

## Update the VM to the latest main
On the VM in the repo folder. The tunnel shares the wallet's network (`network_mode: service:wallet`), so it must be
recreated together with the wallet; a plain `restart tunnel` fails, and an old tunnel loses DNS ("failed to lookup address").
```bash
git pull --ff-only
sudo docker compose -f compose.public.yaml --profile https build app wallet
sudo docker compose -f compose.public.yaml --profile https up -d --force-recreate wallet tunnel app
sudo docker compose -f compose.public.yaml logs --tail 3 tunnel   # Connected
```
Then check `curl -s -H "X-Family-Member: teen" https://<PUBLIC_URL>/api/state` (budgets JSON, not `tunnel_not_connected`).

## Before you switch
- Stop the tunnel on the Mac first (Ctrl-C in its terminal). One project has one tunnel client.
- If the tunnel container stops, the app shows an error for wallet actions (fail closed). Docker restarts it
  (`restart: unless-stopped`); by hand: `docker compose -f compose.public.yaml up -d tunnel`.

## Stop or remove
- Stop: `docker compose -f compose.public.yaml down` (keeps the wallet and sign-in volumes).
- Remove everything: `docker compose -f compose.public.yaml down -v` (deletes the demo wallet and the Boris sign-in).

## Verified / not verified (2026-12-04)
- Verified on the Mac without Docker, public mode on port 8090: locks, limits, hidden model view, headers, file exposure,
  story replay twice (reset included); normal mode unchanged (`ui_wallet_smoke.mjs` 77/77, pytest 249 passed).
- Verified in Docker on the Mac (2026-12-04, Docker 29.9.2, arm64): build; wallet healthy as user `app` on loopback; `boris login --device`
  in the container; new code with web confirmation; tunnel "Connected"; app healthy; locks incl. variants 403; no file leaks;
  model view hidden; headers set; memory app 42/512 MB, wallet 84/256 MB, tunnel 2/128 MB; story replay twice (reset included);
  real-model chat through both gateways. Fixed on the way: root-owned uv cache, app port bound to all interfaces.
- Learned: without `--yes` the tunnel asks "y" after every restart. With `--yes` it reconnected without a person
  after `restart` and after a full stop and start (verified on the Mac, 2026-12-04).
- amd64 (x86) build of both images verified with buildx: seed, wallet import, Node, built UI, `boris 0.1.35 (x86_64)`.
- Not verified: the grokbot VM itself.
