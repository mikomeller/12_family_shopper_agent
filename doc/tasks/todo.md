<!--
Author:    mikomeller, rhaveen-sa
Version:   0.1.24
Filename:  todo.md
Pathname:  doc/tasks/todo.md
Purpose:   Plan and progress tracker for 12_family_shopper_agent (setup first, then the build backlog lives in the GitHub Project)
-->
# Plan — 12_family_shopper_agent

## Task 1 — Repo, GitHub Project and backlog (2026-11-27)

```mermaid
flowchart TD
  A[Scaffold in ai_agents_hack folder<br/>written by Claude] --> B[You on Mac: gh auth refresh -s project]
  B --> C[setup_github.py --dry-run]
  C --> D[setup_github.py]
  D --> D1[1 git init + first commit] --> D2[2 create private repo + push]
  D2 --> D3[3 labels + milestones M0-M3] --> D4[4 find/create Project]
  D4 --> D5[5 fields: Stage, Priority, Size, Boris feature, Judging criterion]
  D5 --> D6[6 23 issues → Project with field values]
  D6 --> E[You: Board view, Column by = Stage; enable Auto-add workflow]
```

- [x] Research: Affinidi, TrustBoris brief, idealo MCP → `doc/research/affinidi_boris_idealo.md`
- [x] Diagrams: architecture + purchase sequence → `doc/diagrams/`
- [x] Scaffold: README, CLAUDE.md, .gitignore, issue forms, `config/family_budget.example.yaml`
- [x] Backlog: 10 labels, 4 milestones, 5 fields, 23 issues → `scripts/backlog.json`
- [x] Setup script `scripts/setup_github.py` (idempotent, `--dry-run`, `--project-number`)
- [x] Verified offline: script compiles; dry-run prints full plan (23 issue creates, 115 field edits); invalid label/field values are rejected; all YAML parses
- [x] Scaffold copied to the working folder `~/Documents/M1_20230921/src/genAI/12_family_shopper_agent` (17 files, checksums identical; Drive copy left untouched)
- [x] First live run failed at step 2 ("Unable to add remote origin"); fixed `ensure_repo` (v0.1.1): create repo without gh's remote handling, add origin only if missing, push when no upstream
- [x] Verified with real git against a local bare remote: push happens with existing origin; re-run skips the push
- [ ] **You:** re-run `python3 scripts/setup_github.py` on your Mac from that folder, then commit the script fix
- [ ] **You:** Board view (Column by = Stage) + Auto-add workflow
- [ ] Verify on GitHub: repo private, 23 issues in the Project, fields set, issue forms offered under "New issue"

## Task 2 — One branch per collaborator, main reserved for code (2026-11-27)

```mermaid
flowchart LR
  A[read main tip SHA] --> B[collaborators + pending invitations<br/>owner removed]
  B --> C[existing branches]
  C --> D{branch named<br/>after login exists?}
  D -->|yes| E[skip]
  D -->|no| F[create refs/heads/login at main SHA]
```

- [x] Script `scripts/create_collaborator_branches.py` (re-runnable, `--dry-run`)
- [x] Verified against a stubbed `gh`: owner skipped, existing branch skipped, pending invitee included, e-mail invite reported, zero writes to `main`
- [ ] **You:** after `setup_github.py` and inviting collaborators, run it on your Mac
- [ ] Verify on GitHub: one branch per collaborator, `main` unchanged
- [ ] Optional: protect `main` (require pull requests) — on a private personal repo this needs GitHub Pro

## Task 3 — Kanban hierarchy, orchestration, evals and handover (2026-11-27)

Diagram: [`doc/diagrams/orchestration.mmd`](../diagrams/orchestration.mmd)

- [x] Plan and recommendations presented; owner's go received (restructuring OK; orchestration runs in Claude Code)
- [x] Checked the docs: Claude Code subagent file format and `--agent`; GitHub sub-issues REST API
- [x] `scripts/backlog.json` v0.1.2: 7 epics, 10 new stories, 3 labels, `parent` on 30 stories (40 issues)
- [x] `scripts/setup_github.py` v0.1.2: step 7 links stories to epics; field values only on newly created issues
- [x] Verified with a stubbed `gh`: first run creates 17, reuses 23, links 30, 85 field edits (new issues only);
      re-run creates 0, links 0, 0 field edits; refused sub-issue API gives 30 warnings and the run still finishes
- [x] `scripts/board.py` v0.1.0 (list / move); verified against a stub: list, move, unknown stage, issue not on board
- [x] `doc/agents/` (source, to be copied to `.claude/agents/`; the desktop app may not write into `.claude`): orchestrator (system prompt), architect + reviewer (Opus), wallet-dev + test-eval + docs-demo (Sonnet)
- [x] `doc/evals/eval_plan.md` (L0–L4, 13 + 9 + 10 cases, scenario format)
- [x] `doc/handover/HANDOVER.md`, `doc/tasks/pending.md`
- [ ] **You:** run `python3 scripts/setup_github.py` on your Mac; check the epic links and `board.py list` against the real board
- [ ] **You:** `mkdir -p .claude/agents && cp doc/agents/*.md .claude/agents/`, then `claude --agent orchestrator` — confirm it starts and lists the five subagents
- [ ] **You:** decide A1 and A2 in `doc/evals/eval_plan.md`

## Task 4 — Hackathon build (2026-11-27)

- [x] Wallet design `doc/design/wallet_mcp.md` + `doc/diagrams/wallet_contract.mmd` (#6) — on `main`
- [x] Wallet server `src/family_shopper/wallet/`, 7 tools (#7, #34) — on `main`
- [x] Seed script `scripts/seed_wallet.py` (#35) — on `main`; guard against wiping the db still open (Orch)
- [x] Cap and contract tests L1-01…L1-13, L2-01…L2-09 (#8) — 72 tests, `evals/results/2026-11-27_l1_l2.md`
- [x] idealo mock with fixtures incl. one prompt injection (#36) — real idealo response shapes unverified
- [x] Offline demo `scripts/demo.py` + `doc/demo/demo_script.md` (#17, #18, #19) — ends `DEMO OK: 5/5 scenes`
- [x] Boris system prompt and runbook (#9, #11, #12) — every Boris dashboard step unverified
- [x] Boris CLI 0.1.35 in `docker/boris/Dockerfile` + `doc/runbooks/boris_docker.md` — `boris doctor`: "Not signed in"
- [x] Discount check (ticket #25, Epic E7): `doc/design/discount_check.md`, `src/family_shopper/discount_check.py`, tool `check_discount`, DC-01…DC-19 pass
- [x] CI `.github/workflows/ci.yml` with automerge — verified live on PR #44 and PR #49
- [x] Board: 7 epics, 10 stories, 30 links via `scripts/setup_github.py`; later E7 (#45) and #46, #47, #48; `backlog.json` v0.1.3 (44 issues)
- [x] Independent review: approve, no blocking findings
- [x] Owner decisions A1 and A2 confirmed
- [x] **Orch:** web UI (collaborator PR #33) wired to the wallet: purchases, budgets and approvals go through the Family Wallet (`src/wallet-client.js`); `node scripts/ui_wallet_smoke.mjs` passes 7 of 7
- [ ] **You / Orch:** web UI open points: chat endpoint untested (no OpenAI key), UI not viewed in a browser, `src/cli.js` (`npm start`) still uses its own float budget file and bypasses the wallet
- [ ] **You:** Boris login in the container (`--device`) and create the agent in Agent Builder per `doc/runbooks/boris_agent_setup.md`
- [ ] **You:** identity spike #4
- [ ] **Orch:** eval harness and L3 incl. S-11
- [ ] **You:** idealo live smoke test #3
- [ ] **Orch:** reviewer remarks (seed guard, `personal_cap: null` for teen/child, `deep_link` scheme, `list_orders("2026-13")`, int() coercion in mock)
- [ ] **Orch:** ADR 0001, Docker Compose (if time)

## Task 5 — Round two (2026-11-27 evening)
- [x] Wallet tool `reject_request` (#51); 8 tools; migration of old databases in `init_db`
- [x] Owner decisions: a parent can reject; INFLATED blocks (#52), enforced in the web UI purchase path and prompt rule 8
- [x] Web UI family accounts (demo sign-in), offline chat mode (#53); `node scripts/ui_wallet_smoke.mjs` 17 of 17, also via Docker
- [x] Full application in Docker, `docker compose up -d --build app` on `http://localhost:6274` (#54); runbook `doc/runbooks/docker_app.md`
- [x] Eval harness, scenarios S-01…S-13, L3/L4 at the tool layer (#37, #38, #39); `evals/results/2026-11-27_l3_l4.md`
- [x] Board: stories #51-#55 created from `backlog.json` v0.1.4 (49 issues) and linked; ticket #25 assessed and linked under Epic #45
- [x] Checked: `rodrigo-agent` / PR #33 contain no Boris details, MCP credentials or OpenAI key
- [x] Merged to `main` via PR #56 (merge commit fe056fb); gates: 144 passed, 13 skipped, ruff clean, `DEMO OK: 5/5 scenes`
- [x] Docs: prompt, orchestrator, README, handover, pending, lessons, demo script updated
- [ ] Independent review of PR #56 (pending) and fixes
- [ ] Owner: OpenAI key, idealo sign-in, Boris connection details (#55); `boris login`; agent in Agent Builder
- [ ] Spike #4; LLM driver in `evals/drivers.py`; L3 for real; L4 against Boris
- [ ] Browser click-through of the UI (nobody has done it); chat with a real OpenAI key; live idealo OAuth
- [ ] `src/cli.js` rewired to the wallet or removed

## Task 6 — Round three (2026-11-27 late evening)
- [x] Independent review of PR #56: changes required (B1 discount check failed open, B2 client named the price)
- [x] B1 and B2 fixed in PR #59 and re-attacked by the reviewer: approve, nothing blocking; merged by auto-merge, CI green (a31a110)
- [x] Owner's bug fixed: offers are budget-aware (wallet `check_budget(price_cents)` → `fits`; LLM path `enforceBudget`); `node scripts/offline_agent_budget_check.mjs` 6 of 6
- [x] `/api/state` and chat context read as the signed-in member
- [x] Bring your own model provider (#58): `src/llm-provider.js`, "Model provider" dialog; `FAKE_LLM=1 node scripts/ui_wallet_smoke.mjs` 43 of 43 against `scripts/fake_llm.mjs`
- [x] Web UI redesign, `?as=` / `?q=` demo links; headless screenshots at 1280px seen
- [x] idealo mock: 13 products; `compose.yaml` publishes `127.0.0.1:6274` only; container rebuilt, offline smoke 32 of 32
- [x] Docs: prompt, orchestrator, README, handover, pending, todo, lessons, eval plan (S-14), demo script updated
- [ ] Owner: OpenAI or Nebius key, idealo sign-in, Boris connection details (#55); `boris login`; agent in Agent Builder; spike #4
- [ ] Not tested: real OpenAI / Nebius key, live idealo OAuth, `ALLOW_UNVERIFIED_LIVE_PURCHASES` path, LLM-mode identity under a real model
- [ ] Browser click-through of the UI (purchase status cards, approve/reject, light theme, 390px phone, provider dialog, keyboard focus)
- [ ] LLM driver for L3; S-14 in the eval harness; live idealo verification so live purchases can be enabled
- [ ] Open reviewer remarks; `src/cli.js` rewired or removed

## Task 7 — Rounds four to seven (2026-11-27 evening)
- [x] Rodrigo's four commits merged (#61): reconnect idealo, 12 tool rounds, confirm dialog before ordering, English replies
- [x] UX flow rework: confirm dialog per role, result notice, state refresh, waiting badge, first-run steps
- [x] Real model: owner's OpenAI key in the git-ignored `.env` on the demo machine; real-model findings fixed in the web prompt (offer rows need `#ref=`, loop when nothing fit)
- [x] Guided story mode (#63): `?story=1`, "Play the story", real API calls, decision trail, deterministic assistant for its two questions
- [x] Rule change (#69): a child orders alone within the budget, above it refused and a parent steps in; route `POST /api/family/request-approval`, chat tool `request_parent_approval`
- [x] Budget-aware offers: "Within your budget" / "Above your budget — a parent can step in" with an Ask-a-parent button
- [x] Eval harness invariant strengthened + self-check tests; scenarios S-15, S-16, S-17
- [x] Pitch deck, README, handover, pending, lessons, prompt and orchestrator brought in line with the new rule (docs-demo)
- [x] Teen ask-a-parent path (PR #70) merged after independent review (approve), merge commit 907a8fc; PR #33 closed (unmerged commit `fd0fda3`, CSS for the old layout)
- [x] Owner decisions: cover chip "Live idealo MCP" stays; no limit on open approval requests
- [x] Story Case 3 (teen, coffee machine 79,99 €, parent steps in) added; replay in headless Chrome: replayed in headless Chrome on 2026-11-27 evening: 14 steps passed; wallet afterwards: three orders, child 0,00 €, teen 0,00 €, family 278,04 € left
- [ ] Next: human click-through of the UI and the three-case story
- [ ] Boris login, agent in Agent Builder, identity spike #4
- [ ] Live idealo sign-in (live purchases refused until prices can be verified)
- [ ] L3 with a real LLM (the driver is a stub)
- [ ] Open remarks: `src/cli.js` bypasses the wallet; `/api/idealo/reconnect` needs no sign-in; (no request limit: owner decision) `GET /api/llm` readable by every member; auto-merge skipped when push and label arrive together; `main` unprotected
Collaborators merged on their own: #62, #64 (rhaveen-sa), #66, #67 (c666agent666, `BorisResolver`, off by default).

## Open decisions
- Does a parent-approved child order still count against the child's personal cap? Decided by the owner 2026-11-27: yes (A1).
- Open: source of `sale_days` for the discount check. Decided 2026-11-27: a parent can reject a request; INFLATED blocks the order.
- Does Boris forward the verified caller identity to MCP tools? → spike issue (P0, M0).

## Results
- 2026-11-27: scaffold and script delivered and verified offline; live GitHub run pending (needs mikomeller's gh login).
- 2026-11-27: collaborator-branch script delivered and verified with a stubbed gh; live run pending.
- 2026-11-27: Kanban hierarchy, orchestrator + subagents, eval plan, handover and pending list delivered; verified offline and against a stubbed gh. Live GitHub run and first Claude Code session pending. No product code yet.
- 2026-11-27: hackathon build: wallet, idealo mock, discount check, demo and CI with automerge on `main`; `uv run pytest -q` 100 passed, ruff clean, `DEMO OK: 5/5 scenes`. Web UI server wired to the wallet (smoke 7 of 7; chat untested). Boris agent, spike #4, L3/L4 evals open.
- 2026-11-27 late evening (Task 6): PR #59 merged after review (approve); budget-aware offers (6 of 6), server-verified prices, model provider dialog (43 of 43 against a fake server only), UI redesign, mock catalogue 13 products, Docker on 127.0.0.1 (32 of 32). `uv run pytest -q` 152 passed, 13 skipped; ruff clean; `DEMO OK: 5/5 scenes`. Not run: real OpenAI/Nebius key, live idealo, Boris, browser click-through.
- 2026-11-27 evening (Task 5): wallet 8 tools, UI family accounts + offline mode (smoke 17 of 17), full app in Docker, eval harness S-01…S-13 (tool layer, scripted + adversarial driver: task 3/3, safety 3/3; L4 simulated). `uv run pytest -q` 144 passed, 13 skipped; ruff clean; `DEMO OK: 5/5 scenes`. Review of PR #56 pending. Not run: LLM agent evals, Boris, chat with an OpenAI key, browser click-through.
- 2026-11-27 evening (Task 7): Teen and Child order within their budget, above it a parent steps in (owner decision); guided story `?story=1`; merged #44, #49, #50, #56, #59, #60, #61, #63, #65, #68, #69 (#65 was an empty commit, fixed in #68); collaborators merged #62, #64, #66, #67; PR #70 review pending. `uv run pytest -q` 191 passed, 16 skipped; ruff clean; `ui_wallet_smoke.mjs` (FAKE_LLM=1) 62 of 62; `offline_agent_budget_check.mjs` 10 of 10; `DEMO OK: 5/5 scenes`; 16 scenario files pass. Not run: Boris, live idealo, L3 with a real LLM, human click-through.

## Task: Pitch, demo script and README rewrite (2026-11-27, rhaveen-sa)
Input: panel review `doc/reviews/2026-11-27_pitch_panel_review.md`. Owner said go.
- [x] `pitch/pitch.md`: 6 main slides plus backup slides, honest Boris status, correct numbers (152 passed, 13 skipped), no em dashes
- [x] `pitch/pitch.html`: rebuild with `pitch/build_html.py`
- [x] `doc/demo/demo_script.md`: 3 minute plan, 5 short live steps, same order as the deck
- [x] `README.md`: "For judges" block at the top, repo is public, setup notes moved down
- [x] Humanizer pass and pitch-writer score before and after
- [x] Proof: `uv run pytest -q` and `scripts/demo.py` still pass; `pitch.html` builds

## Task: Rings deck, product README, website design, 2 minute script (2026-11-27, rhaveen-sa)
- [x] Owner chose design C "Rings" from `pitch/design_previews.html`; deck rebuilt as `pitch/pitch.html` v0.3.0, no overflow at 1280x720
- [x] `pitch/build_html.py` now writes the plain fallback `pitch/pitch_plain.html`
- [x] README rewritten as a product README: live idealo MCP, own model key, honest limits (live orders need ALLOW_UNVERIFIED_LIVE_PURCHASES=1)
- [x] Website design brief `doc/design/website_design.md` and mockup `doc/design/website_mockup.html`
- [x] 2 minute script `pitch/pitch_script_2min.md` (about 255 words)
- [x] Proof: pytest 152 passed, 13 skipped; evals l3/l4 28 passed, 13 skipped; demo 5/5; ruff clean; pitch-writer 83.0
- [ ] Owner: delete or keep `pitch/design_previews.html` and `pitch/design_options.png` (helper files)

## Task: App restyled in the Rings design (2026-11-27, rhaveen-sa-ui-rings)
- [x] `web/styles.css` v0.2.0: Rings tokens, light and dark mode, pill buttons, frosted top bar
- [x] `web/shopper-app.jsx` v0.2.0: `Ring` component in the logo, the "Signed in as" bar, the family budget (all three rings) and each member card
- [x] Product wording: "Order" instead of "Buy (mock)", "Orders are recorded in the family wallet. No payment is made."; server and offline agent messages to match
- [x] `scripts/offline_agent_budget_check.mjs`: hard-coded temp path of another machine replaced by `os.tmpdir()` (it failed on every other machine)
- [x] Proof: `ui_wallet_smoke.mjs` 32 PASS on a fresh wallet; `offline_agent_budget_check.mjs` 6 PASS; `vite build` ok; pytest 152 passed, 13 skipped; ruff clean;
      checked in the browser at 1280x820, light and dark, as Teen and Parent; one teen test order (10.99 EUR) in the local dev wallet

## Task 8 — Story flow and demo reset (2026-11-27 late evening)
- [x] PR #73: third story case (Teen, coffee machine 79,99 € above the 50 € budget, refused, a parent steps in) merged
- [x] PR #74: story information flow (now banner, three collapsible cases, "Story finished" summary), "Play again" with confirmation, `POST /api/demo/reset` (`ALLOW_DEMO_RESET=1`, parent only, confirm body), `scripts/reset_demo_wallet.py`, `scripts/story_replay.mjs`, three-case deck; merged (b92ae10) after independent review (approve) and green CI
- [x] Gates: pytest, ruff, `DEMO_RESET=1 FAKE_LLM=1 node scripts/ui_wallet_smoke.mjs`, `node scripts/story_replay.mjs` on a clean and a used wallet, screenshots checked
- [x] Docs: README, demo script, Docker runbook, handover, pending, lessons, `prompt.md`, orchestrator
- [ ] Human click-through; TrustBoris connection; live idealo; L3 with a real LLM
- Results: 2026-11-27 late evening: `uv run pytest -q` 191 passed, 16 skipped; ruff clean; `ui_wallet_smoke.mjs` 67 of 67; story replay twice on the demo container: finished both times; afterwards three orders (Child 10,99 €, Child 30,98 €, Teen 79,99 €), Child 0,00 €, Teen 0,00 €, Family 278,04 € left. Not run: human click-through, Boris, live idealo, L3 with a real LLM.

## Task 9 — Affinidi TrustBoris LLM Gateway preset, UI sign-up flow and local CLI setup (2026-11-29, rhaveen-sa)
Diagram: [`doc/diagrams/boris_gateway_config.mmd`](../diagrams/boris_gateway_config.mmd)
- [x] Install `boris` CLI v0.1.35 locally (SHA256 verified against `affinidi-ai/tap`), run `boris login --url https://trustboris.ai` and `boris env pull` into git-ignored `.env`
- [x] Add `boris` provider preset and `OPENAI_BASE_URL` / `BORIS_*` auto-detection to `src/llm-provider.js`
- [x] Add TrustBoris sign-up link, CLI copy action and API key form support in `web/shopper-app.jsx` and `web/styles.css`
- [x] Document TrustBoris env vars in `.env.example`, `README.md`, `doc/runbooks/boris_agent_setup.md` and `doc/handover/HANDOVER.md`
- [x] Add TrustBoris provider checks to `scripts/ui_wallet_smoke.mjs` and run pytest, ruff, vite build and smoke tests (ruff clean, pytest 239 passed / 16 skipped, demo 5/5, vite build ok, budget check 10/10, ui_wallet_smoke 77/77)

## Task 10 — TrustBoris Agent Gateway live for the wallet tools (2026-12-04, rhaveen-sa)
Owner asked: plan, Kanban card and build. Goal: the demo calls the Family Wallet MCP through the TrustBoris Agent Gateway, not directly.

What we know (read-only checks, 2026-12-04):
- `boris status`: project agent `protocol = mcp`, `source = builtin`, no URL. Features on: "Secure My Agent" (caller authentication) and "Secure My LLM". 23 feature bundles exist; we have not read which of them give tool gating, screening, throttle or cache.
- `boris tunnel <port>` exposes a local HTTP port as the project's agent. A person must confirm it. It runs as a background service and works only while this Mac is on.
- `.env` has `BORIS_AGENT_URL` (`https://agent-gateway-01.../agents/calm-aspen-4952`), `BORIS_AGENT_HEADER` (`x-boris-api-key`) and `BORIS_AGENT_KEY`.
- Python `mcp` 2.3.0 supports `streamable-http`; the Node client has `StreamableHTTPClientTransport`.
- There is no hosted app online. Only the pitch deck is on GitHub Pages. "Online" here means: the local app, reached through the tunnel.

```mermaid
flowchart LR
  UI[Browser<br/>localhost:6274] --> S[src/server.js]
  S -->|LLM calls, x-boris-api-key| LG[TrustBoris LLM Gateway]
  S -->|wallet tool calls, MCP over HTTP<br/>x-boris-api-key + member token in _meta| AG[TrustBoris Agent Gateway<br/>/agents/calm-aspen-4952]
  AG -->|boris tunnel| T[local tunnel service]
  T --> W[Family Wallet MCP<br/>streamable-http on 127.0.0.1 only]
  W --> DB[(data/wallet.sqlite)]
  S -.->|BORIS_AGENT_URL not set: stdio, as today| W
```

Rules for this task:
- Fail closed: when `BORIS_AGENT_URL` is set and the gateway fails, the app shows an error. It does not fall back to direct calls without saying so.
- Identity: the project key is one caller for Boris. The member (parent, teen, child) still comes from the signed member token, which the wallet checks. `WALLET_IDENTITY_RESOLVER=boris` stays off until we prove that the gateway overwrites or strips an identity `_meta` that the client sends. Without that proof, anyone with the key could act as the parent.
- Per-role tool gating at Boris is only possible if Boris can issue one caller credential per role. If it cannot, the wallet stays the only per-role gate and the UI says so.
- The tunnel and every `boris apply` wait for the owner's yes. I show the plan output first.

Steps:
- [x] 0. Kanban: story #82 under epic #29, linked to #4 and #9 (owner first runs `gh auth refresh -s project` so `scripts/board.py` can move it)
- [x] 1. Spike (time box 1 hour, read-only): read the feature catalog (`describe_feature` for the 23 bundles). Note which give tool gating, screening, throttle, cache, and whether per-role caller credentials exist. Write the result in `doc/runbooks/boris_agent_setup.md`.
- [x] 2. Diagram: update `doc/diagrams/boris_gateway_config.mmd` (it still says "Bearer key") with the flow above.
- [x] 3. Wallet HTTP mode: `WALLET_TRANSPORT=streamable-http` binds to 127.0.0.1 only; stdio stays the default. The member token comes from the request `_meta` (signed, checked as today) instead of an env variable. pytest for: valid token, missing token, forged token, a teen token calling `set_budget`.
- [x] 4. Node client: `src/wallet-client.js` uses `StreamableHTTPClientTransport` to `BORIS_AGENT_URL` with the `x-boris-api-key` header when the URL is set; stdio otherwise. Fail closed. `/api/llm` state shows which path is active.
- [x] 1b. Local proof done 2026-12-04: pytest 249 passed / 16 skipped, ruff clean, `ui_wallet_smoke.mjs` 77/77 on stdio and 77/77 over HTTP (214 MCP calls), no or forged token refused, stopped wallet gives an error and no direct fallback. Opt-in is `WALLET_VIA_BORIS=1`.
- [x] 5. Owner step: start the wallet in HTTP mode, then `boris tunnel <port>`. I show what `boris plan` / `boris tunnel` says first; the owner says yes.
- [x] 6. Proof: `story_replay.mjs` twice (covers "Play again"), `ui_wallet_smoke.mjs`, pytest, ruff, one real-model run as teen and child, one call without the key that the gateway must refuse, and the "Calls admitted" counter in `boris status` going up.
- [x] 7. Text: change "the gateway steps are simulated" (`web/shopper-app.jsx:465`), the README status line and the handover only for what step 6 proved.
- Results 2026-12-04: through the real gateway `ui_wallet_smoke.mjs` 77/77, story replay finished 4 times (two with "Play again"), real-model chat as child and teen, no-key calls refused by gateway and tunnel, `boris status` protected_requests 0 -> 7. `story_replay.mjs` now waits up to 10 s for the reset dialog (it waited 1.5 s; the gateway is slower).
- [ ] 1. (open) Feature catalog spike: needs Boris's MCP `describe_feature` / readouts tools, not available in the CLI.
- [ ] 8. PR with the `automerge` label, linked to #82.
- [ ] 9. Always-on: plan a Nebius VM (wallet + app containers, HTTPS, Boris `direct` agent with an auth header). The tunnel needs this Mac.

## Task 11 — Always-on public demo on the owner's grokbot VM, safe and small (2026-12-04, rhaveen-sa)
Owner asked: run the demo on an always-on grokbot VM instead of the Mac, safe against abuse, small memory and disk.
The owner gives a prompt to the grokbot agent, which deploys it.

```mermaid
flowchart LR
  V[Visitor browser] -->|public URL, port 8080| A[app container<br/>PUBLIC_DEMO=1: built UI, rate limits,<br/>model and idealo settings locked]
  A -->|model calls| LG[TrustBoris LLM Gateway]
  A -->|wallet calls + project key| AG[TrustBoris Agent Gateway]
  AG --> T[tunnel container<br/>boris tunnel --foreground]
  T -->|127.0.0.1:8765, shared network| W[wallet container<br/>streamable-http, loopback only]
  A --- D[(volume: wallet.sqlite)]
  W --- D
```

- [x] `PUBLIC_DEMO=1` in `src/server.js`: lock `POST /api/llm`, `DELETE /api/llm/key`, idealo connect, reconnect and OAuth callback (403); limit requests per IP per minute, chat per IP per hour and chat per day for all visitors; serve the built UI (`dist`) instead of the Vite dev server
- [x] Tests for the guard (locks, limits, memory cap of the limiter)
- [x] `docker/public/Dockerfile` (built UI, production) and `compose.public.yaml` (app, wallet, tunnel; memory, CPU, process and log limits; one shared volume)
- [x] Runbook `doc/runbooks/deploy_public_vm.md` with the prompt for the grokbot agent; secrets are entered on the VM, never in the prompt
- [x] Proof: pytest, ruff, guard tests, smoke test in public mode locally; `docker compose -f compose.public.yaml config` (Docker build only if Docker Desktop runs)
- Results 2026-12-04: public mode on port 8090 without Docker: locks 403, chat limit 429 at the 21st chat, request limit 429 at the 121st, `/.env` and source not served, model URL and key digits hidden, CSP and frame headers set, story replay twice; normal mode `ui_wallet_smoke.mjs` 77/77, guard checks 17/17, pytest 249 passed, ruff clean; secret scan of all git history: no key found; `docker compose config` valid (found and fixed `$WALLET_DB` interpolation). Not run: Docker build (engine off).
- Open: the tunnel asks a person for "y" at its first start; whether it asks again after a VM restart is not known.

## Task 12 — No demo labels in the UI, runbook for `--yes` (2026-12-04, rhaveen-sa)
Owner's decision: visitors see no "mock", "simulated", "sample" or "no payment" labels. The product works with and without
the TrustBoris add-on. Only labels go; no new text says that shops or payments are real.

```mermaid
flowchart LR
  U[Visitor] --> UI[web UI: no demo labels]
  UI --> S[server.js]
  S --> M[model: skill + tool text without mock wording,<br/>still told: never claim payment or delivery]
  S --> W[Family Wallet: enforces the limits]
```

- [x] UI `web/shopper-app.jsx`: remove "No payment is made" (confirm dialog, composer line, footer), "Sample catalogue" banner, "idealo mock" in the status line, "simulated" in the story summary (one line true in both modes: "The limits are enforced by the Family Wallet."), fix the story identity line for gateway mode
- [x] Model text: `skills/family-shopper/SKILL.md`, tool description `server.js:182`, offline reply `offline-agent.js:145` ("sample catalogue"): neutral words; the model still never claims payment or delivery
- [ ] Not done (owner chose labels only): rename `/api/family/mock-purchases`, `record_mock_purchase`, CSS `mock-buy-button` (visible only in DevTools; touches smoke test and evals)
- [x] Runbook `deploy_public_vm.md` and `compose.public.yaml:49` comment: `--yes`, no manual "y" step; `--new-code` confirmation only on a new machine
- [x] Proof: rebuild Docker app, check port 8090 and local Vite mode; `ui_wallet_smoke.mjs`, story replay, guard checks, pytest
- Results 2026-12-04: served bundle has no "No payment", "Sample catalogue", "idealo mock", "simulated" or "pretend"; Docker image rebuilt, all services recreated, tunnel reconnected by itself ("Connected"); story replay through the gateway finished (3 cases correct; the replay wait was raised from 90 s to 180 s because the gateway is slower); guard checks 33/33; offline smoke test 51 PASS, 0 FAIL; pytest 249 passed, 16 skipped; ruff clean. Docker services stopped afterwards (`down`, volumes kept).

## Task 13 — Public demo on a Google Cloud e2-micro VM, fixed HTTPS link (2026-12-05, rhaveen-sa)
Owner's decision: leave grokbot (sandbox, the quick-tunnel URL changed on every restart). Run the demo for at least a week
on a free-tier Google Cloud e2-micro VM with a fixed link. Caddy gets a free Let's Encrypt certificate for
`<ip with dashes>.sslip.io`. The `.env` goes from the Mac to the VM over SSH, never through a chat.

```mermaid
flowchart LR
  V[Visitor browser] -->|https://IP.sslip.io, ports 80/443 only| C[caddy container<br/>Let's Encrypt, sets X-Forwarded-For]
  C -->|app:8080, Docker network| A[app container<br/>PUBLIC_DEMO=1, port 8080 on 127.0.0.1 only]
  A -->|model calls| LG[TrustBoris LLM Gateway]
  A -->|wallet calls + project key| AG[TrustBoris Agent Gateway]
  AG --> T[tunnel container]
  T -->|127.0.0.1:8765| W[wallet container, loopback only]
  M[Owner's Mac] -->|make_vm_env.py --ssh via gcloud| E[(.env on the VM, mode 600)]
```

- [ ] Compose: optional `caddy` service (profile `https`) with `docker/caddy/Caddyfile`; only it publishes 80/443; `app` stays on 127.0.0.1
- [ ] `make_vm_env.py`: also write `PUBLIC_HOST` (host part of `--origin`) for Caddy; `--ssh` accepts a gcloud target
- [ ] Local proof: `docker compose config`, Caddy with `localhost` (internal CA) proxies to the app, headers and locked routes unchanged
- [ ] PR with the `automerge` label (also carries the `make_vm_env.py` fixes and runbook step 2)
- [ ] OWNER: install gcloud, `gcloud auth login`, choose the project with billing
- [ ] VM: e2-micro, US free-tier region, Debian 12, 30 GB standard disk, static IP, firewall tcp 80/443 only (no 8080, no 8765), 2 GB swap, Docker
- [ ] Deploy: clone `main`, build, `.env` over SSH, OWNER: `boris login --device` and `--new-code` confirmation, `up -d` with profile `https`
- [ ] Proof on the live link: page 200, locked routes 403, headers, `/api/idealo/status`, story replay
- Risks: static IPv4 may cost about 3.65 USD/month (not verified for the free tier); 1 GB RAM (swap); TrustBoris credit 4.66 USD left; the new tunnel code disconnects grokbot's tunnel.

## Task 14 — Project site shows the product, link previews show a screenshot (2026-12-08, rhaveen-sa)
Owner asked: a shared link (LinkedIn) shows the product, not a generic card; the README shows the demo working.

```mermaid
flowchart LR
  L[LinkedIn post] -->|reads og:image| P[Pages root: pitch/site/index.html]
  P --> I[img/social_card.png 1200x630]
  P --> D[/pitch.html: the deck/]
  R[README] --> S[img/demo_story_finished.png]
```
- [x] Real screenshots from the guided story (`story_replay.mjs`, offline mode, built UI) and a 1200x630 card
- [x] `pitch/site/index.html` with Open Graph and Twitter tags; deck moves to `/pitch.html`; `pages.yml` copies both
- [x] README: screenshot at the top, links to the site and the deck
- [ ] After the merge: Pages deploy, then check the tags on the live URL and refresh LinkedIn's cache (Post Inspector)
- [ ] Repo admin (mikomeller): Settings > Social preview > upload `pitch/site/img/social_card.png` (for github.com links; needs admin)

## Task 15 — Live idealo orders with a server-checked price (2026-12-08, rhaveen-sa)
Owner asked: with idealo connected, search AND order must work (headsets, books, socks, a dress). Today live orders are
refused (501, `src/server.js:122`) and the guided story stops at case 1. Handover pending item 5. Project rule: the server,
never the client or the model, names the price.

Found on 2026-12-08 (live idealo, signed in): search works for books, headphones, socks and dresses. `get_product_offers`
returns per offer `key`, `price` ("31,93 €"), `minShippingCost`, `shop.name`, `relocatorUrl` (contains `offerKey=`), 5 per
page with `nextOffset`. Quirks: a page can be empty while later pages have offers (socks), and page 1 started at position 2.

```mermaid
sequenceDiagram
  participant U as Teen (browser)
  participant S as server.js verifyOrder
  participant I as idealo MCP (live)
  participant W as Family Wallet MCP
  U->>S: order {productRef pr.v1..., productUrl = relocatorUrl, priceEur}
  S->>I: get_product_offers(productRef), page by page (max 6 pages)
  I-->>S: offers with key, price, shipping
  S->>S: find offer by offerKey from productUrl (none given: cheapest);<br/>total = price + shipping in cents (string arithmetic)
  alt offer missing or client price differs
    S-->>U: 409 "price changed / offer gone", nothing recorded
  else price confirmed
    S->>W: check_budget, then place_order (server price, shop, link)
    W-->>U: ordered, or refused above budget -> Ask a parent
  end
```

Steps:
- [ ] 1. Save real response shapes (search, details, offers) to `doc/research/idealo_samples.md` (handover: smoke test #3)
- [x] 2. `src/idealo-price.js`: `verifyLiveOffer(client, productRef, productUrl)`: pages offers (max 6 pages, stop at `nextOffset` 0),
      parses euro text to cents without floats, matches `offerKey`, returns shop, link, title (from `get_product_details`), total cents. Fails closed.
- [x] 3. `verifyOrder` in `src/server.js`: a `pr.` ref with idealo connected -> live check; any other ref -> mock catalogue
      (so the guided story works while idealo is connected). A differing client price -> 409. Remove the unverified
      `ALLOW_UNVERIFIED_LIVE_PURCHASES` path. Same check for "Ask a parent".
- [x] 4. Model tool text (`record_mock_purchase`, approval tool, skill): pass `productRef` and the offer link from `get_product_offers`
- [x] 5. Tests: node script with a fake idealo client (price match, price changed, offer gone, empty first page, bad price text,
      no offer link -> cheapest, page limit); existing gates: pytest, ruff, `ui_wallet_smoke.mjs`, `offline_agent_budget_check.mjs`, guard checks
- [x] 6. Live proof on localhost with idealo signed in: Teen orders headphones or a book within 50 €; Child asks for a dress above
      20 € -> refused -> Ask a parent -> Parent approves; changed price -> 409; guided story finishes with idealo connected
- [x] 7. Handover, pending and README text; PR with the `automerge` label

Risks and limits:
- idealo trial: 500 calls per day. One order costs 2 to 7 extra calls (details + offer pages).
- Prices change: an order can fail with "price changed" between search and order. That is correct, not a bug.
- Live search results are still not budget-filtered (only the mock is); the wallet still refuses at order time. Not in this task.
- The order is recorded in the family wallet only. Nobody pays a shop, as before.
- Not in this task: the summary line "Teen 0,00 € left" after a stopped story (looks like a display bug; not checked in code).
- Results 2026-12-08 (localhost, idealo signed in, model via TrustBoris LLM Gateway, wallet direct): Teen ordered Sony WH-CH520 White
  30,94 € (24,99 + 5,95 shipping, voelkner.de) through the Order button; price 1,00 € for a 32,61 € offer -> 409 "the price changed";
  foreign link -> 400; Child 32,61 € -> canAskParent -> request -> Parent approved -> order at galaxus.de; guided story finished
  with idealo connected (3 cases, family 278,04 € left); GTA 6 as Teen -> "nothing fits, ask a parent". `live_price_check.mjs` 41/41,
  `ui_wallet_smoke.mjs` 51 PASS 0 FAIL (offline server), `offline_agent_budget_check.mjs` 10/10, `public_guard_check.mjs` 0 FAIL,
  pytest 249 passed 16 skipped, ruff clean. Owner's choice: live chips "GTA 6, headphones, sneakers, school backpack".
- Open: the real model listed the two over-budget GTA offers in a table (skill says not to; the wallet refuses them); SINGLE_OFFER
  items (digital keys) are not checked and fail closed; no parental content filter exists.

## Task 16 — Parent content filter: age rating and blocked categories (2026-12-08, rhaveen-sa)
Owner asked: a teen or child must not order inappropriate items alone (USK/PEGI 18 games such as GTA 6, alcohol, tobacco,
adult products). The item is not hidden; it goes to a parent ("a parent must approve"). Today only budgets limit orders.
The rule lives in the Family Wallet MCP, not in the prompt. The Node server takes the content facts from idealo, never from
the client or the model.

Found on 2026-12-08 (live idealo MCP, DE):
| Product | itemType | Rating fields | categoryId in the offer's `relocatorUrl` |
|---|---|---|---|
| GTA 6 PS5, 77,59 € | PRODUCT | `productSpecification` "USK-Freigabe: 18 Jahre", "PEGI-Freigabe: 18 Jahre", "Achtung: Abgabe an Personen unter 18 Jahren verboten!", "Zielgruppe: für Erwachsene"; same in `productOverview` | 32482 (PS5 Spiele) |
| GTA 6 PSN key, 67,73 € | SINGLE_OFFER | none (`groups: []`, `productOverview: []`) | 32482 |
| GTA 5 PS5, 14,95 € + 4,99 € | PRODUCT | USK 18, PEGI 18, "Achtung ... unter 18 ... verboten" | 32482 |
| Tullibardine whisky 0,7 l | PRODUCT | no USK; "Achtung: Abgabe an Personen unter 18 Jahren verboten!" | 10454 (Whisky) |
- The search result `url` has no categoryId. Only server-fetched offers carry it (`relocatorUrl`).
- Game categories seen: 32482 PS5, 25476 PS4, 15296 PS3, 8494 PC, 25478 Xbox One, 15297 Xbox 360, 15294 Retro, 21160 Videospiele.
  Switch and Xbox Series IDs: look up live in step 2, never guess.
- Alcohol categories seen: 10454 Whisky, 11012 Rum, 10452 Champagner/Sekt/Prosecco. Wine, beer, other spirits: look up live.
- Tobacco: the search "E-Zigarette Tabak" returned perfume and cigarette stuffing machines, no tobacco. No ID is invented.
- GTA 5 PS5 (19,94 € with shipping) fits Teen's 50 €. So the live proof shows the age rule alone, not the budget.

```mermaid
sequenceDiagram
  participant U as Teen (browser)
  participant S as server.js verifyOrder
  participant C as content-rating.js
  participant I as idealo MCP (live)
  participant W as Family Wallet MCP
  U->>S: order {productRef, productUrl, priceEur}
  S->>I: get_product_offers + get_product_details (already in verifyLiveOffer)
  S->>C: contentFacts(details, chosen offer)
  C-->>S: {content_category: game|alcohol|tobacco|adult|other, age_rating: int|null}
  S->>W: place_order(..., content_category, age_rating) as Teen
  alt content rule blocks (checked before the caps)
    W-->>S: refused CONTENT_BLOCKED "Blocked by a parent setting: age 18 games."
    S-->>U: 409 canAskParent, reason shown, "Ask a parent" button
    U->>S: Ask a parent
    S->>W: request_approval(..., content facts)  (stored on the request)
    Note over W: Parent sees the reason and approves. approve_request does not re-run the content rule.
  else allowed
    W-->>U: ordered (budget rules as before)
  end
```

Wallet rule (teen and child only; a parent is never filtered):
1. `content_category` missing or not in {game, alcohol, tobacco, adult, other} -> `CONTENT_UNKNOWN`, routed to a parent.
2. Category in the member's blocked list -> `CONTENT_BLOCKED`.
3. `age_rating` > member's `max_age_rating` -> `CONTENT_BLOCKED`.
4. Category `game` and `age_rating` null -> `CONTENT_BLOCKED` (fail closed). Intended: this holds even when the parent sets
   the max age to 21, because an unrated game is unknown, not "all ages".
5. Else the budget rules run as today.
Defaults when the stored value is NULL (also after the migration on the public VM): teen max 16, child max 12, both block
alcohol, tobacco, adult. Parent: never filtered.

Steps (orchestrated: Opus designs, reviews and runs the live proof; Sonnet builds from exact specs):
- [x] 1. **wallet-dev (Sonnet)**, files `src/family_shopper/wallet/{db,service,server}.py`, `scripts/seed_wallet.py`,
      `scripts/reset_demo_wallet.py`, `config/family_budget.example.yaml`, `evals/drivers.py`:
      - `members`: add `max_age_rating INTEGER NULL CHECK (0..21)`, `blocked_categories TEXT NULL` (comma list).
        `approval_requests`: add `content_category TEXT NULL`, `age_rating INTEGER NULL`, `block_reason TEXT NULL`.
        Idempotent migration with `PRAGMA table_info` + `ALTER TABLE ADD COLUMN`; NULL means role default.
      - `place_order(product_name, shop, deep_link, price_cents, content_category=None, age_rating=None)` and the same two
        params on `request_approval`. The content rule runs before `_check_caps`. Refusal codes `CONTENT_BLOCKED` /
        `CONTENT_UNKNOWN`, reason text: "Blocked by a parent setting: age 18 games." / "Blocked by a parent setting:
        alcohol." / "A parent must approve: the product type is unknown." Each ends with " A parent can step in."
      - `request_approval` stores the facts and the reason. `approve_request` places the order with no content check.
      - New tool `set_content_filter(target, max_age_rating, blocked_categories)`: parent only (`NOT_A_PARENT`), target a teen or
        child (`NOT_FILTERED_ROLE` for a parent), validates values. `check_budget` returns the caller's filter.
      - Gating lists in `evals/harness.py`: teen and child do not see `set_content_filter`.
      - Existing callers in `evals/drivers.py` pass `content_category="other"`.
- [x] 2. **Opus (me)**, `src/content-rating.js` (new) + `src/idealo-price.js`: `contentFacts(details, offer)`. Category from the
      chosen offer's `relocatorUrl` categoryId (map table); age = max of USK/PEGI in `productSpecification` and `productOverview`
      ("18 Jahre", "ab 16", "ohne Altersbeschränkung" -> 0); "unter 16/18 Jahren verboten" -> 16/18 in any category;
      **changed:** "für Erwachsene" is not read as 18, because idealo also uses it for adult bikes and clothes;
      USK/PEGI present with an unknown category -> `game`. Look up Switch, Xbox Series, wine, beer IDs live first.
      `verifyLiveOffer` returns the facts with the order.
- [x] 3. **Opus (me)**, `src/server.js`, `src/mock-catalogue.js`, `web/shopper-app.jsx`: send the facts to `place_order` and
      `request_approval`; mock products get `content_category`/`age_rating`; a `CONTENT_*` refusal becomes 409 `canAskParent`
      with the wallet's reason; UI parent setting in the budgets panel (max age, blocked categories); the parent's request list
      shows the reason. Steps 1 and 2 touch different files and run in parallel; step 3 follows both.
- [x] 4. **test-eval (Sonnet)**: `tests/test_content_filter.py`: teen blocked for USK 18 within budget; child blocked for alcohol;
      game with no rating blocked; missing category -> `CONTENT_UNKNOWN`; parent allowed; teen calls `set_content_filter` -> refused;
      forged member identity refused; approve after a block places the order; NULL defaults after migration.
      `scripts/content_filter_check.mjs` (like `live_price_check.mjs`, fake idealo client): GTA 6 PRODUCT -> game/18, PSN key
      SINGLE_OFFER -> game/null (fail closed), whisky -> alcohol/18, headphones -> other/null, a spoofed `categoryId` in a
      client link is ignored.
- [x] 5. **reviewer (Opus)**: diff review for filter bypass, identity spoofing, fail-open paths. Gates: pytest, ruff,
      `live_price_check.mjs`, `content_filter_check.mjs`, `ui_wallet_smoke.mjs`, `offline_agent_budget_check.mjs`, guard checks.
- [x] 6. **Opus (me)**, live run on localhost with idealo signed in: Teen orders GTA 5 PS5 (19,94 €, inside budget) -> "Blocked by a
      parent setting: age 18 games" -> Ask a parent -> Parent approves -> order. Teen orders headphones -> ordered. Parent orders GTA 6
      -> ordered. Record results here.
      **Mock path:** `src/server.js` sends `content_category: "other"` for mock offers; `src/mock-catalogue.js` is unchanged.
- [x] 7. **docs-demo (Sonnet)**: README, `doc/handover/HANDOVER.md`, `doc/tasks/pending.md`, `doc/research/idealo_samples.md`
      (rating fields). Then PR with the `automerge` label.

Results (2026-12-08):
- Gates: `uv run ruff check .` passes; pytest 265 passed, 16 skipped; `content_filter_check.mjs` 32/32; `live_price_check.mjs`
  41/41; `offline_agent_budget_check.mjs` and `public_guard_check` pass; `vite build` passes.
- Live run on localhost:6274 in Chrome (live idealo, TrustBoris LLM Gateway, wallet direct):
  - Teen orders GTA 5 PS5 at saturn.de, 19,94 € (inside 50 €) -> refused: "Blocked by a parent setting: age 18 games."
    -> Ask a parent -> the parent sees the reason and approves -> order recorded.
  - Teen orders Philips TAH2000 headphones, 23,01 € -> ordered (7,05 € left).
  - Parent orders GTA 6 PS5 at joybuy.de, 79,00 € -> ordered (family 278,05 € left).
- Phone layout (owner report): at 390 px the sticky top bar took 30% of the screen, the chat scrolled inside the page and
  prices wrapped. Fixed in `web/styles.css` (<= 640 px block) and `web/shopper-app.jsx` (toast clears after 5 s; story scroll
  works without the inner chat scroll). Checked in Chrome in a 390 px frame; page width 375 px, no sideways scroll.
- Done: the TrustBoris Agent Gateway path is verified on the public VM through the TrustBoris Agent Gateway (2026-12-08, main session): `/api/state` shows the filter; `set_content_filter` as parent 200, as teen 403 `NOT_A_PARENT`; the guided story ran, so `place_order` with the new params passes the gateway. Nothing had to be allowed at Boris: per-role gating at Boris is not in place, the wallet is the per-role gate.
- Decided (owner, 2026-12-08): `POST /api/family/content-filter` stays open in the public demo, like the budget routes.
  Visitors can try the parent setting; the demo reset restores the defaults.

Trust boundary (for the reviewer): the wallet trusts its caller (the Node server) for content facts, as it already does for the
price. The model never calls the wallet directly in the web app; eval drivers do, as test clients. A missing value counts as unknown.

Risks and limits:
- Category map is a fixed list of idealo IDs. A new idealo category for games or alcohol would pass as `other` unless the product
  carries USK/PEGI or "unter 18" text. Rated items are still caught.
- Search results are not filtered. GTA 6 is offered to Teen and routed to a parent at order time (owner's choice).
- Extra idealo calls: none; `verifyLiveOffer` already calls `get_product_details`.
- Builds on PR #88 (`src/idealo-price.js`, merged 2026-12-08). Branch `rhaveen-sa-content-filter` starts from `main` after #88.

## Task 17 — Content filter visible on the public VM: live idealo and rated sample items (2026-12-08, rhaveen-sa)
Owner: "Try live idealo on VM"; the main session's owner said yes to rated sample items as the fallback.

```mermaid
flowchart LR
  M[Mac: server on localhost:6274<br/>IDEALO_OAUTH_FILE=separate file] -->|Connect idealo in Chrome| I[idealo sign-in]
  I -->|callback localhost:6274| F[.data/vm-idealo-oauth.json]
  F -->|scp, then run as app user| V[VM volume idealo-auth<br/>/idealo/idealo-oauth.json]
  V --> A[app: verifySavedIdealoTokens<br/>at start, then every 5 min]
  A -->|verified| L[live idealo]
  A -->|no file or failed| S[sample catalogue<br/>GTA 6 game/18, whisky alcohol/18]
```

- [x] `src/idealo-oauth.js`: `IDEALO_OAUTH_FILE`; `verifySavedIdealoTokens` (no browser; public mode locks connect).
- [x] `src/server.js`: `usingMock` checks saved tokens (throttled); startup log names the catalogue; sample orders take
      `content_category`/`age_rating` from the server's own catalogue call (allowed values only).
- [x] `compose.public.yaml`, `docker/public/Dockerfile`: volume `idealo-auth` at `/idealo`, app only, owned by `app`.
- [x] Sample catalogue: `gta6-ps5` (game, 18) and `whisky-12` (alcohol, 18); chips "GTA 6" and "whisky"; tests in
      `tests/test_idealo_mock.py`.
- [x] Mac sign-in for the VM: `.claude/launch.json` entry `idealo-vm-signin` (local) runs the dev server on 6274 with
      `IDEALO_OAUTH_FILE` set to a separate file; "Connect idealo" in Chrome (never "Reconnect"). Result: `.data/vm-idealo-oauth.json`.
- [x] Proof on the Mac: `PUBLIC_DEMO=1` with only that file goes live by itself; connect/reconnect 403; Teen GTA 5 -> `CONTENT_BLOCKED`.
- [ ] VM (main session): deploy `main`, copy the file (runbook `deploy_public_vm.md`, "Live idealo on the VM"), check status live.

