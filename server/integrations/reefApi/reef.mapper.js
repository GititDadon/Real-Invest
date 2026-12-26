// Yad2 data helpers: listing ids, links, and the snapshot shape we store.
// Pure functions - no HTTP and no database.
import { MAX_SNAPSHOT_IMAGES } from "../../config/constants.js";

// Yad2 listing tokens look like "nqepigtx": short, lowercase letters and digits
export const AD_ID_PATTERN = /^[a-z0-9]{5,16}$/i;

/**
 * Extracts the listing token from a Yad2 link (or a bare token).
 * e.g. https://www.yad2.co.il/realestate/item/nqepigtx  ->  "nqepigtx"
 * Returns null when the input is not a Yad2 real-estate link.
 */
export function parseYad2AdId(input) {
  const text = String(input || "").trim();
  if (!text) return null;
  if (AD_ID_PATTERN.test(text)) return text.toLowerCase();

  let url;
  try {
    url = new URL(text.startsWith("http") ? text : `https://${text}`);
  } catch {
    return null;
  }

  if (!/(^|\.)yad2\.co\.il$/i.test(url.hostname)) return null;

  const fromQuery =
    url.searchParams.get("item-id") || url.searchParams.get("itemId");
  if (fromQuery && AD_ID_PATTERN.test(fromQuery)) return fromQuery.toLowerCase();

  const segments = url.pathname.split("/").filter(Boolean);
  const itemIndex = segments.indexOf("item");
  if (itemIndex === -1) return null;

  // The token is the last segment after "item" (some links add an area slug)
  const token = segments
    .slice(itemIndex + 1)
    .reverse()
    .find((segment) => AD_ID_PATTERN.test(segment));
  return token ? token.toLowerCase() : null;
}

export function buildYad2Url(adId) {
  return `https://www.yad2.co.il/realestate/item/${adId}`;
}

function toPositiveNumber(value) {
  const number = Number(value);
  return Number.isFinite(number) && number > 0 ? number : null;
}

function toNumberOrNull(value) {
  if (value === null || value === undefined || value === "") return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

function imageUrls(images) {
  return (Array.isArray(images) ? images : [])
    .map((image) => (typeof image === "string" ? image : image?.url || image?.src))
    .filter(Boolean);
}

/**
 * Maps a raw ReefAPI listing to the snapshot stored with saved properties
 * and analyses. The caller adds the capture time.
 */
export function toSnapshot(listing, requestedAdId = "") {
  const location = listing?.location || {};
  // The id we asked for is the fallback if the listing does not repeat it
  const adId = String(
    listing?.ad_id || listing?.token || requestedAdId
  ).toLowerCase();
  const city =
    location.city?.name || (typeof location.city === "string" ? location.city : null);
  const builtSize = toPositiveNumber(listing?.built_size_m2);
  // The total area (size_m2) may include a yard or balconies
  const totalSize = toPositiveNumber(listing?.size_m2 ?? listing?.size);
  const images = imageUrls(listing?.images).slice(0, MAX_SNAPSHOT_IMAGES);

  return {
    adId,
    url: listing?.url || buildYad2Url(adId),
    title: String(
      listing?.title || [listing?.property_type, city].filter(Boolean).join(", ")
    ).trim(),
    city,
    neighborhood: location.neighborhood?.name || null,
    address:
      [location.street, location.house_number].filter(Boolean).join(" ") || null,
    propertyType: listing?.property_type || null,
    dealType: listing?.deal_type || null,
    price: toPositiveNumber(listing?.price),
    rooms: toPositiveNumber(listing?.rooms),
    // Built area is the market standard for price per m²; total area
    // (size_m2) may include yards/balconies, so it is only a fallback.
    sizeSqm: builtSize || totalSize,
    isBuiltSize: Boolean(builtSize),
    // Both areas as Yad2 gives them, so a page can show each one
    builtSizeSqm: builtSize,
    totalSizeSqm: totalSize,
    floor: toNumberOrNull(location.floor),
    estimatedMonthlyRent:
      toNumberOrNull(
        listing?.estimatedMonthlyRent ??
        listing?.estimated_monthly_rent ??
        listing?.monthlyRent ??
        listing?.monthly_rent
      ),
    monthlyOperatingExpenses:
      toNumberOrNull(
        listing?.monthlyOperatingExpenses ??
        listing?.monthly_operating_expenses ??
        listing?.monthlyExpenses ??
        listing?.monthly_expenses
      ),
    imageUrl: images[0] || null,
    images,
  };
}
