import mongoose from "mongoose";
import {
  ANALYSIS_SOURCES,
  RENT_ESTIMATE_METHODS,
  RENT_SOURCES,
  RISK_LEVELS,
  SNAPSHOT_SOURCES,
} from "../config/constants.js";
import { frozenPropertySnapshotSchema } from "./schemas/propertySnapshot.schema.js";

// The automatic rent estimate, with the details its explanation needs
// (which ones depends on the method; the validator checks them)
const rentEstimateSchema = new mongoose.Schema(
  {
    amount: { type: Number, required: true, min: 0 },
    method: { type: String, required: true, enum: RENT_ESTIMATE_METHODS },
    // comparables: similar Yad2 rentals
    count: Number,
    neighborhood: String,
    pricePerSqm: Number,
    sizeSqm: Number,
    // cbs: the CBS average rent
    city: String,
    roomsGroup: String,
    // yield / national: price × gross yield ÷ 12
    price: Number,
    yieldPercent: Number,
    district: String,
    period: String,
  },
  { _id: false }
);

// The simulation data the user entered
const inputsSchema = new mongoose.Schema(
  {
    purchasePrice: { type: Number, required: true, min: 1 },
    equity: { type: Number, required: true, min: 0 },
    // The rent the results use: the user's amount, or the estimate
    estimatedMonthlyRent: { type: Number, required: true, min: 0 },
    mortgageAmount: { type: Number, required: true, min: 0 },
    interestRate: { type: Number, required: true, min: 0, max: 30 },
    mortgageYears: { type: Number, required: true, min: 1, max: 40 },
    monthlyOperatingExpenses: { type: Number, min: 0, default: 0 },
    // Whose rent it is; missing in analyses saved before it existed
    rentSource: { type: String, enum: RENT_SOURCES },
    // The estimate, kept also when the user entered another amount
    rentEstimate: { type: rentEstimateSchema, default: undefined },
  },
  { _id: false }
);

// Computed by the server only
const resultsSchema = new mongoose.Schema(
  {
    grossYield: { type: Number, required: true },
    netYield: { type: Number, required: true },
    capRate: { type: Number, required: true },
    monthlyMortgagePayment: { type: Number, required: true, min: 0 },
    monthlyCashFlow: { type: Number, required: true },
    annualCashFlow: { type: Number, required: true },
    loanToValue: { type: Number, required: true, min: 0 },
    cashOnCash: { type: Number, required: true },
    totalInterest: { type: Number, required: true, min: 0 },
    score: { type: Number, required: true, min: 0, max: 100 },
    riskLevel: { type: String, required: true, enum: RISK_LEVELS },
  },
  { _id: false }
);

/**
 * One investment analysis.
 * The user may update the inputs; the server then recalculates the results.
 * What the analysis is about (owner, source, property and its snapshot)
 * is fixed when it is created: Mongoose ignores changes to immutable paths,
 * both on doc.save() and in update queries.
 */
const analysisSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      immutable: true,
    },
    source: {
      type: String,
      required: true,
      enum: ANALYSIS_SOURCES,
      immutable: true,
    },
    // The saved property it was made from; null when it came from a Yad2 link
    propertyId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "SavedProperty",
      default: null,
      immutable: true,
      validate: {
        validator(value) {
          return this.source === "saved" ? value != null : value == null;
        },
        message: "propertyId is required for a saved property and must be null for a link",
      },
    },
    propertySnapshot: {
      type: frozenPropertySnapshotSchema,
      required: true,
      immutable: true,
    },
    snapshotSource: {
      type: String,
      required: true,
      enum: SNAPSHOT_SOURCES,
      immutable: true,
    },
    // Editable: a change of inputs means new results
    inputs: { type: inputsSchema, required: true },
    results: { type: resultsSchema, required: true },
    // Which version of the formulas produced the results
    calculationVersion: { type: String, required: true },
    // When the user last opened or changed it: the history's order. Missing
    // in analyses saved before it existed (they come after the others)
    lastOpenedAt: { type: Date, default: Date.now },
  },
  {
    timestamps: true,
    optimisticConcurrency: true,
    toJSON: { versionKey: false },
  }
);

// The user's history: the analysis opened (or changed) last comes first
analysisSchema.index({ userId: 1, lastOpenedAt: -1, updatedAt: -1 });
// All analyses of one saved property
analysisSchema.index({ userId: 1, propertyId: 1 });

export const Analysis = mongoose.model("Analysis", analysisSchema);
