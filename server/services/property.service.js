import { searchListings } from "../integrations/reefApi/reef.client.js";
import { getListingCached } from "./listingCache.service.js";

// Without region or location Yad2 returns no results,
// so the search falls back to region 1 (מרכז והשרון)
const DEFAULT_REGION = 1;
const DEFAULT_DEAL_TYPE = "sale";

/**
 * Live search in Yad2 (nothing is stored).
 * Returns { properties, page, hasProperties }.
 */
export async function searchProperties(filters = {}, page = 1) {
  const query = Object.fromEntries(
    Object.entries(filters).filter(([, value]) => value !== undefined)
  );

  if (!query.region && !query.location) {
    query.region = DEFAULT_REGION;
  }
  query.deal_type = query.deal_type || DEFAULT_DEAL_TYPE;

  const properties = await searchListings(query, page);

  return {
    properties,
    page,
    hasProperties: properties.length > 0,
  };
}

/** One Yad2 listing (raw ReefAPI shape). */
// Kept briefly, so an analysis of the same link right after costs no credit
export async function getYad2Listing(adId) {
  const { listing } = await getListingCached(adId);
  return listing;
}
