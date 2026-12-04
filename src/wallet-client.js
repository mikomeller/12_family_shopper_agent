// Author:    mikomeller
// Version:   0.1.2
// Filename:  wallet-client.js
// Pathname:  src/wallet-client.js
// Purpose:   Node client for the Family Wallet MCP: one stdio process per member, or (WALLET_VIA_BORIS=1) MCP over HTTP through the TrustBoris Agent Gateway; callWallet(memberId, tool, args), resetDemoWallet()
import { execFile, execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Client, StreamableHTTPClientTransport } from "@modelcontextprotocol/client";
import { StdioClientTransport } from "@modelcontextprotocol/client/stdio";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
// Secret stays in memory (or in the user's .env); it is never written anywhere by this code.
const secret = process.env.WALLET_TOKEN_SECRET || randomBytes(32).toString("hex");
const baseEnv = { ...process.env, PYTHONPATH: path.join(root, "src"), WALLET_TOKEN_SECRET: secret };
delete baseEnv.WALLET_MEMBER_TOKEN;
const uvBin = process.env.UV_BIN || "uv";

// Gateway mode (opt-in): every wallet call goes over MCP/HTTP through the TrustBoris Agent Gateway, which refuses
// callers without the project key. The member stays the signed token, sent in the request _meta. Fail closed:
// when the gateway fails there is no direct fallback.
export const MEMBER_TOKEN_META_KEY = "family-shopper/member-token";
export const viaGateway = () => process.env.WALLET_VIA_BORIS === "1";

export function gatewayTarget(env = process.env) {
  const agentUrl = String(env.BORIS_AGENT_URL || "").trim().replace(/\/+$/, "");
  const url = String(env.WALLET_MCP_URL || "").trim() || (agentUrl ? `${agentUrl}${env.BORIS_AGENT_MCP_PATH ?? ""}` : "");
  if (!url) throw new Error("WALLET_VIA_BORIS=1 needs BORIS_AGENT_URL (run boris env pull) or WALLET_MCP_URL.");
  if (!env.WALLET_TOKEN_SECRET) throw new Error("WALLET_VIA_BORIS=1 needs WALLET_TOKEN_SECRET, the same value the HTTP wallet uses.");
  const target = new URL(url);
  const headers = {};
  // The project key is sent only to the Boris agent host itself, never to another URL.
  if (agentUrl && env.BORIS_AGENT_KEY && target.origin === new URL(agentUrl).origin) headers[env.BORIS_AGENT_HEADER || "x-boris-api-key"] = env.BORIS_AGENT_KEY;
  return { url: target, headers };
}

let tokens = null;
const clients = new Map();

function loadTokens() {
  if (!tokens) {
    const out = execFileSync(uvBin, ["run", "python", "scripts/wallet_tokens.py"], { cwd: root, env: baseEnv, encoding: "utf8" });
    tokens = JSON.parse(out);
  }
  return tokens;
}

export function walletMemberIds() { return Object.keys(loadTokens()); }

function gatewayClient() {
  if (!clients.has("gateway")) {
    clients.set("gateway", (async () => {
      const { url, headers } = gatewayTarget();
      const transport = new StreamableHTTPClientTransport(url, { requestInit: { headers } });
      const client = new Client({ name: "family-shopper-ui", version: "0.1.0" });
      await client.connect(transport);
      return client;
    })().catch((error) => { clients.delete("gateway"); throw new Error(`TrustBoris Agent Gateway unreachable: ${error.message}`); }));
  }
  return clients.get("gateway");
}

async function clientFor(memberId) {
  const token = loadTokens()[memberId];
  if (!token) throw new Error(`Unknown wallet member: ${memberId}`);
  if (viaGateway()) return gatewayClient();
  if (!clients.has(memberId)) {
    clients.set(memberId, (async () => {
      const transport = new StdioClientTransport({
        command: uvBin,
        args: ["run", "python", "-m", "family_shopper.wallet.server"],
        cwd: root,
        env: { ...baseEnv, WALLET_MEMBER_TOKEN: token },
        stderr: "ignore",
      });
      const client = new Client({ name: "family-shopper-ui", version: "0.1.0" });
      await client.connect(transport);
      return client;
    })().catch((error) => { clients.delete(memberId); throw error; }));
  }
  return clients.get(memberId);
}

// Reset gate: while a reset runs no new wallet call starts; the reset waits until running calls finish.
let gate = null;
let inflight = 0;
let drained = null;

export async function callWallet(memberId, toolName, args = {}) {
  while (gate) await gate;
  inflight += 1;
  try { return await callWalletNow(memberId, toolName, args); }
  finally { if (--inflight === 0 && drained) drained(); }
}

async function callWalletNow(memberId, toolName, args) {
  const client = await clientFor(memberId);
  const request = { name: toolName, arguments: args };
  if (viaGateway()) request._meta = { [MEMBER_TOKEN_META_KEY]: loadTokens()[memberId] };
  let result;
  try { result = await client.callTool(request); }
  catch (error) {
    if (!viaGateway()) throw error;
    clients.delete("gateway"); // reconnect on the next call; never fall back to a direct wallet
    throw new Error(`TrustBoris Agent Gateway call failed: ${error.message}`);
  }
  if (result.structuredContent) return result.structuredContent;
  const text = (result.content || []).find((part) => part.type === "text")?.text;
  try { return JSON.parse(text); } catch { return { ok: false, error_code: "tool_error", reason: text || "Wallet tool failed." }; }
}

// Demo reset: scripts/reset_demo_wallet.py (one transaction, only the db at WALLET_DB; tokens stay valid because the secret is env-only).
// Cached child processes are closed first and respawn lazily on the next call.
export async function resetDemoWallet() {
  if (!process.env.WALLET_DB) throw new Error("WALLET_DB is not set; refusing to reset the wallet.");
  while (gate) await gate;
  let release;
  gate = new Promise((resolve) => { release = resolve; });
  try {
    if (inflight > 0) await new Promise((resolve) => { drained = resolve; });
    drained = null;
    await closeWallet();
    await new Promise((resolve, reject) => {
      execFile(uvBin, ["run", "python", "scripts/reset_demo_wallet.py"], { cwd: root, env: baseEnv, encoding: "utf8" },
        (error, _out, err) => (error ? reject(new Error(`Wallet reset failed: ${String(err).trim().split("\n").pop() || error.code}`)) : resolve()));
    });
  } finally {
    gate = null;
    release();
  }
}

export async function closeWallet() {
  const open = [...clients.values()];
  clients.clear();
  await Promise.all(open.map((p) => p.then((c) => c.close()).catch(() => {})));
}

for (const signal of ["SIGINT", "SIGTERM"]) process.once(signal, () => closeWallet().finally(() => process.exit(0)));
