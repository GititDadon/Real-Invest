import { AppError } from "../utils/AppError.js";

const url = "https://data.gov.il/api/3/action/datastore_search?resource_id=5c78e9fa-c2e2-4771-93ff-7f400a12f7ba&limit=5000";
let regions, pending, expires = 0, retryAfter = 0;

async function refresh() {
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(8000) });
    if (!response.ok) throw new Error();
    const { success, result } = await response.json();
    if (!success || !result.records.length || result.total > result.records.length) throw new Error();
    const groups = new Map();
    const seen = new Set();
    for (const row of result.records) {
      const city = row["שם_ישוב"]?.trim();
      const region = row["שם_נפה"]?.trim() || "אחר";
      if (!city || city.length > 50 || seen.has(city)) continue;
      seen.add(city);
      if (!groups.has(region)) groups.set(region, []);
      groups.get(region).push(city);
    }
    if (!groups.size) throw new Error();
    const compare = new Intl.Collator("he").compare;
    regions = [...groups.keys()].sort(compare).map(name => ({ name, cities: groups.get(name).sort(compare) }));
    expires = Date.now() + 86400000;
  } catch {
    retryAfter = Date.now() + 30000;
  }
}

export async function getCities() {
  if (Date.now() >= Math.max(expires, retryAfter)) {
    pending ??= refresh().finally(() => { pending = undefined; });
    await pending;
  }
  if (!regions) throw AppError.serviceUnavailable("Cities unavailable");
  return { regions, stale: Date.now() >= expires };
}
