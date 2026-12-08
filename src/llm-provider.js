// Author:    mikomeller, rhaveen-sa
// Version:   0.1.5
// Filename:  llm-provider.js
// Pathname:  src/llm-provider.js
// Purpose:   Bring-your-own model provider (incl. Affinidi TrustBoris LLM Gateway): preset registry, in-memory key store, Chat Completions tool loop
function isBorisUrl(value) {
  try {
    const { hostname } = new URL(String(value || "").trim());
    return hostname === "trustboris.ai" || hostname.endsWith(".trustboris.ai") || hostname.endsWith(".affinidi.io");
  } catch { return false; }
}

const PRESETS = [
  {
    id: "boris",
    label: "Affinidi TrustBoris LLM Gateway",
    baseUrl: process.env.BORIS_LLM_BASE_URL || (isBorisUrl(process.env.OPENAI_BASE_URL) ? process.env.OPENAI_BASE_URL : ""),
    defaultModel: process.env.BORIS_LLM_MODEL || "claude-sonnet-5-5",
    api: "chat-completions",
    editableBaseUrl: true,
    signupUrl: "https://trustboris.ai",
    keyLabel: "TrustBoris LLM Gateway API key",
    // TrustBoris dashboard, LLM Gateway → Code (2026-12-01): the project key goes in x-boris-api-key, not Authorization.
    keyHeader: "x-boris-api-key",
    urlPlaceholder: "https://agent-stream-.../models/<project-slug>/v1",
    note: "Sign in with your email at trustboris.ai, or run boris login and boris env pull to fill .env.",
  },
  { id: "openai", label: "OpenAI / Codex API key", baseUrl: "https://api.openai.com/v1", defaultModel: process.env.OPENAI_MODEL || "gpt-6.2-sol", api: "responses", editableBaseUrl: false },
  // Base URL confirmed on docs.tokenfactory.nebius.com (2026-11-27). The default model is a guess: pick one from your Nebius console.
  { id: "nebius", label: "Nebius Token Factory", baseUrl: "https://api.tokenfactory.nebius.com/v1", defaultModel: "meta-llama/Llama-3.3-70B-Instruct", api: "chat-completions", editableBaseUrl: true, unverified: false, modelUnverified: true, note: "Base URL taken from Nebius' documentation; check the model name in your Nebius console." },
  { id: "custom", label: "Any OpenAI-compatible endpoint", baseUrl: "", defaultModel: "", api: "chat-completions", editableBaseUrl: true },
];
export const presets = () => PRESETS.map((p) => ({ ...p }));
const preset = (id) => PRESETS.find((p) => p.id === id);

export function validateBaseUrl(value) {
  let url;
  try { url = new URL(String(value || "").trim()); } catch { return "The base URL is not a valid URL."; }
  if (url.username || url.password) return "The base URL must not contain credentials.";
  const local = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  // No link-local or private address literals (cloud metadata, internal hosts).
  if (!local && /^(169\.254\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|0\.|\[f[cde])/i.test(url.hostname)) return "The base URL must not point to a private or link-local address.";
  if (url.protocol !== "https:" && !(url.protocol === "http:" && local)) return "The base URL must start with https:// (http:// only for localhost).";
  return null;
}

let config = initialConfig();
function initialConfig() {
  const e = process.env;
  const borisOpenaiBase = isBorisUrl(e.OPENAI_BASE_URL);
  const customOpenaiBase = Boolean(e.OPENAI_BASE_URL && !validateBaseUrl(e.OPENAI_BASE_URL) && e.OPENAI_BASE_URL.trim().replace(/\/+$/, "") !== "https://api.openai.com/v1");
  let providerId;
  if (preset(e.LLM_PROVIDER)) providerId = e.LLM_PROVIDER;
  else if (!e.LLM_API_KEY && (e.BORIS_API_KEY || e.BORIS_LLM_BASE_URL || borisOpenaiBase)) providerId = "boris";
  else if (!e.LLM_API_KEY && e.OPENAI_API_KEY) providerId = customOpenaiBase ? "custom" : "openai";
  else if (e.LLM_API_KEY) providerId = "custom";
  else providerId = "openai";
  const p = preset(providerId);
  const rawBase = e.LLM_BASE_URL
    || (providerId === "boris" ? (e.BORIS_LLM_BASE_URL || (borisOpenaiBase ? e.OPENAI_BASE_URL : "")) : "")
    || (providerId === "custom" && customOpenaiBase ? e.OPENAI_BASE_URL : "");
  const baseUrl = (rawBase && !validateBaseUrl(rawBase) ? rawBase.trim() : p.baseUrl).replace(/\/+$/, "");
  const apiKey = e.LLM_API_KEY
    || (providerId === "boris" ? (e.BORIS_API_KEY || (borisOpenaiBase ? e.OPENAI_API_KEY : "")) : "")
    || (providerId === "openai" ? e.OPENAI_API_KEY : "")
    || (providerId === "custom" && customOpenaiBase ? e.OPENAI_API_KEY : "")
    || "";
  const model = e.LLM_MODEL
    || (providerId === "boris" ? e.BORIS_LLM_MODEL : "")
    || (providerId === "openai" ? e.OPENAI_MODEL : "")
    || p.defaultModel;
  return { providerId, baseUrl, model, apiKey };
}

export const hasKey = () => Boolean(config.apiKey && config.baseUrl);
export const activeConfig = () => ({ ...config });
export const activeApi = () => preset(config.providerId).api;
export const mode = () => (hasKey() && process.env.OFFLINE_DEMO !== "1" ? `llm:${config.providerId}` : "offline-mock");

// Public view: never contains any key, only whether one exists and its last 4 characters.
export function publicState() {
  return {
    providers: presets(),
    active: { providerId: config.providerId, baseUrl: config.baseUrl, model: config.model, hasKey: hasKey(), keyLast4: hasKey() ? config.apiKey.slice(-4) : null },
    boris: {
      llmGatewayConfigured: config.providerId === "boris" && hasKey(),
      agentGatewayUrlConfigured: Boolean(process.env.BORIS_AGENT_URL),
      agentKeyConfigured: Boolean(process.env.BORIS_AGENT_KEY),
      walletViaAgentGateway: process.env.WALLET_VIA_BORIS === "1",
      walletIdentityResolver: process.env.WALLET_IDENTITY_RESOLVER || "token",
    },
    mode: mode(),
  };
}

// Returns an error string or null. Omitted apiKey keeps the current key when the provider stays the same.
export function setConfig({ providerId, baseUrl, model, apiKey }) {
  const p = preset(providerId);
  if (!p) return "Unknown provider.";
  const url = String(p.editableBaseUrl ? (baseUrl || p.baseUrl) : p.baseUrl).trim();
  const problem = validateBaseUrl(url);
  if (problem) return problem;
  const chosenModel = String(model || p.defaultModel || "").trim().slice(0, 200);
  if (!chosenModel) return "Enter a model name.";
  // A stored key is kept only when provider AND base URL are unchanged, so it can never be sent to a new host.
  const newBase = url.replace(/\/+$/, "");
  let key = config.providerId === providerId && config.baseUrl === newBase ? config.apiKey : "";
  if (typeof apiKey === "string" && apiKey.trim()) key = apiKey.trim().slice(0, 500);
  config = { providerId, baseUrl: url.replace(/\/+$/, ""), model: chosenModel, apiKey: key };
  return null;
}
export const forgetKey = () => { config = { ...config, apiKey: "" }; };

// Responses-style tool definitions -> Chat Completions format.
export const toChatTools = (tools) => tools.map((t) => ({ type: "function", function: { name: t.name, description: t.description, parameters: t.parameters } }));

// Auth header for the active provider: a preset with keyHeader sends the key there, the others use Bearer.
export function authHeaders(apiKey = config.apiKey) {
  const header = preset(config.providerId)?.keyHeader;
  return header ? { [header]: apiKey } : { Authorization: `Bearer ${apiKey}` };
}

// Chat Completions tool loop (up to 6 turns). callTool(name, args) returns a JSON-able result; errors are fed back to the model.
// runCalls(calls, run) may run the calls of one turn at the same time; the default runs them in order.
const inOrder = async (calls, run) => { const out = []; for (const c of calls) out.push(await run(c)); return out; };
export async function chatCompletionsLoop({ system, messages, tools, callTool, maxTurns = 6, runCalls = inOrder }) {
  const { baseUrl, model, apiKey } = config;
  const convo = [{ role: "system", content: system }, ...messages];
  const chatTools = toChatTools(tools);
  for (let turn = 0; turn < maxTurns; turn += 1) {
    const res = await fetch(`${baseUrl}/chat/completions`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...authHeaders(apiKey) },
      body: JSON.stringify({ model, messages: convo, tools: chatTools }),
    });
    if (!res.ok) {
      // The upstream body is not passed on: it could echo the request headers (the key).
      throw new Error(`The model provider answered ${res.status}.${res.status === 401 || res.status === 403 ? " Check the API key." : ""}`);
    }
    const msg = (await res.json()).choices?.[0]?.message;
    if (!msg) throw new Error("The model provider returned no message.");
    const calls = msg.tool_calls || [];
    if (!calls.length) return msg.content || "I couldn't prepare a response. Please try again.";
    convo.push({ role: "assistant", content: msg.content ?? null, tool_calls: calls });
    const results = await runCalls(calls.map((c) => ({ ...c, name: c.function?.name })), async (call) => {
      try { return await callTool(call.function?.name, JSON.parse(call.function?.arguments || "{}")); }
      catch (error) { return { error: true, message: error.message }; }
    });
    calls.forEach((call, i) => convo.push({ role: "tool", tool_call_id: call.id, content: JSON.stringify(results[i]) }));
  }
  return "I hit the tool-call limit. Please try again.";
}
