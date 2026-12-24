// Saved-property cache: keeps saved Yad2 listings up to date while
// spending as few ReefAPI credits as possible.
//
// Rules:
//  - A listing is checked at most once per TTL (SAVED_PROPERTY_TTL_HOURS).
//  - One check updates every user who saved the same listing (updateMany).
//  - A removed listing is never checked again.
//  - At most MAX_REFRESH_PER_REQUEST checks per request.
//  - If ReefAPI fails, nothing changes (the cache keeps showing).
//  - Parallel requests for the same listing share one ReefAPI call.
import { env } from "../config/env.js";
import { getListing } from "../integrations/reefApi/reef.client.js";
import { ListingNotFoundError } from "../integrations/reefApi/reef.errors.js";
import { toSnapshot } from "../integrations/reefApi/reef.mapper.js";
import { SavedProperty } from "../models/SavedProperty.js";

const HOUR_MS = 60 * 60 * 1000;
const UPDATE_OPTIONS = { runValidators: true };

export function savedPropertyTtlMs() {
  return env.SAVED_PROPERTY_TTL_HOURS * HOUR_MS;
}

function isOlderThan(date, maxAgeMs, now = Date.now()) {
  return !date || now - new Date(date).getTime() >= maxAgeMs;
}

/** True when a saved property should be checked against Yad2 again. */
export function isStale(savedProperty, maxAgeMs = savedPropertyTtlMs(), now = Date.now()) {
  if (savedProperty.availability?.status === "removed") return false;
  return isOlderThan(savedProperty.availability?.lastCheckedAt, maxAgeMs, now);
}

// adId -> the running check, so parallel requests share one ReefAPI call
const checksInFlight = new Map();

/**
 * Checks one listing against Yad2 and updates every saved copy of it.
 * Never throws. Resolves to:
 *   { status: "active", snapshot, checkedAt }
 *   { status: "removed", checkedAt }
 *   { status: "failed", error }   (ReefAPI problem - nothing was changed)
 */
export function checkListing(adId) {
  if (!checksInFlight.has(adId)) {
    const check = runCheck(adId).finally(() => checksInFlight.delete(adId));
    checksInFlight.set(adId, check);
  }
  return checksInFlight.get(adId);
}

async function runCheck(adId) {
  const checkedAt = new Date();

  try {
    const listing = await getListing(adId);
    const snapshot = { ...toSnapshot(listing, adId), capturedAt: checkedAt };

    // The snapshot is replaced with the latest data; priceAtSave is kept
    await SavedProperty.updateMany(
      { adId },
      {
        $set: {
          snapshot,
          "availability.status": "active",
          "availability.lastCheckedAt": checkedAt,
          "availability.removedAt": null,
        },
      },
      UPDATE_OPTIONS
    );
    return { status: "active", snapshot, checkedAt };
  } catch (error) {
    if (error instanceof ListingNotFoundError) {
      // Removed from Yad2: mark it, but keep the last snapshot
      await SavedProperty.updateMany(
        { adId, "availability.status": { $ne: "removed" } },
        {
          $set: {
            "availability.status": "removed",
            "availability.removedAt": checkedAt,
            "availability.lastCheckedAt": checkedAt,
          },
        },
        UPDATE_OPTIONS
      );
      return { status: "removed", checkedAt };
    }

    console.error(`Listing check failed for ${adId}:`, error.message);
    return { status: "failed", error };
  }
}

/**
 * Refreshes the user's stale saved properties - the longest unchecked
 * first, at most MAX_REFRESH_PER_REQUEST. Returns how many were checked
 * now and how many are left for the next visit.
 */
export async function refreshStaleForUser(userId, now = Date.now()) {
  const cutoff = new Date(now - savedPropertyTtlMs());
  const staleFilter = {
    userId,
    "availability.status": { $ne: "removed" },
    $or: [
      { "availability.lastCheckedAt": null },
      { "availability.lastCheckedAt": { $lt: cutoff } },
    ],
  };

  const [stale, staleCount] = await Promise.all([
    SavedProperty.find(staleFilter)
      .sort({ "availability.lastCheckedAt": 1 })
      .limit(env.MAX_REFRESH_PER_REQUEST)
      .select("adId")
      .lean(),
    SavedProperty.countDocuments(staleFilter),
  ]);

  const results = await Promise.all(stale.map(({ adId }) => checkListing(adId)));
  const checked = results.filter((result) => result.status !== "failed").length;

  return {
    checked,
    failed: results.length - checked,
    pending: Math.max(0, staleCount - stale.length),
  };
}

/**
 * The current snapshot of a listing: from the cache when any user's copy
 * was checked within maxAgeMs, otherwise one live ReefAPI call.
 * Throws ListingNotFoundError for a removed listing, ReefApiError if
 * ReefAPI fails. Returns { snapshot, checkedAt, source: "cache" | "live" }.
 */
export async function getListingSnapshot(adId, maxAgeMs = savedPropertyTtlMs()) {
  const latest = await SavedProperty.findOne({ adId })
    .sort({ "availability.lastCheckedAt": -1 })
    .select("snapshot availability")
    .lean();

  // Removed listings are never checked again
  if (latest?.availability?.status === "removed") {
    throw new ListingNotFoundError();
  }

  if (
    latest?.availability?.status === "active" &&
    !isOlderThan(latest.availability.lastCheckedAt, maxAgeMs)
  ) {
    return {
      snapshot: latest.snapshot,
      checkedAt: latest.availability.lastCheckedAt,
      source: "cache",
    };
  }

  const result = await checkListing(adId);
  if (result.status === "removed") throw new ListingNotFoundError();
  if (result.status === "failed") throw result.error;

  return { snapshot: result.snapshot, checkedAt: result.checkedAt, source: "live" };
}
