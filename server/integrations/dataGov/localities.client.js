// HTTP client for the CBS list of localities on data.gov.il (public, no
// key). Only talks to the API and translates its failures into errors - no
// business rules here.
import { AppError } from "../../utils/AppError.js";

const DATASTORE_URL = "https://data.gov.il/api/3/action/datastore_search";
// "רשימת יישובים" of the Central Bureau of Statistics
export const LOCALITIES_RESOURCE_ID = "5c78e9fa-c2e2-4771-93ff-7f400a12f7ba";
// One page holds the whole list (about 1,330 rows); if it grows past it,
// the rest comes by offset
const PAGE_SIZE = 5000;
const REQUEST_TIMEOUT_MS = 15_000;

function unavailable(cause) {
  return new AppError("The list of localities is unavailable", {
    statusCode: 503,
    code: "CITIES_UNAVAILABLE",
    cause,
  });
}

/** One page of the list: { records, total }. */
async function fetchPage(offset) {
  const url = new URL(DATASTORE_URL);
  url.search = new URLSearchParams({
    resource_id: LOCALITIES_RESOURCE_ID,
    limit: String(PAGE_SIZE),
    offset: String(offset),
  });

  let response;
  try {
    response = await fetch(url, {
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
  } catch (error) {
    // Network failure or timeout
    throw unavailable(error);
  }

  const body = await response.json().catch(() => null);
  if (!response.ok || !body?.success || !Array.isArray(body.result?.records)) {
    throw unavailable(new Error(`data.gov.il error: ${response.status}`));
  }
  return body.result;
}

/**
 * Every row of the list, as data.gov.il returns them (Hebrew field names,
 * e.g. שם_ישוב, סמל_נפה).
 */
export async function fetchLocalities() {
  const records = [];
  let total = Infinity;
  while (records.length < total) {
    const page = await fetchPage(records.length);
    records.push(...page.records);
    total = Number(page.total) || records.length;
    if (!page.records.length) break;
  }
  return records;
}
