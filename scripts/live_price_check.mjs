// Author:    rhaveen-sa
// Version:   0.1.1
// Filename:  live_price_check.mjs
// Pathname:  scripts/live_price_check.mjs
// Purpose:   Offline checks of src/idealo-price.js with a fake idealo MCP (shapes from doc/research/idealo_samples.md):
//            euro parsing, offer key, paging with empty pages, price match, changed price, gone offer, bad links.
// Usage:     node scripts/live_price_check.mjs   (exit 0 only when every check passes; no network)
import { fetchLiveOffers, liveOffersForModel, normalizeOffer, offerKeyFromUrl, parseEuroText, verifyLiveOffer } from "../src/idealo-price.js";

let passed = 0, failed = 0;
const check = (name, ok) => { if (ok) passed += 1; else { failed += 1; console.log("FAIL", name); } };

const KEY_A = "8bf0e918fb36b714717ca2978779ff6e", KEY_B = "f604cdacde2071d97ab0a65e1288f41a", KEY_C = "0ac5382f0f9ed04c83771f6c544c9c76";
const link = (key) => `https://www.idealo.de/relocator/relocate?offerKey=${key}&categoryId=2520&pos=2&price=1&productid=1&sid=1&type=offer&media=ipc-public-mcp`;
const offer = (key, price, ship, shop) => ({ key, price, minShippingCost: ship, shop: { name: shop }, relocatorUrl: link(key), delivery: { deliveryText: "Mi. 09.12.2026" } });
const REF = "pr.v1.k1.ENKfDSa5myU7TDC9luISWjaCXZCPV0lIThQXNMv3XCF91o5o6A";

// Fake idealo: page 0 empty (seen live), page 5 two offers, page 10 one offer, then nextOffset -1.
function fakeIdealo(pages, details = { name: "Sony WH-CH520", nameDelta: "Black" }) {
  const calls = [];
  const callTool = async (name, args) => {
    calls.push({ name, args });
    if (name === "get_product_details") return details;
    if (name !== "get_product_offers") throw new Error("unexpected tool");
    const page = pages[args.offset ?? 0];
    if (page instanceof Error) throw page;
    return page;
  };
  return { callTool, calls };
}
const standardPages = () => ({
  0: { nextOffset: 5, offers: [] },
  5: { nextOffset: 10, offers: [offer(KEY_A, "31,93 €", "5,99 €", "haushaltsparadies"), offer(KEY_B, "32,61 €", "0,00 €", "galaxus.de")] },
  10: { nextOffset: -1, offers: [offer(KEY_C, "1.299,00 €", "4,99 €", "bigshop")] },
});

// Euro text
check("parse 31,93 €", parseEuroText("31,93 €") === 3193);
check("parse 1.299,00 €", parseEuroText("1.299,00 €") === 129900);
check("parse NBSP", parseEuroText("19,99 €") === 1999);
check("zero refused by default", parseEuroText("0,00 €") === null);
check("zero allowed for shipping", parseEuroText("0,00 €", { allowZero: true }) === 0);
for (const bad of ["31.93 €", "31,9 €", "€ 31,93", "-1,00 €", "31,93", "abc", "", null, 3193, "1.29,00 €"]) check(`reject ${JSON.stringify(bad)}`, parseEuroText(bad) === null);

// Offer key
check("key from relocator", offerKeyFromUrl(link(KEY_A)) === KEY_A);
check("key with #ref fragment", offerKeyFromUrl(`${link(KEY_A)}#ref=${REF}`) === KEY_A);
check("http refused", offerKeyFromUrl(link(KEY_A).replace("https:", "http:")) === null);
check("other host refused", offerKeyFromUrl(link(KEY_A).replace("www.idealo.de", "evil.example")) === null);
check("look-alike host refused", offerKeyFromUrl(link(KEY_A).replace("www.idealo.de", "www.idealo.de.evil.example")) === null);
check("product page refused", offerKeyFromUrl("https://www.idealo.de/preisvergleich/OffersOfProduct/1.html") === null);

// Normalising
const n = normalizeOffer(offer(KEY_A, "31,93 €", "5,99 €", "shop"));
check("normalize total", n && n.total_cents === 3792 && n.price_cents === 3193 && n.shipping_cents === 599 && n.deep_link === link(KEY_A));
check("key mismatch refused", normalizeOffer({ ...offer(KEY_A, "1,00 €", "0,00 €", "s"), key: KEY_B }) === null);
check("unknown shipping refused", normalizeOffer(offer(KEY_A, "1,00 €", null, "s")) === null);

// Paging
{
  const f = fakeIdealo(standardPages());
  const r = await fetchLiveOffers(f.callTool, REF);
  check("paging reads past empty page", r.offers.length === 3 && r.complete === true);
  check("sorted by total", r.offers[0].offer_key === KEY_B && r.offers[2].offer_key === KEY_C);
  check("three offer calls", f.calls.filter((c) => c.name === "get_product_offers").length === 3);
}
{
  const pages = {}; for (let i = 0; i < 20; i += 1) pages[i * 5] = { nextOffset: (i + 1) * 5, offers: [] };
  const f = fakeIdealo(pages);
  const r = await fetchLiveOffers(f.callTool, REF);
  check("page limit 4", f.calls.length === 4 && r.complete === false);
}
{
  const f = fakeIdealo({ 0: { nextOffset: 0, offers: [offer(KEY_A, "31,93 €", "5,99 €", "s")] } });
  check("nextOffset 0 ends", (await fetchLiveOffers(f.callTool, REF)).complete === true && f.calls.length === 1);
}
{
  const f = fakeIdealo({ 0: { offers: "nope" } });
  let threw = false; try { await fetchLiveOffers(f.callTool, REF); } catch { threw = true; }
  check("bad offer list throws", threw);
}
{
  const m = await liveOffersForModel(fakeIdealo(standardPages()).callTool, REF);
  check("model shape", m.product_ref === REF && m.offers[0].deep_link && Number.isInteger(m.offers[0].total_cents));
}

// Order check
{
  const r = await verifyLiveOffer(fakeIdealo(standardPages()).callTool, { productRef: REF, productUrl: `${link(KEY_A)}#ref=${REF}`, clientCents: 3792 });
  check("chosen offer, price matches", r.ok && r.order.price_cents === 3792 && r.order.shop === "haushaltsparadies" && r.order.product_name === "Sony WH-CH520 Black" && r.order.deep_link === link(KEY_A));
}
{
  const r = await verifyLiveOffer(fakeIdealo(standardPages()).callTool, { productRef: REF, productUrl: link(KEY_A), clientCents: 3193 });
  check("price without shipping refused", !r.ok && r.status === 409 && r.currentPriceCents === 3792 && /price changed/.test(r.message));
}
{
  const r = await verifyLiveOffer(fakeIdealo(standardPages()).callTool, { productRef: REF, productUrl: link(KEY_A), clientCents: 1 });
  check("cheaper client price refused", !r.ok && r.status === 409);
}
{
  const r = await verifyLiveOffer(fakeIdealo(standardPages()).callTool, { productRef: REF, productUrl: null, clientCents: null });
  check("no link -> cheapest total", r.ok && r.order.price_cents === 3261 && r.order.shop === "galaxus.de");
}
{
  const r = await verifyLiveOffer(fakeIdealo(standardPages()).callTool, { productRef: REF, productUrl: link("aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"), clientCents: null });
  check("gone offer refused", !r.ok && r.status === 409 && /no longer listed/.test(r.message));
}
{
  const r = await verifyLiveOffer(fakeIdealo(standardPages()).callTool, { productRef: REF, productUrl: "https://evil.example/x?offerKey=" + KEY_A, clientCents: null });
  check("foreign link refused", !r.ok && r.status === 400);
}
{
  const r = await verifyLiveOffer(fakeIdealo(standardPages()).callTool, { productRef: "hobbit-pb", productUrl: null, clientCents: null });
  check("non-live ref refused", !r.ok && r.status === 400);
}
{
  const r = await verifyLiveOffer(fakeIdealo({ 0: { nextOffset: -1, offers: [] } }).callTool, { productRef: REF, productUrl: null, clientCents: null });
  check("no offers refused", !r.ok && r.status === 409);
}
{
  const r = await verifyLiveOffer(fakeIdealo({ 0: new Error("down") }).callTool, { productRef: REF, productUrl: null, clientCents: null });
  check("idealo down -> 502", !r.ok && r.status === 502);
}
{
  const r = await verifyLiveOffer(fakeIdealo(standardPages(), {}).callTool, { productRef: REF, productUrl: link(KEY_B), clientCents: 3261 });
  check("missing title falls back", r.ok && r.order.product_name === "idealo product");
}

console.log(`live price checks: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
