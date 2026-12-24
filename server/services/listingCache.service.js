// A short in-memory cache for single Yad2 listings opened from a link.
// Opening a link and then saving its analysis reads the same listing twice;
// with this cache the second read costs no ReefAPI credit.
// The cache is per server process and is emptied on restart.
import { env } from "../config/env.js";
import { getListing } from "../integrations/reefApi/reef.client.js";

const MAX_ENTRIES = 500;

const cache = new Map(); // adId -> { listing, expiresAt }
const inFlight = new Map(); // adId -> Promise, so parallel requests share one call

const ttlMs = () => env.LINK_LISTING_CACHE_MINUTES * 60 * 1000;

function remember(adId, listing) {
  cache.delete(adId); // re-inserted last, so the oldest entry is first
  cache.set(adId, { listing, expiresAt: Date.now() + ttlMs() });

  if (cache.size > MAX_ENTRIES) {
    cache.delete(cache.keys().next().value);
  }
}

/**
 * The listing for `adId`, from the cache while it is fresh, otherwise from ReefAPI.
 * Only found listings are kept; errors (not found, ReefAPI down) are not.
 * Resolves to { listing, fromCache }.
 */
export async function getListingCached(adId) {
  const hit = cache.get(adId);
  if (hit && hit.expiresAt > Date.now()) {
    return { listing: hit.listing, fromCache: true };
  }

  if (!inFlight.has(adId)) {
    const request = getListing(adId)
      .then((listing) => {
        remember(adId, listing);
        return listing;
      })
      .finally(() => inFlight.delete(adId));
    inFlight.set(adId, request);
  }

  return { listing: await inFlight.get(adId), fromCache: false };
}

/** Empties the cache (used by tests). */
export function clearListingCache() {
  cache.clear();
  inFlight.clear();
}
