import { dailyBudget, memoRequests } from "./requestBudget.js";
const REEF_API_URL = "https://api.reefapi.com/yad2/v1/real_estate/search";

const memo = memoRequests(30 * 60 * 1000);
const reserve = dailyBudget("REEF_DAILY_LIMIT", 40);

async function fetchProperties(filters = {}, page = 1) {
  filters = { ...filters, deal_type: filters.deal_type || "sale" };
  const key = JSON.stringify([Object.entries(filters).sort(), page]);
  return memo(key, () => fetchUncached(filters, page));
}
async function fetchUncached(filters, page) {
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

  reserve();
  const response = await fetch(url, {
    method: "POST",
    signal: AbortSignal.timeout(12000),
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

  const value = {
    properties,
    page,
    hasProperties: properties.length > 0,
  };

  return value;
}

export { fetchProperties };
