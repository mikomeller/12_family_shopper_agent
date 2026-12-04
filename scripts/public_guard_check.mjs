// Author:    rhaveen-sa
// Version:   0.1.1
// Filename:  public_guard_check.mjs
// Pathname:  scripts/public_guard_check.mjs
// Purpose:   Checks src/public-guard.js without a server: locked routes, per-IP and daily limits, bounded memory. Exit 1 on a failure.
import { LOCKED_ROUTES, WindowCounter, limitsFromEnv, normalPath, publicGuard } from "../src/public-guard.js";

let failed = false;
const check = (name, ok, detail = "") => { console.log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ` - ${detail}` : ""}`); if (!ok) failed = true; };
let clock = 0;
const now = () => clock;
function run(guard, method, url, ip = "1.1.1.1", body = {}) {
  let status = 200, passed = false;
  const res = { status(s) { status = s; return this; }, set() { return this; }, json() { return this; } };
  guard({ method, originalUrl: url, ip, body }, res, () => { passed = true; });
  return passed ? 200 : status;
}

const g = publicGuard({ apiPerMinute: 5, chatPerHour: 3, chatPerDay: 4, maxClients: 100 }, now);
for (const [m, p] of LOCKED_ROUTES) check(`locked ${m} ${p}`, run(g, m, p) === 403);
for (const v of ["/API/LLM", "/api/llm/", "/Api/Llm//", "/api//llm", "/api/%6Clm", "/api/%256Clm", "/api/llm?x=1", "/api/llm/#a"]) check(`locked variant POST ${v}`, run(g, "POST", v) === 403);
for (const v of ["/API/LLM/KEY", "/api/llm/key/", "/api/llm/%4Bey"]) check(`locked variant DELETE ${v}`, run(g, "DELETE", v) === 403);
check("locked variant GET /OAUTH/CALLBACK/", run(g, "GET", "/OAUTH/CALLBACK/?code=x") === 403);
check("normalPath keeps the root", normalPath("/") === "/" && normalPath("") === "/");
check("GET /api/llm stays readable", run(g, "GET", "/api/llm", "9.9.9.9") === 200);
check("page assets are not limited", [...Array(20)].every(() => run(g, "GET", "/assets/x.js", "8.8.8.8") === 200));

const minute = [...Array(6)].map(() => run(g, "GET", "/api/state", "2.2.2.2"));
check("6th API call in a minute from one IP is refused", minute.slice(0, 5).every((s) => s === 200) && minute[5] === 429, minute.join(","));
check("another IP is not affected", run(g, "GET", "/api/state", "3.3.3.3") === 200);
clock += 60_000;
check("the minute window resets", run(g, "GET", "/api/state", "2.2.2.2") === 200);

const g2 = publicGuard({ apiPerMinute: 3, chatPerHour: 2, chatPerDay: 100, maxClients: 100 }, now);
const mixed = ["/api/state", "/API/state", "/api/state/", "/api//state"].map((u) => run(g2, "GET", u, "7.7.7.7"));
check("case and slash variants share one per-minute counter", mixed.slice(0, 3).every((s) => s === 200) && mixed[3] === 429, mixed.join(","));
const chatMixed = ["/api/chat", "/API/CHAT", "/api/chat/"].map((u) => run(g2, "POST", u, "8.8.4.4"));
check("chat variants share one chat counter", chatMixed[0] === 200 && chatMixed[1] === 200 && chatMixed[2] === 429, chatMixed.join(","));

clock += 3_600_000;
const chats = [...Array(4)].map(() => run(g, "POST", "/api/chat", "4.4.4.4"));
check("4th chat in an hour from one IP is refused", chats.slice(0, 3).every((s) => s === 200) && chats[3] === 429, chats.join(","));
check("scripted story chat does not count against the chat limit", run(g, "POST", "/api/chat", "4.4.4.4", { scripted: true }) === 200);
check("chat from a second IP still works", run(g, "POST", "/api/chat", "5.5.5.5") === 200);
check("daily chat limit for all visitors (4) is reached", run(g, "POST", "/api/chat", "6.6.6.6") === 429);

const g3 = publicGuard({ apiPerMinute: 1000, chatPerHour: 100, chatPerDay: 100, apiPerDay: 5, maxClients: 100 }, now);
const daily = [...Array(6)].map((_, i) => run(g3, "GET", "/api/state", `10.0.0.${i}`));
check("global daily API cap holds across many IPs", daily.slice(0, 5).every((s) => s === 200) && daily[5] === 429, daily.join(","));

const c = new WindowCounter(60_000, 50, now);
for (let i = 0; i < 10_000; i += 1) c.hit(`ip-${i}`, 10);
check("limiter memory stays bounded under many IPs", c.size <= 50, `size ${c.size}`);

const d = limitsFromEnv({});
check("defaults: 120/min, 20 chats/hour, 300 chats/day, 20000 requests/day", d.apiPerMinute === 120 && d.chatPerHour === 20 && d.chatPerDay === 300 && d.apiPerDay === 20000);
const bad = limitsFromEnv({ PUBLIC_CHAT_PER_DAY: "-5", PUBLIC_API_PER_MINUTE: "abc" });
check("invalid env values fall back to defaults", bad.chatPerDay === 300 && bad.apiPerMinute === 120);

process.exit(failed ? 1 : 0);
