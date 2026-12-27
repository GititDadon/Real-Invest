import { SavedProperty } from "../models/SavedProperty.js";
import { AppError } from "../utils/AppError.js";
import {
  checkListing,
  getListingSnapshot,
  isStale,
  refreshStaleForUser,
} from "./listingSync.service.js";

// Every query is scoped to the signed-in user: another user's saved
// property is "not found", never "forbidden" (does not reveal it exists).
async function findOwned(userId, id) {
  const savedProperty = await SavedProperty.findOne({ _id: id, userId });
  if (!savedProperty) {
    throw AppError.notFound("Saved property not found");
  }
  return savedProperty;
}

function alreadySaved(savedPropertyId) {
  return AppError.conflict("Property is already saved", { savedPropertyId });
}

// The most saved properties a user may have: the site loads them in one
// request (the list's largest page), so all of them are always shown
export const MAX_SAVED_PROPERTIES = 50;

// The saved properties the user sees: a listing removed from Yad2 is kept
// in the database (with its snapshot) but is no longer part of the list,
// and does not count toward the limit
function visibleFilter(userId) {
  return { userId, "availability.status": { $ne: "removed" } };
}

/** Saves a Yad2 listing for the user (one save per listing, up to 50). */
export async function saveProperty(userId, { adId, note }) {
  const existing = await SavedProperty.findOne({ userId, adId })
    .select("_id availability.status")
    .lean();
  const hiddenExisting = existing?.availability?.status === "removed";
  if (existing && !hiddenExisting) {
    throw alreadySaved(existing._id);
  }

  // Checked before Yad2 is asked, so a refused save spends no ReefAPI credit
  const savedCount = await SavedProperty.countDocuments(visibleFilter(userId));
  if (savedCount >= MAX_SAVED_PROPERTIES) {
    throw new AppError("Saved properties limit reached", {
      statusCode: 409,
      code: "SAVED_LIMIT_REACHED",
      details: { limit: MAX_SAVED_PROPERTIES },
    });
  }

  // Reuses another user's fresh copy when there is one (no ReefAPI credit)
  // (a listing removed from Yad2 is refused here as not found)
  const { snapshot, checkedAt } = await getListingSnapshot(adId);

  // The hidden copy of a listing that is back on Yad2 makes room for the
  // new save (one save per listing)
  if (hiddenExisting) {
    await SavedProperty.deleteOne({ _id: existing._id, userId });
  }

  try {
    return await SavedProperty.create({
      userId,
      adId,
      url: snapshot.url,
      snapshot,
      priceAtSave: snapshot.price,
      availability: { status: "active", lastCheckedAt: checkedAt },
      note,
    });
  } catch (error) {
    // Two saves of the same listing at the same moment
    if (error?.code === 11000) {
      const duplicate = await SavedProperty.findOne({ userId, adId }).select("_id").lean();
      throw alreadySaved(duplicate?._id);
    }
    throw error;
  }
}

/**
 * The user's saved properties, newest first; stale ones are refreshed first,
 * so a listing found removed now is already left out of this answer.
 */
export async function listSavedProperties(userId, { page, limit }) {
  const sync = await refreshStaleForUser(userId);

  const [items, total] = await Promise.all([
    SavedProperty.find(visibleFilter(userId))
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    SavedProperty.countDocuments(visibleFilter(userId)),
  ]);

  return {
    items,
    meta: {
      page,
      limit,
      total,
      refreshed: sync.checked,
      pendingRefresh: sync.pending,
    },
  };
}

/** One saved property; refreshed first if its TTL has passed. */
export async function getSavedProperty(userId, id) {
  const savedProperty = await findOwned(userId, id);

  if (isStale(savedProperty)) {
    const result = await checkListing(savedProperty.adId);
    if (result.status !== "failed") {
      return findOwned(userId, id);
    }
  }
  return savedProperty;
}

export async function updateNote(userId, id, { note }) {
  const savedProperty = await SavedProperty.findOneAndUpdate(
    { _id: id, userId },
    { $set: { note } },
    { returnDocument: "after", runValidators: true }
  );
  if (!savedProperty) {
    throw AppError.notFound("Saved property not found");
  }
  return savedProperty;
}

/** Removes it from the user's list. Its analyses keep their own snapshot. */
export async function deleteSavedProperty(userId, id) {
  const deleted = await SavedProperty.findOneAndDelete({ _id: id, userId });
  if (!deleted) {
    throw AppError.notFound("Saved property not found");
  }
}
