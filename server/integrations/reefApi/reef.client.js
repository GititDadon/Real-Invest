// HTTP client for ReefAPI (Yad2 data). Only talks to the API and
// translates its failures into errors - no business rules here.
import { env } from "../../config/env.js";
import { AppError } from "../../utils/AppError.js";
import {
  ListingNotFoundError,
  LocationNotFoundError,
  ReefApiError,
} from "./reef.errors.js";
import { AD_ID_PATTERN } from "./reef.mapper.js";

const REEF_BASE_URL = "https://api.reefapi.com/yad2/v1";
const SEARCH_URL = `${REEF_BASE_URL}/real_estate/search`;
const LISTING_URL = `${REEF_BASE_URL}/listing`;
const REQUEST_TIMEOUT_MS = 10_000;

/** Sends one POST to ReefAPI and returns the response with its parsed JSON. */
async function post(url, payload, failureMessage) {
  if (!env.REEF_API_KEY) {
    throw new ReefApiError(failureMessage, {
      cause: new Error("REEF_API_KEY is missing"),
    });
  }

  let response;
  try {
    response = await fetch(url, {
      method: "POST",
      headers: {
        "x-api-key": env.REEF_API_KEY,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
  } catch (error) {
    // Network failure or timeout
    throw new ReefApiError(failureMessage, { cause: error });
  }

  const result = await response.json().catch(() => null);
  return { response, result };
}

function failureReason(response, result) {
  return new Error(
    result?.error?.message ||
      result?.error?.code ||
      `ReefAPI error: ${response.status}`
  );
}

// ReefAPI's answer to a location Yad2 does not know, e.g. "yad2's address
// search knows no place called '…'". Matched by its wording: if ReefAPI
// changes it, the search fails as a general ReefAPI error.
function isUnknownLocation(result) {
  return /knows no place/i.test(String(result?.error?.message || ""));
}

/**
 * Searches Yad2 real-estate listings.
 * filters: ReefAPI search fields (region, location, city_id, deal_type...).
 * Returns the raw listings array.
 */
export async function searchListings(filters = {}, page = 1) {
  const failureMessage = "Failed to fetch properties";
  const payload = { ...filters, page };

  // The filters are sent in the query string as well as in the body
  const url = new URL(SEARCH_URL);
  for (const [key, value] of Object.entries(payload)) {
    if (value !== undefined && value !== null && value !== "") {
      url.searchParams.set(key, String(value));
    }
  }

  const { response, result } = await post(url, payload, failureMessage);

  if (!response.ok || !result?.ok) {
    const cause = failureReason(response, result);
    if (isUnknownLocation(result)) {
      throw new LocationNotFoundError(undefined, { cause });
    }
    throw new ReefApiError(failureMessage, { cause });
  }

  return result.data?.listings || [];
}

/**
 * Fetches one Yad2 listing by its token (raw ReefAPI shape).
 * Throws ListingNotFoundError when the listing no longer exists.
 */
export async function getListing(adId) {
  const failureMessage = "Failed to fetch listing";

  if (!AD_ID_PATTERN.test(String(adId))) {
    throw AppError.badRequest("Invalid Yad2 listing id");
  }

  const { response, result } = await post(
    LISTING_URL,
    { ad_id: adId, vertical: "real_estate" },
    failureMessage
  );
  const listing = result?.data?.listing;

  if (response.status === 404 || (result?.ok && !listing)) {
    throw new ListingNotFoundError();
  }

  if (!response.ok || !result?.ok) {
    const code = String(result?.error?.code || "").toLowerCase();
    if (code.includes("not_found") || code.includes("notfound")) {
      throw new ListingNotFoundError();
    }
    throw new ReefApiError(failureMessage, {
      cause: failureReason(response, result),
    });
  }

  return listing;
}
