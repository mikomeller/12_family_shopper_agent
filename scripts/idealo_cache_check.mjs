// Author:    rhaveen-sa
// Version:   0.1.1
// Filename:  idealo_cache_check.mjs
// Pathname:  scripts/idealo_cache_check.mjs
// Purpose:   Offline checks of src/idealo-cache.js: hits within the TTL, expiry, no caching of errors or unknown tools,
//            and a cache hit takes no unit of the daily idealo quota.
// Usage:     node scripts/idealo_cache_check.mjs   (exit 0 only when every check passes; no network)
import { cacheCalls, callCache } from "../src/idealo-cache.js";
import { countCalls, dailyQuota } from "../src/idealo-quota.js";

let passed = 0, failed = 0;
const check = (name, ok) => { if (ok) passed += 1; else { failed += 1; console.log("FAIL", name); } };

let t = 0;
let real = 0;
const fake = () => ({ client: { callTool: async (req) => { real += 1; return req.arguments?.fail ? { isError: true } : { structuredContent: { n: real } }; } } });
const quota = dailyQuota(100, () => Date.parse("2026-12-08T10:00:00Z"));
const conn = cacheCalls(countCalls(fake(), quota, "limit"), callCache({ ttlMs: 1000, now: () => t }));
const call = (name, args) => conn.client.callTool({ name, arguments: args });

const a = await call("search_products", { query: "GTA 6" });
const b = await call("search_products", { query: "GTA 6" });
check("same call within the TTL is a cache hit", real === 1 && a === b);
check("a cache hit takes no quota", quota.status().used === 1);
await call("search_products", { query: "headphones" });
check("other arguments call idealo", real === 2);
t = 1500;
await call("search_products", { query: "GTA 6" });
check("expired entry calls idealo again", real === 3);
await call("get_product_offers", { fail: true }); await call("get_product_offers", { fail: true });
check("errors are not cached", real === 5);
await call("some_write_tool", {}); await call("some_write_tool", {});
check("unknown tools are not cached", real === 7);
const small = callCache({ maxEntries: 2 }); small.set("a", 1); small.set("b", 2); small.set("c", 3);
check("oldest entry leaves when full", small.get("a") === undefined && small.get("c") === 3 && small.size() === 2);

console.log(`idealo cache checks: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
