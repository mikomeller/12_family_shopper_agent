// Author:    rhaveen-sa
// Version:   0.1.1
// Filename:  content-rating.js
// Pathname:  src/content-rating.js
// Purpose:   Content facts of a live idealo product for the parent content filter (Task 16): a content category and the
//            highest age rating. Read only from data the server fetched from idealo itself: the chosen offer's
//            relocatorUrl (categoryId) and get_product_details (productSpecification, productOverview). Never from the
//            client or the model. The Family Wallet decides what the facts mean for a member.
//            Category IDs and field shapes recorded live on 2026-12-08: doc/research/idealo_samples.md.

// idealo DE category IDs -> content category. Only IDs seen live; an unknown ID is "other" unless the product has a rating.
export const CATEGORY_MAP = Object.freeze({
  // games
  32482: "game", // PS5 Spiele
  25476: "game", // PS4 Spiele
  15296: "game", // PS3 Spiele
  8494: "game", // PC-Spiele
  32483: "game", // Xbox Series X Spiele
  25478: "game", // Xbox One Spiele
  15297: "game", // Xbox 360-Spiele
  29683: "game", // Nintendo Switch-Spiele
  32818: "game", // Nintendo Switch 2-Spiele
  15294: "game", // Retro Games
  21160: "game", // Videospiele
  // alcohol
  10454: "alcohol", // Whisky
  11012: "alcohol", // Rum
  11013: "alcohol", // Wodka
  31857: "alcohol", // Gin
  26410: "alcohol", // Liköre
  10452: "alcohol", // Champagner, Sekt & Prosecco
  9902: "alcohol", // Weine
  16615: "alcohol", // Biere
});

// USK/PEGI mark a game rating; FSK (film) and the word "Altersfreigabe" raise the age but do not make an item a game.
const GAME_RATING = /\b(USK|PEGI)\b/i;
const ANY_RATING = /\b(USK|PEGI|FSK)\b|Altersfreigabe/i;
// Legal sale notice ("unter 18 Jahren verboten"; beer and wine: "unter 16"). Not "für Erwachsene": idealo also uses that
// for adult bikes and clothes.
const SALE_NOTICE = /unter\s*(16|18)\s*Jahren?\s*verboten/i;

// Highest age in a rating text: "18 Jahre", "ab 16 Jahren", "USK 16 / PEGI 18" -> 18; "keine Jugendfreigabe" -> 18;
// "ohne Altersbeschränkung" -> 0. Null when no age can be read.
export function parseAge(text) {
  if (typeof text !== "string") return null;
  if (/keine\s*Jugendfreigabe/i.test(text)) return 18;
  const ages = [...text.matchAll(/(?:^|\D)(0|3|6|7|12|16|18)(?=\D|$)/g)].map((m) => Number(m[1]));
  if (ages.length) return Math.max(...ages);
  if (/ohne\s*Altersbeschr(ä|ae)nkung|freigegeben\s*ohne/i.test(text)) return 0;
  return null;
}

// The categoryId of an idealo relocator link (server-fetched offer), or null.
export function categoryIdFromUrl(url) {
  if (typeof url !== "string") return null;
  let u;
  try { u = new URL(url); } catch { return null; }
  if (u.protocol !== "https:" || u.hostname !== "www.idealo.de" || !u.pathname.startsWith("/relocator/")) return null;
  const id = u.searchParams.get("categoryId");
  return id && /^\d{1,9}$/.test(id) ? Number(id) : null;
}

// All "name: value" attributes of productSpecification, plus productOverview strings as { name: "", value }.
function attributes(details) {
  const out = [];
  for (const g of Array.isArray(details?.productSpecification?.groups) ? details.productSpecification.groups : []) {
    for (const a of Array.isArray(g?.attributes) ? g.attributes : []) {
      if (a && typeof a.value === "string") out.push({ name: String(a.name || ""), value: a.value });
    }
  }
  for (const s of Array.isArray(details?.productOverview) ? details.productOverview : []) {
    if (typeof s === "string") out.push({ name: "", value: s });
  }
  return out;
}

// { content_category, age_rating, category_id } for the wallet. offerUrl: the chosen offer's relocatorUrl from idealo.
// Fails closed: without readable details or a categoryId the category is null, and the wallet lets a parent decide.
export function contentFacts(details, offerUrl) {
  const categoryId = categoryIdFromUrl(offerUrl);
  if (!details || typeof details !== "object" || categoryId === null) return { content_category: null, age_rating: null, category_id: categoryId };
  let category = CATEGORY_MAP[categoryId] || "other";
  let age = null;
  let gameRated = false;
  const raise = (n) => { if (n !== null && (age === null || n > age)) age = n; };
  for (const { name, value } of attributes(details)) {
    const text = `${name} ${value}`;
    if (ANY_RATING.test(text)) {
      if (GAME_RATING.test(text)) gameRated = true;
      raise(parseAge(value));
    }
    const notice = SALE_NOTICE.exec(value);
    if (notice) raise(Number(notice[1]));
  }
  if (gameRated && category === "other") category = "game";
  return { content_category: category, age_rating: age, category_id: categoryId };
}
