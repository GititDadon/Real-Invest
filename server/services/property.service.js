const REEF_API_URL = "https://api.reefapi.com/yad2/v1/real_estate/search";

async function fetchProperties(filters = {}, page = 1) {
  const apiKey = process.env.REEF_API_KEY;

  if (!apiKey) {
    throw new Error("REEF_API_KEY is missing");
  }

  const payload = {
    ...filters,
    deal_type: filters.deal_type || "sale",
    page,
  };

  const url = new URL(REEF_API_URL);
  Object.entries(payload).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== "") {
      url.searchParams.set(key, String(value));
    }
  });

  const response = await fetch(url, {
    method: "POST",
    headers: {
      "x-api-key": apiKey,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  const result = await response.json().catch(() => null);

  if (!response.ok || !result?.ok) {
    const details =
      result?.error?.message ||
      result?.error?.code ||
      `ReefAPI error: ${response.status}`;
    throw new Error(details);
  }

  const properties = result.data?.listings || [];

  return {
    properties,
    page,
    hasProperties: properties.length > 0,
  };
}

export { fetchProperties };

const REEF_LISTING_URL = "https://api.reefapi.com/yad2/v1/listing";

class ListingNotFoundError extends Error {}

// Yad2 listing tokens look like "nqepigtx": short, lowercase letters and digits
const AD_ID_PATTERN = /^[a-z0-9]{5,16}$/i;

async function fetchListing(adId) {
  const apiKey = process.env.REEF_API_KEY;

  if (!apiKey) {
    throw new Error("REEF_API_KEY is missing");
  }

  if (!AD_ID_PATTERN.test(adId)) {
    throw new ListingNotFoundError("Invalid Yad2 listing id");
  }

  const response = await fetch(REEF_LISTING_URL, {
    method: "POST",
    headers: {
      "x-api-key": apiKey,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ ad_id: adId, vertical: "real_estate" }),
  });

  const result = await response.json().catch(() => null);
  const listing = result?.data?.listing;

  if (response.status === 404 || (result?.ok && !listing)) {
    throw new ListingNotFoundError("Listing not found");
  }

  if (!response.ok || !result?.ok) {
    const code = String(result?.error?.code || "").toLowerCase();
    if (code.includes("not_found") || code.includes("notfound")) {
      throw new ListingNotFoundError("Listing not found");
    }
    const details =
      result?.error?.message ||
      result?.error?.code ||
      `ReefAPI error: ${response.status}`;
    throw new Error(details);
  }

  return listing;
}

export { fetchListing, ListingNotFoundError, AD_ID_PATTERN };
