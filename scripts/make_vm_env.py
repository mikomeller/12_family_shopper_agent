#!/usr/bin/env python3
# Author:    rhaveen-sa
# Version:   0.1.3
# Filename:  make_vm_env.py
# Pathname:  scripts/make_vm_env.py
# Purpose:   Build the public-demo .env for the VM from the Mac's .env (new WALLET_TOKEN_SECRET) without showing any value.
#            Puts one message for the VM's deploy agent on the clipboard (default), or a terminal command, or sends it over SSH.
"""Usage (on the Mac, in the repo folder):

  python3 scripts/make_vm_env.py --origin https://demo.example.org
      -> clipboard holds one message for the deploy agent (e.g. grokbot): paste it into its chat. Cleared after 2 min.
  python3 scripts/make_vm_env.py --origin https://demo.example.org --terminal
      -> clipboard holds a command; paste it into a terminal on the VM, in the repo folder.
  python3 scripts/make_vm_env.py --origin https://34-1-2-3.sslip.io --ssh user@vm:12_family_shopper_agent
      -> writes the file on the VM over SSH, nothing on the clipboard. For Google Cloud run `gcloud compute config-ssh`
         first; the host is then <vm>.<zone>.<project>.

Options: --trust-proxy N (default 1), --bind 0.0.0.0 (only if the VM's proxy reaches the app over the network),
--port 8080, --env-file PATH (default .env). Only variable names are printed, never values.
"""

import argparse
import hashlib
import secrets
import shlex
import subprocess
import sys
from pathlib import Path

COPIED = ["OPENAI_BASE_URL", "OPENAI_API_KEY", "OPENAI_MODEL", "BORIS_AGENT_URL", "BORIS_AGENT_HEADER", "BORIS_AGENT_KEY"]
REQUIRED = {"OPENAI_BASE_URL", "OPENAI_API_KEY", "BORIS_AGENT_URL", "BORIS_AGENT_KEY"}
CLEAR_AFTER_S = 120


def read_env(path: Path) -> dict[str, str]:
    values = {}
    for line in path.read_text("utf-8").splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        name, value = line.split("=", 1)
        value = value.strip()
        if len(value) >= 2 and value[0] == value[-1] and value[0] in "'\"":
            value = value[1:-1]  # boris env pull writes NAME='value'
        values[name.strip()] = value
    return values


def build(mac: dict[str, str], origin: str, trust_proxy: int, bind: str, port: int) -> str:
    missing = sorted(n for n in REQUIRED if not mac.get(n))
    if missing:
        raise SystemExit(f"Missing in the Mac .env: {', '.join(missing)}. Run `boris env pull` first.")
    if not origin.startswith("https://"):
        raise SystemExit("--origin must be the public https URL of the demo.")
    lines = [f"{n}={mac[n]}" for n in COPIED if mac.get(n)]
    lines.append(f"WALLET_TOKEN_SECRET={secrets.token_hex(32)}")  # new for the VM, never the Mac's
    origin = origin.rstrip("/")
    host = origin.removeprefix("https://")
    if not host or "/" in host:
        raise SystemExit("--origin must be only scheme and host, for example https://34-1-2-3.sslip.io")
    lines += [f"PUBLIC_ORIGIN={origin}", f"PUBLIC_HOST={host}",  # PUBLIC_HOST: Caddy's certificate name (profile https)
              f"TRUST_PROXY={trust_proxy}", f"APP_BIND={bind}", f"APP_PORT={port}"]
    for line in lines:
        if "\n" in line or "'" in line:
            raise SystemExit(f"Unsupported character in {line.split('=', 1)[0]}.")
    return "\n".join(lines) + "\n"


def paste_command(content: str) -> str:
    # Writes .env with mode 600 in the current folder; the heredoc is quoted, so the shell expands nothing.
    return f"(umask 077 && cat > .env <<'FAMILY_SHOPPER_ENV'\n{content}FAMILY_SHOPPER_ENV\n) && chmod 600 .env && echo '.env written'\n"


def agent_message(content: str) -> str:
    return ("Step 2, the .env file: run the command below exactly once, in the repo folder on this VM. It writes .env with "
            "mode 600. Do not print, log, copy or repeat the contents of .env or of this message anywhere. "
            "Then continue with step 3.\n\n```sh\n" + paste_command(content) + "```\n")


def names(content: str) -> str:
    return ", ".join(line.split("=", 1)[0] for line in content.splitlines())


def main() -> None:
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--origin", required=True)
    p.add_argument("--trust-proxy", type=int, default=1)
    p.add_argument("--bind", default="127.0.0.1")
    p.add_argument("--port", type=int, default=8080)
    p.add_argument("--env-file", default=".env")
    p.add_argument("--ssh", help="user@host:repo-folder on the VM")
    p.add_argument("--terminal", action="store_true", help="clipboard holds a shell command instead of an agent message")
    p.add_argument("--stdout", action="store_true", help=argparse.SUPPRESS)  # for tests only
    a = p.parse_args()

    content = build(read_env(Path(a.env_file)), a.origin, a.trust_proxy, a.bind, a.port)

    if a.stdout:
        sys.stdout.write(paste_command(content) if a.terminal else agent_message(content))
        return
    if a.ssh:
        host, _, folder = a.ssh.partition(":")
        remote = f"cd {shlex.quote(folder or '.')} && umask 077 && cat > .env && chmod 600 .env"
        subprocess.run(["ssh", host, remote], input=content, text=True, check=True)
        print(f"Written on {host}: {folder or '.'}/.env (mode 600) with {names(content)}")
        return

    command = paste_command(content) if a.terminal else agent_message(content)
    subprocess.run(["pbcopy"], input=command, text=True, check=True)
    digest = hashlib.sha256(command.encode()).hexdigest()
    # Clear the clipboard later, but only if it still holds this command.
    clear = (f"import hashlib,subprocess,time;time.sleep({CLEAR_AFTER_S});"
             f"c=subprocess.run(['pbpaste'],capture_output=True).stdout;"
             f"hashlib.sha256(c).hexdigest()=='{digest}' and subprocess.run(['pbcopy'],input=b'')")
    subprocess.Popen([sys.executable, "-c", clear], start_new_session=True,
                     stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    if a.terminal:
        print(f"Copied to the clipboard: a command that writes .env with {names(content)}.")
        print("Paste it into a terminal on the VM, in the repo folder, and press Enter.")
    else:
        print(f"Copied to the clipboard: one message for the deploy agent that writes .env with {names(content)}.")
        print("Paste it into the grokbot chat when it waits at step 2. The agent and its provider can read the keys.")
    print(f"The clipboard is cleared in {CLEAR_AFTER_S // 60} minutes.")


if __name__ == "__main__":
    main()
