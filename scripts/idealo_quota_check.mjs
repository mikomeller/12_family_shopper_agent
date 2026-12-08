// Author:    rhaveen-sa
// Version:   0.1.2
// Filename:  idealo_quota_check.mjs
// Pathname:  scripts/idealo_quota_check.mjs
// Purpose:   Offline checks of src/idealo-quota.js: the daily cap, the reset at the next UTC day and the call wrapper.
// Usage:     node scripts/idealo_quota_check.mjs   (exit 0 only when every check passes; no network)
import { countCalls, dailyQuota } from "../src/idealo-quota.js";

let passed = 0, failed = 0;
const check = (name, ok) => { if (ok) passed += 1; else { failed += 1; console.log("FAIL", name); } };

let t = Date.parse("2026-12-08T10:00:00Z");
const q = dailyQuota(3, () => t);
check("three calls allowed", q.take() && q.take() && q.take());
check("fourth call refused", q.take() === false && q.exhausted() === true);
check("status counts", q.status().used === 3 && q.status().limit === 3);
t = Date.parse("2026-12-08T23:59:59Z");
check("still refused the same UTC day", q.take() === false);
t = Date.parse("2026-12-09T00:00:01Z");
check("next UTC day starts again", q.exhausted() === false && q.take() === true && q.status().used === 1);

const q2 = dailyQuota(2, () => t);
let real = 0;
const conn = countCalls({ client: { callTool: async () => { real += 1; return { ok: true }; } } }, q2, "limit reached");
const r1 = await conn.client.callTool({ name: "search_products" });
const r2 = await conn.client.callTool({ name: "get_product_offers" });
let refused = null;
try { await conn.client.callTool({ name: "get_product_details" }); } catch (e) { refused = e.message; }
check("wrapper passes calls under the cap", r1.ok && r2.ok && real === 2);
check("wrapper refuses above the cap without calling idealo", refused === "limit reached" && real === 2);

// The count of the day is saved in a file, so a restart (a new quota on the same file) goes on counting.
const { mkdtempSync, writeFileSync: wf } = await import("node:fs");
const { tmpdir } = await import("node:os");
const dir = mkdtempSync(`${tmpdir()}/quota-`);
const file = `${dir}/idealo-calls.json`;
let t3 = Date.parse("2026-12-08T10:00:00Z");
const a = dailyQuota(3, () => t3, file);
a.take(); a.take();
const b = dailyQuota(3, () => t3, file);
check("restart keeps the count of the day", b.status().used === 2 && b.take() === true && b.take() === false);
t3 = Date.parse("2026-12-09T00:00:01Z");
const c = dailyQuota(3, () => t3, file);
check("restart on the next day starts at 0", c.status().used === 0);
wf(file, "not json");
check("unreadable file starts at 0", dailyQuota(3, () => t3, file).status().used === 0);

console.log(`idealo quota checks: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
