// Author:    rhaveen-sa
// Version:   0.1.1
// Filename:  idealo-cache.js
// Pathname:  src/idealo-cache.js
// Purpose:   Short cache of idealo read calls for the chat (search, details, offer pages). A live idealo call takes about
//            1 to 2 s, so a repeated question (a suggestion chip such as "GTA 6") answers faster and uses no daily quota.
//            Chat only: the order check always asks idealo again. Kept in memory; errors are never cached.

const CACHED = new Set(["search_products", "get_product_details", "get_product_offers", "get_product_price_history"]);

export function callCache({ ttlMs = 10 * 60 * 1000, maxEntries = 300, now = () => Date.now() } = {}) {
  const entries = new Map();
  return {
    get(key) {
      const e = entries.get(key);
      if (!e) return undefined;
      if (now() - e.at > ttlMs) { entries.delete(key); return undefined; }
      return e.value;
    },
    set(key, value) {
      if (entries.size >= maxEntries) entries.delete(entries.keys().next().value);
      entries.set(key, { at: now(), value });
    },
    size: () => entries.size,
  };
}

// Wraps an idealo MCP connection: a read call with the same name and arguments within the TTL comes from the cache.
// Wrap after countCalls, so a cache hit takes no quota.
export function cacheCalls(connection, cache) {
  const original = connection.client.callTool.bind(connection.client);
  connection.client.callTool = async (request, ...rest) => {
    if (!CACHED.has(request?.name)) return original(request, ...rest);
    const key = `${request.name} ${JSON.stringify(request.arguments ?? {})}`;
    const hit = cache.get(key);
    if (hit !== undefined) return hit;
    const result = await original(request, ...rest);
    if (!result?.isError) cache.set(key, result);
    return result;
  };
  return connection;
}
