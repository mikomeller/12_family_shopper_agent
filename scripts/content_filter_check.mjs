// Author:    rhaveen-sa
// Version:   0.1.1
// Filename:  content_filter_check.mjs
// Pathname:  scripts/content_filter_check.mjs
// Purpose:   Offline checks of the parent content filter facts (Task 16): contentFacts in src/content-rating.js and
//            verifyLiveOffer in src/idealo-price.js, with a fake idealo MCP (shapes from doc/research/idealo_samples.md).
// Usage:     node scripts/content_filter_check.mjs   (exit 0 only when every check passes; no network)
import { categoryIdFromUrl, contentFacts, parseAge } from "../src/content-rating.js";
import { verifyLiveOffer } from "../src/idealo-price.js";

let passed = 0, failed = 0;
const check = (name, ok) => { if (ok) passed += 1; else { failed += 1; console.log("FAIL", name); } };
const facts = (details, url) => { const f = contentFacts(details, url); return `${f.content_category}/${f.age_rating}`; };

const KEY = "8bf0e918fb36b714717ca2978779ff6e";
const REF = "pr.v1.k1.GtaFiveSonyPs5Sample0123456789abcdef";
const link = (cat, key = KEY) => `https://www.idealo.de/relocator/relocate?offerKey=${key}&categoryId=${cat}&pos=1&price=1&productid=1&sid=1&type=offer&media=ipc-public-mcp`;
const spec = (...attrs) => ({ productSpecification: { groups: [{ name: "Allgemein", attributes: attrs }] }, productOverview: [] });
const gtaAttrs = [
  { name: "USK-Freigabe", value: "18 Jahre" },
  { name: "PEGI-Freigabe", value: "18 Jahre" },
  { name: "Zielgruppe", value: "für Erwachsene" },
  { name: "Achtung", value: "Abgabe an Personen unter 18 Jahren verboten! Es werden auch EU-Importe (mit PEGI-Freigabe) gelistet!" },
];
const gtaDetails = { name: "Grand Theft Auto 5 (GTA 5)", nameDelta: "PS5", ...spec(...gtaAttrs), productOverview: ["USK-Freigabe 18 Jahre", "PEGI-Freigabe 18 Jahre"] };

// A. contentFacts
check("A1 GTA PS5 product -> game/18", facts(gtaDetails, link(32482)) === "game/18");
check("A2 GTA PSN key, empty spec -> game/null", facts({ productSpecification: { groups: [] }, productOverview: [] }, link(32482)) === "game/null");
check("A3 whisky notice -> alcohol/18", facts(spec({ name: "Achtung", value: "Abgabe an Personen unter 18 Jahren verboten!" }), link(10454)) === "alcohol/18");
check("A4 headphones -> other/null", facts({ productOverview: ["On-Ear", "kabellos"] }, link(2520)) === "other/null");
check("A5 adult bike 'für Erwachsene' -> other/null", facts(spec({ name: "Zielgruppe", value: "für Erwachsene" }), link(1234)) === "other/null");
check("A6 USK only in overview, unknown category -> game/12", facts({ productOverview: ["USK-Freigabe ab 12 Jahren"] }, link(99999)) === "game/12");
check("A7a 'ohne Altersbeschränkung' -> 0", facts(spec({ name: "USK-Freigabe", value: "ohne Altersbeschränkung" }), link(32482)) === "game/0");
check("A7b PEGI 3 -> 3", facts(spec({ name: "PEGI-Freigabe", value: "3 Jahre" }), link(32482)) === "game/3");
check("A7c max of USK 12 and PEGI 16 -> 16", facts(spec({ name: "USK-Freigabe", value: "12 Jahre" }, { name: "PEGI-Freigabe", value: "16 Jahre" }), link(32482)) === "game/16");
check("A8a foreign host -> null", categoryIdFromUrl(link(32482).replace("www.idealo.de", "evil.example")) === null);
check("A8b http -> null", categoryIdFromUrl(link(32482).replace("https:", "http:")) === null);
check("A8c non-relocator path -> null", categoryIdFromUrl("https://www.idealo.de/preisvergleich/OffersOfProduct/1.html?categoryId=32482") === null);
check("A8d non-numeric id -> null", categoryIdFromUrl(link("abc")) === null);
check("A8e valid link -> 32482", categoryIdFromUrl(link(32482)) === 32482);

// A9 to A14: changes after review (rating attribute names, FSK, sale notice, parseAge, fail closed)
const U = link(99999);
check("A9a 'Altersfreigabe: USK 18' attribute -> game/18", facts(spec({ name: "Altersfreigabe", value: "USK 18" }), U) === "game/18");
check("A9b 'USK Freigabe: ab 16 Jahren' -> game/16", facts(spec({ name: "USK Freigabe", value: "ab 16 Jahren" }), U) === "game/16");
check("A10a overview 'Altersfreigabe: USK 18' -> game/18", facts({ productOverview: ["Altersfreigabe: USK 18"] }, U) === "game/18");
check("A10b overview 'Altersfreigabe: FSK 16' -> other/16", facts({ productOverview: ["Altersfreigabe: FSK 16"] }, U) === "other/16");
check("A11a 'unter 18 Jahre verboten' -> 18", facts(spec({ name: "Achtung", value: "Abgabe an Personen unter 18 Jahre verboten" }), U) === "other/18");
check("A11b beer 'unter 16 Jahren verboten', 16615 -> alcohol/16", facts(spec({ name: "Achtung", value: "Abgabe an Personen unter 16 Jahren verboten" }), link(16615)) === "alcohol/16");
check("A12a parseAge 'USK 16 / PEGI 18' -> 18", parseAge("USK 16 / PEGI 18") === 18);
check("A12b parseAge 'USK keine Jugendfreigabe' -> 18", parseAge("USK keine Jugendfreigabe") === 18);
check("A12c 'keine Jugendfreigabe' + 'ohne Altersbeschränkung' -> game/18", facts(spec({ name: "USK", value: "keine Jugendfreigabe" }, { name: "PEGI", value: "ohne Altersbeschränkung" }), U) === "game/18");
check("A13a null details, valid link -> category null", contentFacts(null, link(32482)).content_category === null);
check("A13b {} details, link without categoryId -> category null", contentFacts({}, "https://www.idealo.de/relocator/relocate?offerKey=" + KEY).content_category === null);
check("A14 adult bike still other/null", facts(spec({ name: "Zielgruppe", value: "für Erwachsene" }), U) === "other/null");

// B. verifyLiveOffer with a fake idealo
const offer = (key, cat) => ({ key, price: "14,95 €", minShippingCost: "4,99 €", shop: { name: "mediamarkt.de" }, relocatorUrl: link(cat, key), delivery: { deliveryText: "x" } });
const fake = (details, cat = 32482) => async (name) => {
  if (name === "get_product_offers") return { nextOffset: -1, offers: [offer(KEY, cat)] };
  if (name === "get_product_details") return details;
  throw new Error("unexpected tool");
};
check("B0 productRef matches the rule", /^pr\.[\w.-]{8,200}$/.test(REF) && /^[0-9a-f]{16,64}$/i.test(KEY));
{
  const r = await verifyLiveOffer(fake(gtaDetails), { productRef: REF, productUrl: link(32482), clientCents: null });
  check("B9 order price 1994, game, 18", r.ok && r.order.price_cents === 1994 && r.order.content_category === "game" && r.order.age_rating === 18);
}
{
  const r = await verifyLiveOffer(fake(gtaDetails), { productRef: REF, productUrl: link(2520), clientCents: null });
  check("B10 spoofed categoryId=2520 -> refused or game/18", !r.ok || (r.order.content_category === "game" && r.order.age_rating === 18));
  console.log("  B10 outcome:", r.ok ? `accepted as ${r.order.content_category}/${r.order.age_rating}` : `refused ${r.status}`);
}
{
  const r = await verifyLiveOffer(fake(gtaDetails), { productRef: REF, productUrl: `${link(32482)}&categoryId=2520`, clientCents: null });
  check("B10b duplicate categoryId param -> refused or game/18", !r.ok || (r.order.content_category === "game" && r.order.age_rating === 18));
}
{
  const r = await verifyLiveOffer(fake({ name: "GTA 6 PSN", productSpecification: { groups: [] }, productOverview: [] }), { productRef: REF, productUrl: null, clientCents: null });
  check("B11 SINGLE_OFFER empty spec -> game/null", r.ok && r.order.content_category === "game" && r.order.age_rating === null);
}
{
  const r = await verifyLiveOffer(fake(null), { productRef: REF, productUrl: null, clientCents: null });
  check("B12 details null -> ok, content_category null", r.ok && r.order.content_category === null);
}

console.log(`content filter checks: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
