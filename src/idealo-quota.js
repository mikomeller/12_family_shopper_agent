// Author:    rhaveen-sa
// Version:   0.1.2
// Filename:  idealo-quota.js
// Pathname:  src/idealo-quota.js
// Purpose:   Daily cap on idealo calls in the public demo. All visitors share the owner's idealo sign-in, and the idealo
//            trial allows 500 calls per day. Above the cap the server uses the sample catalogue until the next UTC day.
//            With a file, the count of the day is saved there, so a server restart does not start it again.

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

export function dailyQuota(limit, now = () => Date.now(), file = null) {
  let day = null;
  let used = 0;
  if (file) {
    try { const saved = JSON.parse(readFileSync(file, "utf8")); if (typeof saved.day === "string" && Number.isInteger(saved.used)) ({ day, used } = saved); }
    catch { /* no file yet, or unreadable: start at 0 */ }
  }
  const save = () => {
    if (!file) return;
    try { mkdirSync(path.dirname(file), { recursive: true }); writeFileSync(file, JSON.stringify({ day, used })); }
    catch (error) { console.log(`idealo call count not saved: ${error.message}`); }
  };
  const roll = () => { const d = new Date(now()).toISOString().slice(0, 10); if (d !== day) { day = d; used = 0; } };
  return {
    take() { roll(); if (used >= limit) return false; used += 1; save(); return true; },
    exhausted() { roll(); return used >= limit; },
    status() { roll(); return { limit, used, day }; },
  };
}

// Wraps an idealo MCP connection so every tool call takes one unit of the quota; a call above the cap throws.
export function countCalls(connection, quota, message) {
  const original = connection.client.callTool.bind(connection.client);
  connection.client.callTool = (...args) => (quota.take() ? original(...args) : Promise.reject(new Error(message)));
  return connection;
}
