import mongoose from "mongoose";
import { AVAILABILITY_STATUSES } from "../config/constants.js";
import { propertySnapshotSchema } from "./schemas/propertySnapshot.schema.js";

const availabilitySchema = new mongoose.Schema(
  {
    status: { type: String, enum: AVAILABILITY_STATUSES, default: "unknown" },
    // Last time the listing was checked against Yad2 - the cache TTL uses it
    lastCheckedAt: { type: Date, default: null },
    removedAt: { type: Date, default: null },
  },
  { _id: false }
);

/**
 * A Yad2 listing the user saved. The snapshot is refreshed on every
 * successful check and is never deleted, so the property is still shown
 * after the listing is removed from Yad2.
 */
const savedPropertySchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    adId: { type: String, required: true, trim: true, lowercase: true },
    url: { type: String, required: true, trim: true, maxlength: 500 },
    snapshot: { type: propertySnapshotSchema, required: true },
    // The price when the user saved it (the snapshot holds the latest price)
    priceAtSave: { type: Number, min: 0, default: null },
    availability: { type: availabilitySchema, default: () => ({}) },
    note: { type: String, trim: true, maxlength: 500, default: "" },
  },
  { timestamps: true, toJSON: { versionKey: false } }
);

// One save per listing per user (no duplicates)
savedPropertySchema.index({ userId: 1, adId: 1 }, { unique: true });
// The user's list, newest first
savedPropertySchema.index({ userId: 1, createdAt: -1 });
// One Yad2 check updates every user who saved the same listing
savedPropertySchema.index({ adId: 1 });

export const SavedProperty = mongoose.model("SavedProperty", savedPropertySchema);
