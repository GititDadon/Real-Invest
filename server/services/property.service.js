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
