// Author:    rhaveen-sa
// Version:   0.1.2
// Filename:  public-guard.js
// Pathname:  src/public-guard.js
// Purpose:   Abuse limits for the public demo (PUBLIC_DEMO=1): locked settings routes, per-IP and daily request limits
//            with a bounded in-memory store. No dependency; one process, so memory counters are enough.

export const isPublicDemo = (env = process.env) => env.PUBLIC_DEMO === "1";

// Routes that change shared settings for every visitor. In the public demo nobody may change them from the browser.
export const LOCKED_ROUTES = [
  ["POST", "/api/llm"],
  ["DELETE", "/api/llm/key"],
  ["POST", "/api/idealo/connect"],
  ["POST", "/api/idealo/reconnect"],
  ["GET", "/oauth/callback"],
];

const num = (value, fallback) => {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : fallback;
};

export function limitsFromEnv(env = process.env) {
  return {
    apiPerMinute: num(env.PUBLIC_API_PER_MINUTE, 120),
    chatPerHour: num(env.PUBLIC_CHAT_PER_HOUR, 20),
    chatPerDay: num(env.PUBLIC_CHAT_PER_DAY, 300),
    apiPerDay: num(env.PUBLIC_API_PER_DAY, 20000),
    maxClients: num(env.PUBLIC_MAX_TRACKED_IPS, 5000),
  };
}

// Fixed-window counters per key. The store never holds more than maxKeys entries: expired ones go first, then the oldest.
export class WindowCounter {
  constructor(windowMs, maxKeys, now = () => Date.now()) {
    this.windowMs = windowMs;
    this.maxKeys = maxKeys;
    this.now = now;
    this.map = new Map();
  }

  hit(key, limit) {
    const t = this.now();
    let entry = this.map.get(key);
    if (!entry || t - entry.start >= this.windowMs) {
      this.map.delete(key);
      entry = { start: t, count: 0 };
      this.#makeRoom(t);
      this.map.set(key, entry);
    }
    entry.count += 1;
    return { allowed: entry.count <= limit, retryAfterS: Math.ceil((entry.start + this.windowMs - t) / 1000) };
  }

  #makeRoom(t) {
    if (this.map.size < this.maxKeys) return;
    for (const [k, e] of this.map) if (t - e.start >= this.windowMs) this.map.delete(k);
    while (this.map.size >= this.maxKeys) this.map.delete(this.map.keys().next().value);
  }

  get size() { return this.map.size; }
}

// The path as a router could match it: percent codes decoded, lower case, no repeated or trailing slashes.
// The guard compares this form, so /API/LLM, /api/llm/ or /api/%6Clm cannot slip past a lock or a limit.
export function normalPath(url) {
  let p = String(url || "").split("?")[0].split("#")[0];
  for (let i = 0; i < 3; i += 1) {
    try { const d = decodeURIComponent(p); if (d === p) break; p = d; } catch { break; }
  }
  p = p.toLowerCase().replace(/\/{2,}/g, "/");
  if (p.length > 1) p = p.replace(/\/+$/, "");
  return p || "/";
}

// Express middleware for the public demo. Mount on "/" before the routes.
export function publicGuard(given = limitsFromEnv(), now = () => Date.now()) {
  const limits = { ...limitsFromEnv({}), ...given }; // a missing field takes its default, never "no limit"
  const perMinute = new WindowCounter(60_000, limits.maxClients, now);
  const chatHour = new WindowCounter(3_600_000, limits.maxClients, now);
  const chatDay = new WindowCounter(86_400_000, 1, now);
  const apiDay = new WindowCounter(86_400_000, 1, now);
  const locked = new Set(LOCKED_ROUTES.map(([m, p]) => `${m} ${p}`));
  const tooMany = (response, retryAfterS, error) => response.status(429).set("Retry-After", String(retryAfterS)).json({ error });

  return (request, response, next) => {
    const pathOnly = normalPath(request.originalUrl);
    if (locked.has(`${request.method} ${pathOnly}`)) {
      return response.status(403).json({ error: "This setting is locked in the public demo." });
    }
    if (pathOnly !== "/api" && !pathOnly.startsWith("/api/")) return next();
    const ip = request.ip || "unknown";
    const minute = perMinute.hit(ip, limits.apiPerMinute);
    if (!minute.allowed) return tooMany(response, minute.retryAfterS, "Too many requests. Please wait a minute.");
    // One cap for all visitors together, so no loop can use up the gateway's data allowance.
    const allDay = apiDay.hit("all", limits.apiPerDay);
    if (!allDay.allowed) return tooMany(response, allDay.retryAfterS, "The demo's request limit for today is reached. Please come back tomorrow.");
    // The guided story (scripted: true) uses no model, so it only counts against the per-minute limit.
    if (request.method === "POST" && pathOnly === "/api/chat" && request.body?.scripted !== true) {
      const hour = chatHour.hit(ip, limits.chatPerHour);
      if (!hour.allowed) return tooMany(response, hour.retryAfterS, "Chat limit for this hour reached. The guided story still works.");
      const day = chatDay.hit("all", limits.chatPerDay);
      if (!day.allowed) return tooMany(response, day.retryAfterS, "The demo's chat limit for today is reached. The guided story still works.");
    }
    next();
  };
}

// Browser security headers for the public demo. The built UI loads only its own scripts and styles.
export function securityHeaders(_request, response, next) {
  response.set({
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "no-referrer",
    "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
    "Cross-Origin-Opener-Policy": "same-origin",
    "Content-Security-Policy": "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https:; connect-src 'self'; font-src 'self' data:; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'",
  });
  next();
}

// Public view of the model settings: no base URL, no key digits, only what the UI needs to show.
export const publicLlmView = (state) => ({ ...state, active: { ...state.active, baseUrl: null, keyLast4: null }, providers: [] });
