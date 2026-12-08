// Author:    rhaveen-sa
// Version:   0.1.3
// Filename:  idealo-price.js
// Pathname:  src/idealo-price.js
// Purpose:   Live idealo offers in the app's own offer shape, and the server-side price check for live orders.
//            The server, never the client or the model, names the price: it asks idealo for the offers itself,
//            finds the chosen offer by its offerKey and takes item price + cheapest shipping in whole cents.
//            Response shapes: doc/research/idealo_samples.md. Fails closed on anything it cannot read.

import { contentFacts } from "./content-rating.js";

export const MODEL_OFFER_PAGES = 2; // what the chat shows: 10 offers; fewer sequential idealo calls per product
export const MAX_OFFER_PAGES = 4; // 5 offers per page; idealo trial allows 500 calls per day

// "1.299,00 €" -> 129900. German euro text only; no floats. Returns null for anything else.
export function parseEuroText(text, { allowZero = false } = {}) {
  if (typeof text !== "string") return null;
  const m = /^(\d{1,3}(?:\.\d{3})+|\d{1,7}),(\d{2})\s*€$/.exec(text.replace(/ /g, " ").trim());
  if (!m) return null;
  const cents = Number(m[1].replace(/\./g, "")) * 100 + Number(m[2]);
  if (!Number.isSafeInteger(cents) || cents < 0 || (cents === 0 && !allowZero)) return null;
  return cents;
}

// The offerKey of an idealo relocator link, or null. Only https://www.idealo.de/relocator/... counts.
export function offerKeyFromUrl(url) {
  if (typeof url !== "string") return null;
  let u;
  try { u = new URL(url.split("#")[0]); } catch { return null; }
  if (u.protocol !== "https:" || u.hostname !== "www.idealo.de" || !u.pathname.startsWith("/relocator/")) return null;
  const key = u.searchParams.get("offerKey");
  return key && /^[0-9a-f]{16,64}$/i.test(key) ? key : null;
}

// One raw idealo offer -> { shop, offer_key, price_cents, shipping_cents, total_cents, deep_link, delivery }, or null.
export function normalizeOffer(raw) {
  if (!raw || typeof raw !== "object") return null;
  const price = parseEuroText(raw.price);
  const shipping = parseEuroText(raw.minShippingCost, { allowZero: true });
  const key = offerKeyFromUrl(raw.relocatorUrl);
  if (price === null || shipping === null || !key || key !== raw.key) return null;
  return {
    shop: String(raw.shop?.name || "idealo shop").slice(0, 120),
    offer_key: key,
    price_cents: price,
    shipping_cents: shipping,
    total_cents: price + shipping,
    deep_link: raw.relocatorUrl,
    delivery: raw.delivery?.deliveryText ? String(raw.delivery.deliveryText).slice(0, 80) : null,
  };
}

// All readable offers of a product, cheapest total first. callTool(name, args) returns the tool's structured result.
export async function fetchLiveOffers(callTool, productRef, { maxPages = MAX_OFFER_PAGES } = {}) {
  const offers = [];
  let offset = 0;
  let complete = false;
  let unreadable = 0;
  for (let page = 0; page < maxPages; page += 1) {
    const result = await callTool("get_product_offers", page === 0 ? { productRef } : { productRef, offset });
    if (!result || !Array.isArray(result.offers)) throw new Error("idealo returned no offer list");
    for (const raw of result.offers) {
      const o = normalizeOffer(raw);
      if (o) offers.push(o); else unreadable += 1;
    }
    const next = Number(result.nextOffset);
    if (!Number.isInteger(next) || next <= offset) { complete = true; break; }
    offset = next;
  }
  offers.sort((a, b) => a.total_cents - b.total_cents);
  return { offers, complete, unreadable };
}

// The app's offer shape for the model: same fields as the mock catalogue (deep_link, total_cents, ...).
export async function liveOffersForModel(callTool, productRef) {
  const { offers, complete, unreadable } = await fetchLiveOffers(callTool, productRef, { maxPages: MODEL_OFFER_PAGES });
  const out = { product_ref: productRef, offers, source: "live idealo, prices in cents incl. cheapest shipping" };
  if (!complete) out.more_offers_not_shown = true;
  if (unreadable) out.unreadable_offers_left_out = unreadable;
  return out;
}

// Server-side check for a live order. Returns { ok: true, order } or { ok: false, status, message }.
// productUrl: the offer link the user picked (relocator URL); without one the cheapest offer is used.
// clientCents: the price the client saw; a difference is refused so the user never pays a price they did not see.
export async function verifyLiveOffer(callTool, { productRef, productUrl, clientCents }) {
  if (typeof productRef !== "string" || !/^pr\.[\w.-]{8,200}$/.test(productRef)) return { ok: false, status: 400, message: "A purchase needs a productRef from the idealo search." };
  const wantedKey = productUrl ? offerKeyFromUrl(productUrl) : null;
  if (productUrl && !wantedKey) return { ok: false, status: 400, message: "Not recorded: the link is not an idealo offer link." };
  let offers;
  let details;
  try {
    ({ offers } = await fetchLiveOffers(callTool, productRef));
    details = await callTool("get_product_details", { productRef });
  } catch { return { ok: false, status: 502, message: "idealo is not available right now. Nothing was recorded." }; }
  const chosen = wantedKey ? offers.find((o) => o.offer_key === wantedKey) : offers[0];
  if (!chosen) return { ok: false, status: 409, message: wantedKey ? "Not recorded: this shop offer is no longer listed on idealo. Search again for current offers." : "Not recorded: idealo lists no shop offer with a readable price for this product." };
  if (clientCents !== null && clientCents !== undefined && clientCents !== chosen.total_cents) {
    return { ok: false, status: 409, message: `Not recorded: the price changed. idealo now lists € ${(chosen.total_cents / 100).toFixed(2).replace(".", ",")} including shipping at ${chosen.shop}.`, currentPriceCents: chosen.total_cents };
  }
  const title = [details?.name, details?.nameDelta].filter((s) => typeof s === "string" && s.trim()).join(" ").slice(0, 180) || "idealo product";
  const { content_category, age_rating } = contentFacts(details, chosen.deep_link);
  return { ok: true, order: { product_name: title, shop: chosen.shop, deep_link: chosen.deep_link, price_cents: chosen.total_cents, content_category, age_rating } };
}

// Adapter for an MCP client: structured result of a tool call, or the JSON text content. Throws on a tool error.
export function mcpCallTool(client) {
  return async (name, args) => {
    const r = await client.callTool({ name, arguments: args });
    if (r.isError) throw new Error(`idealo ${name} failed`);
    if (r.structuredContent) return r.structuredContent;
    const text = Array.isArray(r.content) ? r.content.find((c) => c.type === "text")?.text : null;
    return text ? JSON.parse(text) : null;
  };
}
