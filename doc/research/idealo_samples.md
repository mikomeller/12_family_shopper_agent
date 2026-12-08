<!--
Author:    rhaveen-sa
Version:   0.1.2
Filename:  idealo_samples.md
Pathname:  doc/research/idealo_samples.md
Purpose:   Real response shapes of the live idealo MCP (https://mcp.idealo.com/mcp), recorded 2026-12-08, for the
           server-side price check of live orders (Task 15). Trimmed: one item per list, long fields cut.
-->
# idealo MCP: real response shapes (2026-12-08, marketplace DE)

Recorded through the signed-in idealo MCP. Prices and keys change all the time; these are shapes, not test data.

## search_products `{ query }`
```json
{"query": "Bluetooth Kopfhörer",
 "availableCategories": [{"categoryId": "2520", "categoryName": "Kopfhörer", "amount": 13139}],
 "availableManufacturers": [{"manufacturerId": "1013", "manufacturerName": "Sony", "amount": 59}],
 "availableFilters": [{"attributeId": "15583", "name": "Produkttyp", "filters": [{"filterId": "527927", "content": "Bluetooth-Kopfhörer", "amount": 6894}]}],
 "suggestedFilters": [], "sizeAttributes": [],
 "results": [{"productRef": "pr.v1.k1.ENKf…", "itemType": "PRODUCT", "siteId": 1, "name": "Sony WH-CH520", "nameDelta": "Black",
   "price": "29,00 €", "imageUrl": "https://cdn.idealo.com/…jpg", "url": "https://www.idealo.de/preisvergleich/OffersOfProduct/202334767_….html",
   "userReviewsSummary": {"averageRating": 4.51, "totalReviewCount": 972}, "testReportsSummary": {"grade": "1,9"},
   "totalOfferCount": 31, "badges": {"bargain": {"discountRate": 22, "tags": ["REGULAR", "SHORTTERM"]}}}]}
```
- `price` is the lowest item price as German euro text, without shipping.

## get_product_offers `{ productRef, offset? }`
```json
{"nextOffset": 5,
 "offers": [{"key": "8bf0e918fb36b714717ca2978779ff6e", "price": "31,93 €", "basePrice": null,
   "shop": {"shopId": "298768", "name": "haushaltsparadies.at (DE)", "rating": {"count": 22, "avg": 4.71}, "isMarketplace": false},
   "payments": [{"costCode": "PP", "name": "PayPal"}],
   "delivery": {"deliveryText": "Sa. 12.12.–Mo. 14.12.2026", "deliveryStatus": "MEDIUM", "earlyDeliveryDate": "2026-12-12", "lateDeliveryDate": "2026-12-14"},
   "freeReturnDays": null,
   "relocatorUrl": "https://www.idealo.de/relocator/relocate?offerKey=8bf0e918fb36b714717ca2978779ff6e&categoryId=2520&pos=2&price=31.93&productid=202334767&sid=298768&type=offer&media=ipc-public-mcp",
   "minShippingCost": "5,99 €", "hasAlwaysFreeShipping": false, "cheapestTotalPriceOffer": false,
   "freshness": "2026-12-08T09:42:06.777Z"}]}
```
Observed quirks:
- 5 offers per page at most; page 1 of the Sony headphones held 4 (positions 2 to 5).
- A page can be empty while `nextOffset` points to more pages (Adidas dress, Caterpillar socks).
- `nextOffset: -1` (and per the tool text `0`) means no more pages. The Caterpillar socks had no offers on any page, although search showed `totalOfferCount: 7`.
- `minShippingCost` is the cheapest shipping option ("0,00 €" with free shipping).
- `relocatorUrl` carries the same `offerKey` as `key`; it is the link to the shop through idealo.

## get_product_details `{ productRef }`
```json
{"productRef": "pr.v1.k1.ENKf…", "itemType": "PRODUCT", "siteId": 1, "url": "https://www.idealo.de/preisvergleich/OffersOfProduct/….html",
 "name": "Sony WH-CH520", "nameDelta": "Black", "imageUrls": ["https://cdn.idealo.com/…jpg"],
 "nextOffset": 3, "offers": ["up to 3 preview offers, same shape as get_product_offers"],
 "prosCons": {"pros": ["…"], "cons": ["…"]},
 "testReports": {"summary": {"grade": "1,9", "rating": "gut", "ratingCount": 12}, "list": ["…"]},
 "productSpecification": {"groups": ["…"]}, "productOverview": ["On-Ear", "kabellos"],
 "priceTrend": {"history": [{"dateTime": 1794178799999, "price": 2899}]}}
```
- `priceTrend.history[].price` is in cents (integer).

## Category and age rating for the parent content filter (Task 16)
The server reads both from idealo data it fetched itself (`src/content-rating.js`). The client and the model never supply them.
- **Category.** `categoryId` in the chosen offer's `relocatorUrl` (`https://www.idealo.de/relocator/...?categoryId=N`).
- **Age.** `get_product_details` fields `productSpecification` and `productOverview`: USK, PEGI, FSK, "Altersfreigabe",
  "keine Jugendfreigabe" (read as 18) and the legal notice "unter 16/18 Jahren verboten".
- "für Erwachsene" is NOT read as 18. idealo also uses it for adult bikes and clothes.
- Fail closed: no product details or no `categoryId` gives category `null`. The wallet then answers `CONTENT_UNKNOWN` for teen and child.
- An unknown `categoryId` maps to `other`, unless the product carries a USK or PEGI rating. Then it maps to `game`.

Category IDs seen live on 2026-12-08:

| Type | categoryId | Name |
|---|---|---|
| game | 32482 | PS5 |
| game | 25476 | PS4 |
| game | 15296 | PS3 |
| game | 8494 | PC |
| game | 32483 | Xbox Series X |
| game | 25478 | Xbox One |
| game | 15297 | Xbox 360 |
| game | 29683 | Switch |
| game | 32818 | Switch 2 |
| game | 15294 | Retro |
| game | 21160 | Videospiele |
| alcohol | 10454 | Whisky |
| alcohol | 11012 | Rum |
| alcohol | 11013 | Wodka |
| alcohol | 31857 | Gin |
| alcohol | 26410 | Liköre |
| alcohol | 10452 | Champagner, Sekt, Prosecco |
| alcohol | 9902 | Weine |
| alcohol | 16615 | Biere |

Tobacco: no category ID found. None is invented.
