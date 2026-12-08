// Author:    rhaveen-sa
// Version:   0.1.1
// Filename:  idealo-quota.js
// Pathname:  src/idealo-quota.js
// Purpose:   Daily cap on idealo calls in the public demo. All visitors share the owner's idealo sign-in, and the idealo
//            trial allows 500 calls per day. Above the cap the server uses the sample catalogue until the next UTC day.
//            Kept in memory: a server restart starts the count again.

export function dailyQuota(limit, now = () => Date.now()) {
  let day = null;
  let used = 0;
  const roll = () => { const d = new Date(now()).toISOString().slice(0, 10); if (d !== day) { day = d; used = 0; } };
  return {
    take() { roll(); if (used >= limit) return false; used += 1; return true; },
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
