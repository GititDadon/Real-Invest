import mongoose from "mongoose";

const analysisSchema = new mongoose.Schema(
  {
    propertyId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Property",
      required: false,
      default: null,
    },
    externalPropertyId: {
      type: String,
      trim: true,
      default: null,
    },
    propertyName: {
      type: String,
      trim: true,
    },
    purchasePrice: {
      type: Number,
    },
    monthlyRent: {
      type: Number,
    },
    capRate: {
      type: Number,
    },
    cashFlow: {
      type: Number,
    },
    notes: {
      type: String,
      default: "",
    },
  },
  { timestamps: true }
);

const Analysis =
  mongoose.models.Analysis || mongoose.model("Analysis", analysisSchema);

export default Analysis;