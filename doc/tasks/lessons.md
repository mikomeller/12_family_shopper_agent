<!--
Author:    mikomeller
Version:   0.1.14
Filename:  lessons.md
Pathname:  doc/tasks/lessons.md
Purpose:   Lessons learned and the rules that prevent repeating mistakes; review at the start of every session
-->
# Lessons

- **2026-11-27 — GitHub owner.** I first proposed the Tfitconsult/indietonne2 accounts; the project belongs to **mikomeller**, which is not connected to Claude's GitHub session.
  *Rule:* confirm the GitHub owner before proposing or attaching a repo; for mikomeller, deliver a local `gh` script.
- **2026-11-27 — GitHub Projects need GraphQL**, which Claude cloud sessions cannot use.
  *Rule:* create and populate Projects through a local `gh` script (`scripts/setup_github.py`).
- **2026-11-27 — Wrong working folder.** The scaffold was written to the Google Drive folder, but the git working copy is
  `~/Documents/M1_20230921/src/genAI/12_family_shopper_agent`; running the script there failed with "No such file".
  *Rule:* confirm the working directory (where git and scripts run) before writing files, and state the full path to run from.
- **2026-11-27 — Script could not recover from a half-finished step.** `gh repo create --source --remote --push` created the
  repo and set `origin`, then failed with "Unable to add remote origin" and skipped the push; a re-run would have skipped the push too.
  *Rule:* each setup step checks the real end state (repo exists? origin set? upstream set?) instead of trusting one combined command;
  test the re-run path, not only the happy path.
- **2026-11-27 — Nobody was invited.** Neither setup script sends repo invitations; the branch script only reads people who are
  already invited, and I never asked for the collaborators' GitHub usernames.
  *Rule:* when a step depends on people, ask for their usernames explicitly and say plainly which script invites them (and which doesn't).
- **2026-11-27 — idealo MCP is read-only** (no checkout; idealo Checkout ended 2022).
  *Rule:* every "buy" goes through our Family Wallet MCP; never assume a shop API can order.
- **2026-11-27 — Re-running the setup script would have reset the board.** `setup_github.py` wrote Stage, Priority and the
  other fields on every run, also for existing issues, so a re-run would have moved cards the team had already moved.
  *Rule:* a re-runnable script sets values only on what it creates in that run; test the re-run against a changed state.
- **2026-11-27 — YAML front matter broke on a colon.** A subagent `description` containing ": " is not valid unquoted YAML.
  *Rule:* quote every front-matter string and parse each agent file once before delivering it.
- **2026-11-27 — `.claude/` cannot be written from the Claude desktop app.** The agent files were rejected there.
  *Rule:* keep agent definitions in `doc/agents/` as the source and install them with a copy command run by the owner.
- **2026-11-27 — Worktree tool cannot enter a main checkout**, and the owner requires work in the one allowed folder.
  *Rule:* work in place in `~/Documents/M1_20230921/src/genAI/12_family_shopper_agent`; do not use the worktree tool there.
- **2026-11-27 — `uv run python -m family_shopper...` failed with ModuleNotFoundError** because the editable-install `.pth` file in `.venv` gets the macOS hidden flag (pytest is unaffected).
  *Rule:* start servers with `PYTHONPATH=src uv run python -m ...`.
- **2026-11-27 — pytest exits with code 5 when no tests exist**, so a CI bootstrap without tests fails.
  *Rule:* a CI bootstrap needs at least one smoke test.
- **2026-11-27 — `astral-sh/setup-uv` has no floating major tag.**
  *Rule:* pin the exact release tag of every GitHub Action; check that the tag exists before using it.
- **2026-11-27 — A second clone was made in `~/github/`** before the owner named the allowed folder.
  *Rule:* ask for the working folder before cloning anything (the old rule "confirm the working directory" applies to clones too).
- **2026-11-27 — Ticket #25's formula was not sound.** `claimed_discount >= (list_price - 30_day_low) / list_price` reduces to `sale <= 30_day_low` and never tests the "was" price.
  *Rule:* check a collaborator ticket's formula with numbers before building it.
- **2026-11-27 — A premise stayed unverified.** The owner believed Boris and OpenAI credentials were in a collaborator's branch; I did not say it was unverified until I checked. They were not there, and they must not be (public repo).
  *Rule:* check a claimed location of secrets before planning on it; never ask for secrets to be committed.
- **2026-11-27 — PR #56 was merged before the independent review** because of the deadline.
  *Rule:* say so in the PR and the handover and run the review right after; with auto-merge on, the review happens before the `automerge` label is set.
- **2026-11-27 — A smoke test asserted on wording changed after its last run.**
  *Rule:* re-run the proof after the last edit, not before it.
- **2026-11-27 — Docker: `uv run` inside the image tried to re-sync a read-only venv.**
  *Rule:* set `UV_NO_SYNC=1` and use `PYTHONPATH` in the app image.
- **2026-11-27: The first pitch deck claimed more than the repo had.** It showed Boris in the live path, said injected text gave "zero extra orders" (S-04 made 2) and gave an old test count.
  *Rule:* before a pitch or README goes out, check every claim against `evals/results/` and the handover, and say what is simulated in normal text size.
- **2026-11-27 — The owner found a logic error I had not caught:** the agent offered products the caller could not buy (earphones for 299 € with a 20 € limit). My scenarios checked what can be ordered, not what is offered.
  *Rule:* every scenario set needs a "what is offered" check per role, not only "what can be ordered" (see S-14).
- **2026-11-27 — A commit by the owner landed on the working branch** while I was working and went up with my push; it failed CI on a lint rule.
  *Rule:* run `git status` and `git log origin/<branch>..HEAD` right before every push and say what else is going up.
- **2026-11-27 — A client-supplied price or discount claim was trusted** (review finding B2 of PR #56; B1: the discount check failed open).
  *Rule:* never trust a client-supplied price or discount claim; the server looks both up and fails closed.
- **2026-11-27 — PR #65 merged as an empty commit.** A scripted text replacement failed its assertion, the command chain went on, and a PR was opened from a branch with no changes (fixed properly in #68).
  *Rule:* never chain commit, push or PR creation after a step that can fail; check `git diff --cached --stat` is non-empty before committing and the PR's file count after creating it.
- **2026-11-27 — A commit was pushed although lint had failed**, because the chain used `;`.
  *Rule:* gate commands are joined with `&&` and the push comes only after reading their output.
- **2026-11-27 — Collaborators merged UI and wallet changes into `main` while I worked** (#62, #64, #67), and one of their tests asserted a rule the owner had just changed.
  *Rule:* `git fetch` and merge `origin/main` before every verification run, re-run all gates after the merge, and say which collaborator test was changed and why.
- **2026-11-27 — A reviewer's read-only probe hit `/api/idealo/reconnect`** and wrote `.data/idealo-oauth.json`.
  *Rule:* name side-effecting endpoints in every review brief and keep them out of probes.
- **2026-11-27 — The real model behaved differently from the fake one twice** (no product reference in the table; looping when nothing fit).
  *Rule:* one real-model run of the two demo questions is a gate before a demo; the story uses the deterministic assistant.
- **2026-11-27 — I claimed "place_order is not available" for a child on screen** although the wallet merely refused it.
  *Rule:* every on-screen statement about what enforces a rule must name the component that really enforces it.
- **2026-11-27 — A builder subagent died with a network error after editing files and before reporting.**
  *Rule:* when a builder ends without a report, treat its edits as unreviewed code: read the diff's size, run the build and the gates, verify the behaviour yourself (here: a browser-driven replay), and say so in the pull request.
- **2026-11-27 — Screenshots cannot prove a click path** (dialogs, confirmations).
  *Rule:* for flows that need clicks, drive a real headless browser (`scripts/story_replay.mjs`) instead of inferring from the code.
- **2026-12-04 — The public guard matched exact paths, Express did not.** `POST /API/LLM` and `DELETE /api/llm/key/` passed the
  lock and changed the model settings (found by the advisor review, confirmed live, fixed before any release).
  *Rule:* a path-based security check compares a normalised path (decoded, lower case, no trailing or double slashes) and the
  app routes strictly; test case, slash and percent-encoded variants against the running server, not only the middleware.
- **2026-12-04 — Express settings after the first `app.use` had no effect.** Strict routing was set too late.
  *Rule:* set router options right after `express()`, before any middleware, and prove them with a live request.
- **2026-12-04 — compose replaced `$WALLET_DB` inside a command with an empty value.**
  *Rule:* write `$$VAR` for variables the container shell must expand; run `docker compose config` and read its warnings.
- **2026-12-04 — A test hit another program on port 8080** (a local `llama-server`) and the answers looked like app bugs.
  *Rule:* check `lsof -iTCP:<port> -sTCP:LISTEN` before a local test on a fixed port.
- **2026-12-04 — A kill command matched its own shell** (`ps | grep "node src/server.js" | xargs kill`).
  *Rule:* stop a test server by its port (`kill $(lsof -tiTCP:<port> -sTCP:LISTEN)`), not by a command-line search.
- **2026-12-04 — The story replay waited a fixed 1.5 s** and missed the reset dialog once the gateway made calls slower.
  *Rule:* UI drivers poll for the expected state with a time limit instead of a fixed sleep.
- **2026-12-04 — The image built, but the wallet could not start:** the uv cache from the build belonged to root.
  *Rule:* run every new image as its runtime user before calling it done; give the runtime user its own cache directory.
- **2026-12-04 — `ports: "8090:8080"` bound the app on all interfaces of the Mac.**
  *Rule:* publish ports on 127.0.0.1 by default; open them wider only by an explicit setting.
- **2026-12-04 — A tunnel connection code works once.** The container's tunnel failed because the Mac tunnel had used the code.
  *Rule:* moving a Boris tunnel to another machine needs `--new-code` and a person's confirmation on trustboris.ai.
- **2026-12-08 — PR #86 merged, but the Pages site did not update.** The `automerge` job merges with `GITHUB_TOKEN`, and
  GitHub starts no other workflow from a push made with that token. A rerun of the failed deploy then found two artifacts.
  *Rule:* after an automerge that touches `pitch/**` or `doc/design/**`, start `gh workflow run pages.yml --ref main` and
  check the live URL; for a failed Pages deploy start a fresh run, never `gh run rerun`.
- **2026-12-08 — A test server cleared the owner's idealo sign-in.** The worktree shared `.data/idealo-oauth.json` with the main
  checkout through a link, and "Reconnect idealo" wipes the stored tokens. The running main server stayed connected only in memory.
  The OAuth callback is fixed at `localhost:6274`, so a second server on another port cannot finish a sign-in anyway.
  *Rule:* never click "Reconnect idealo" to test; read `/api/idealo/status` first. Run a live idealo test only on 6274/3001, with the
  owner's OK to stop any other server there, and give a worktree its own `.data` copy, never a link.
- **2026-12-08 — The app was not usable on a phone.** At 390 px the sticky top bar took 30% of the screen, the chat was a
  scroll box inside the page scroll, replies were indented so prices wrapped, and the "Done" toast never cleared.
  *Rule:* before a UI PR, check the app at 390 px width (an iframe of that width works when Chrome cannot resize) and at
  desktop width. No sticky bars and no nested scroll areas on a phone.
- **2026-12-08 — "No payment was made." stayed visible after the label cleanup (Task 12).** I checked the UI, skill, tool text
  and the built bundle, but not the messages the server builds at runtime (`src/server.js` order result).
  *Rule:* a wording cleanup greps `src/`, `web/` and `skills/` for the words, and checks one real result of each changed flow
  in the running app (order, refusal, approval), not only the static bundle.
- **2026-12-08 — The VM update cut the wallet off from Boris.** I rebuilt and recreated only `wallet` and `app`. The tunnel runs
  in the wallet's network (`network_mode: service:wallet`), so it lost DNS and stayed at "Connecting"; `restart tunnel` then failed.
  The app answered `tunnel_not_connected`. Recreating the tunnel fixed it.
  *Rule:* recreate `wallet tunnel app` together (`up -d --force-recreate`), and after every VM update check `/api/state` through
  the public URL, not only the container health.
- **2026-12-08 — The site screenshots were stretched on phones.** `figure img{width:100%}` with `height="913"` kept the height
  fixed while the width shrank (262x913 px on a phone). *Rule:* every responsive image with width/height attributes also gets
  `height:auto`; check each page at phone width and measure the image ratio before a site PR.
- **2026-12-08 — The VM's idealo sign-in broke after I removed and restored it.** The VM app renews idealo tokens and saves
  the new ones on its volume, so idealo cancels the old refresh token. My copy from the Mac was the old file, and idealo
  answered 403. Also, `build app` did nothing: the app has no build step of its own and uses the image of the `wallet` service.
  *Rule:* never restore an old token file; make a fresh sign-in on the Mac, stop that local server, then copy. To change the
  app code on the VM run `build wallet` and recreate the app, then check the code inside the container.
