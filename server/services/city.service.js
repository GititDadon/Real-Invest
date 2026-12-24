import { fetchLocalities } from "../integrations/dataGov/localities.client.js";
import { AppError } from "../utils/AppError.js";

// The list changes rarely: fetched again a day after the last success
const CACHE_MS = 24 * 60 * 60 * 1000;
// After a failed refresh the list from before is served, and the next try
// waits this long (so a site that is down is not asked on every request)
const RETRY_MS = 10 * 60 * 1000;

// The CBS district is the first digit of the sub-district (נפה) code.
// In this order: where most of the properties are, first.
const DISTRICTS = [
  ["5", "מחוז תל אביב"],
  ["4", "מחוז המרכז"],
  ["1", "מחוז ירושלים"],
  ["3", "מחוז חיפה"],
  ["2", "מחוז הצפון"],
  ["6", "מחוז הדרום"],
  ["7", "אזור יהודה ושומרון"],
];
// A locality with another district code is still listed, at the end
const OTHER = "יישובים נוספים";

/**
 * Every locality (cities, local councils, moshavim, kibbutzim...), by
 * district: [{ name, cities: [names in alphabetical order] }], in the
 * shape of the client's own city list. Empty districts are left out.
 */
export function toRegions(records) {
  const groups = new Map(
    [...DISTRICTS, [null, OTHER]].map(([, name]) => [name, new Set()])
  );
  const districtName = new Map(DISTRICTS);

  for (const record of records) {
    const name = String(record?.["שם_ישוב"] ?? "")
      .replace(/\s+/g, " ")
      .trim();
    if (!name) continue;
    const code = String(record?.["סמל_נפה"] ?? "").trim()[0];
    groups.get(districtName.get(code) ?? OTHER).add(name);
  }

  return [...groups]
    .filter(([, cities]) => cities.size > 0)
    .map(([name, cities]) => ({
      name,
      cities: [...cities].sort((a, b) => a.localeCompare(b, "he")),
    }));
}

let cache = null; // { regions, at }
let pending = null;

// For tests: forget the list
export function clearCityCache() {
  cache = null;
  pending = null;
}

/** The localities by district, from memory for a day. */
export async function getCities() {
  if (cache && Date.now() - cache.at < CACHE_MS) return cache.regions;

  // Requests that arrive while the list loads wait for the same load
  pending ??= fetchLocalities()
    .then((records) => {
      const regions = toRegions(records);
      if (!regions.length) {
        throw new AppError("The list of localities is empty", {
          statusCode: 503,
          code: "CITIES_UNAVAILABLE",
        });
      }
      cache = { regions, at: Date.now() };
      return regions;
    })
    .catch((error) => {
      if (!cache) throw error;
      console.error("Refreshing the localities failed; the list from before is kept", error);
      cache = { ...cache, at: Date.now() - CACHE_MS + RETRY_MS };
      return cache.regions;
    })
    .finally(() => {
      pending = null;
    });

  return pending;
}
