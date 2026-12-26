import mongoose from "mongoose";
import { MAX_SNAPSHOT_IMAGES } from "../../config/constants.js";

const snapshotFields = {
  adId: { type: String, required: true, trim: true, lowercase: true },
  url: { type: String, required: true, trim: true, maxlength: 500 },
  title: { type: String, trim: true, maxlength: 300, default: "" },
  city: { type: String, trim: true, maxlength: 100, default: null },
  neighborhood: { type: String, trim: true, maxlength: 100, default: null },
  address: { type: String, trim: true, maxlength: 200, default: null },
  propertyType: { type: String, trim: true, maxlength: 100, default: null },
  dealType: { type: String, trim: true, maxlength: 20, default: null },
  price: { type: Number, min: 0, default: null },
  rooms: { type: Number, min: 0, default: null },
  // The area used for price per m²: the built area, else the total one
  sizeSqm: { type: Number, min: 0, default: null },
  isBuiltSize: { type: Boolean, default: false },
  // Both areas as Yad2 gives them (null in snapshots taken before)
  builtSizeSqm: { type: Number, min: 0, default: null },
  totalSizeSqm: { type: Number, min: 0, default: null },
  floor: { type: Number, default: null },
  estimatedMonthlyRent: { type: Number, min: 0, default: null },
  monthlyOperatingExpenses: { type: Number, min: 0, default: null },
  imageUrl: { type: String, trim: true, maxlength: 500, default: null },
  images: {
    type: [{ type: String, trim: true, maxlength: 500 }],
    default: [],
    validate: {
      validator: (images) => images.length <= MAX_SNAPSHOT_IMAGES,
      message: `At most ${MAX_SNAPSHOT_IMAGES} images`,
    },
  },
  // When these details were read from Yad2
  capturedAt: { type: Date, required: true, default: Date.now },
};

/**
 * The Yad2 listing details we keep, so a property is still shown after
 * the listing is removed from Yad2. Built by reef.mapper.toSnapshot().
 *
 * immutable: true locks every field once the parent document is saved.
 * (Marking only the parent path immutable does not protect inner fields.)
 */
export function createPropertySnapshotSchema({ immutable = false } = {}) {
  const fields = Object.fromEntries(
    Object.entries(snapshotFields).map(([name, definition]) => [
      name,
      immutable ? { ...definition, immutable: true } : definition,
    ])
  );
  return new mongoose.Schema(fields, { _id: false });
}

// SavedProperty: refreshed on every successful Yad2 check
export const propertySnapshotSchema = createPropertySnapshotSchema();

// Analysis: the property exactly as it was when analyzed
export const frozenPropertySnapshotSchema = createPropertySnapshotSchema({
  immutable: true,
});
