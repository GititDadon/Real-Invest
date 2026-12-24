import { searchListings } from "../integrations/reefApi/reef.client.js";
import { LocationNotFoundError } from "../integrations/reefApi/reef.errors.js";
import { AppError } from "../utils/AppError.js";
import { getListingCached } from "./listingCache.service.js";
import { dailyBudget, memoRequests } from "./requestBudget.js";

// Without region or location Yad2 returns no results,
// so the search falls back to region 1 (מרכז והשרון)
const DEFAULT_REGION = 1;
const DEFAULT_DEAL_TYPE = "sale";

// The same search within 30 minutes is answered from memory (no credit)
const SEARCH_CACHE_MS = 30 * 60 * 1000;
// Searches sent to ReefAPI per day in this process (REEF_DAILY_LIMIT in .env)
const DEFAULT_DAILY_SEARCHES = 40;

// Remembered in place of the listings when Yad2 knows no such location,
// so searching the same name again costs no credit either
const UNKNOWN_LOCATION = Symbol("unknown location");

let searchMemo = memoRequests(SEARCH_CACHE_MS);
let reserveSearch = dailyBudget("REEF_DAILY_LIMIT", DEFAULT_DAILY_SEARCHES);

// For tests: forget remembered searches and today's count
export function clearSearchCache() {
  searchMemo = memoRequests(SEARCH_CACHE_MS);
  reserveSearch = dailyBudget("REEF_DAILY_LIMIT", DEFAULT_DAILY_SEARCHES);
}

// Yad2 writes some names with spaces where the CBS list of localities has
// hyphens ("מודיעין-מכבים-רעות" is "מודיעין מכבים רעות" there, "תל אביב - יפו"
// is "תל אביב יפו"). The name with spaces, or null when it has no hyphen.
export function spacedLocation(location) {
  if (typeof location !== "string" || !/[-־–]/.test(location)) return null;
  const spaced = location
    .replace(/\s*[-־–]\s*/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return spaced && spaced !== location ? spaced : null;
}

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

  let properties = await searchOnce(query, page);

  // A name with a hyphen that Yad2 does not know: one more try with spaces
  // (a second credit only then; both answers are remembered)
  const spaced = spacedLocation(query.location);
  if (properties === UNKNOWN_LOCATION && spaced) {
    properties = await searchOnce({ ...query, location: spaced }, page);
  }

  if (properties === UNKNOWN_LOCATION) {
    throw new LocationNotFoundError();
  }

  const value = {
    properties,
    page,
    hasProperties: properties.length > 0,
  };

  return value;
}

/**
 * One search sent to ReefAPI, or remembered from the last 30 minutes.
 * Returns the listings, or UNKNOWN_LOCATION when Yad2 knows no such place.
 */
function searchOnce(query, page) {
  const key = JSON.stringify([Object.entries(query).sort(), page]);
  return searchMemo(key, () => {
    try {
      reserveSearch();
    } catch (error) {
      throw new AppError("Daily ReefAPI search limit reached", {
        statusCode: 429,
        code: "RATE_LIMITED",
        cause: error,
      });
    }
    return searchListings(query, page).catch((error) => {
      if (error instanceof LocationNotFoundError) return UNKNOWN_LOCATION;
      throw error;
    });
  });
}

/** One Yad2 listing (raw ReefAPI shape). */
// Kept briefly, so an analysis of the same link right after costs no credit
export async function getYad2Listing(adId) {
  const { listing } = await getListingCached(adId);
  return listing;
}
