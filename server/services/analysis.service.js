import { env } from "../config/env.js";
import {
  ListingNotFoundError,
  ReefApiError,
} from "../integrations/reefApi/reef.errors.js";
import { toSnapshot } from "../integrations/reefApi/reef.mapper.js";
import { Analysis } from "../models/Analysis.js";
import { SavedProperty } from "../models/SavedProperty.js";
import { AppError } from "../utils/AppError.js";
import { calculateFinancials } from "./finance.service.js";
import { getListingCached } from "./listingCache.service.js";
import { getListingSnapshot } from "./listingSync.service.js";
import { calculateRiskLevel } from "./risk.service.js";
import { calculateScore } from "./scoring.service.js";

// Bump when a formula changes, so old results can be told apart
export const CALCULATION_VERSION = "2.1";

const MINUTE_MS = 60 * 1000;

const round = (value, digits = 0) => {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
};

function validationError(path, message) {
  return new AppError("Validation failed", {
    statusCode: 400,
    code: "VALIDATION_ERROR",
    details: [{ path, message }],
  });
}

/**
 * Completes and checks the inputs:
 * - purchasePrice defaults to the listing price
 * - mortgageAmount defaults to purchasePrice - equity
 * - equity and mortgage may not be above the price
 */
export function resolveInputs(inputs, listingPrice = null, propertyDefaults = null) {
  const purchasePrice = inputs.purchasePrice ?? listingPrice;
  if (!purchasePrice) {
    throw validationError(
      "inputs.purchasePrice",
      "Purchase price is required (the listing has no published price)"
    );
  }

  if (inputs.equity > purchasePrice) {
    throw validationError("inputs.equity", "Equity cannot be greater than the purchase price");
  }

  const mortgageAmount = inputs.mortgageAmount ?? purchasePrice - inputs.equity;
  if (mortgageAmount > purchasePrice) {
    throw validationError(
      "inputs.mortgageAmount",
      "Mortgage cannot be greater than the purchase price"
    );
  }

  return {
    purchasePrice,
    equity: inputs.equity,
    estimatedMonthlyRent:
      inputs.estimatedMonthlyRent ??
      propertyDefaults?.estimatedMonthlyRent ??
      5200,
    mortgageAmount,
    interestRate: inputs.interestRate,
    mortgageYears: inputs.mortgageYears,
    monthlyOperatingExpenses: inputs.monthlyOperatingExpenses ?? 0,
    // Kept as sent; the results do not use them
    ...(inputs.rentSource !== undefined && { rentSource: inputs.rentSource }),
    ...(inputs.rentEstimate !== undefined && { rentEstimate: inputs.rentEstimate }),
  };
}

/** All results for complete inputs. Rounded once, here. */
export function calculateResults(inputs) {
  const metrics = calculateFinancials(inputs);

  return {
    grossYield: round(metrics.grossYield, 2),
    netYield: round(metrics.netYield, 2),
    capRate: round(metrics.capRate, 2),
    monthlyMortgagePayment: round(metrics.monthlyMortgagePayment),
    monthlyCashFlow: round(metrics.monthlyCashFlow),
    annualCashFlow: round(metrics.annualCashFlow),
    loanToValue: round(metrics.loanToValue, 2),
    cashOnCash: round(metrics.cashOnCash, 2),
    totalInterest: round(metrics.totalInterest),
    score: calculateScore(metrics),
    riskLevel: calculateRiskLevel(metrics),
  };
}

/**
 * Snapshot for an analysis of a saved property: the cache when it was
 * checked within ANALYSIS_CACHE_TTL_MINUTES, otherwise a live call.
 * If the listing was removed or ReefAPI fails, the saved snapshot is used.
 */
async function snapshotForSavedProperty(savedProperty) {
  try {
    const { snapshot, source } = await getListingSnapshot(
      savedProperty.adId,
      env.ANALYSIS_CACHE_TTL_MINUTES * MINUTE_MS
    );
    return { snapshot, snapshotSource: source };
  } catch (error) {
    if (error instanceof ListingNotFoundError || error instanceof ReefApiError) {
      return { snapshot: savedProperty.snapshot.toObject(), snapshotSource: "cache" };
    }
    throw error;
  }
}

/**
 * Snapshot for an analysis of a Yad2 link. The listing the user opened from
 * the same link a few minutes ago is reused, so saving costs no extra credit.
 */
async function snapshotForLink(adId) {
  const { listing, fromCache } = await getListingCached(adId);
  return {
    snapshot: { ...toSnapshot(listing, adId), capturedAt: new Date() },
    snapshotSource: fromCache ? "cache" : "live",
  };
}

async function findOwned(userId, id) {
  const analysis = await Analysis.findOne({ _id: id, userId });
  if (!analysis) {
    throw AppError.notFound("Analysis not found");
  }
  return analysis;
}

export async function createAnalysis(userId, body) {
  let propertyId = null;
  let property;

  if (body.source === "saved") {
    const savedProperty = await SavedProperty.findOne({ _id: body.propertyId, userId });
    if (!savedProperty) {
      throw AppError.notFound("Saved property not found");
    }
    propertyId = savedProperty._id;
    property = await snapshotForSavedProperty(savedProperty);
  } else {
    property = await snapshotForLink(body.adId);
  }

  const inputs = resolveInputs(
    body.inputs,
    property.snapshot.price,
    property.snapshot
  );

  return Analysis.create({
    userId,
    source: body.source,
    propertyId,
    propertySnapshot: property.snapshot,
    snapshotSource: property.snapshotSource,
    inputs,
    results: calculateResults(inputs),
    calculationVersion: CALCULATION_VERSION,
  });
}

/**
 * Changes some inputs and recalculates the results. The property and its
 * snapshot stay as they were. When the price or the equity change and the
 * mortgage is not sent, the mortgage is recalculated (price - equity).
 */
export async function updateAnalysisInputs(userId, id, { inputs: changes }) {
  const analysis = await findOwned(userId, id);

  const merged = { ...analysis.inputs.toObject(), ...changes };
  const priceOrEquityChanged = "purchasePrice" in changes || "equity" in changes;
  if (priceOrEquityChanged && !("mortgageAmount" in changes)) {
    delete merged.mortgageAmount;
  }

  const inputs = resolveInputs(merged, analysis.propertySnapshot.price);
  analysis.inputs = inputs;
  analysis.results = calculateResults(inputs);
  analysis.calculationVersion = CALCULATION_VERSION;
  analysis.lastOpenedAt = new Date();

  return analysis.save();
}

/**
 * The user opened the analysis: it moves to the top of the history.
 * Nothing in it changes, so updatedAt (its last change) stays.
 */
export async function markAnalysisOpened(userId, id) {
  const analysis = await Analysis.findOneAndUpdate(
    { _id: id, userId },
    { $set: { lastOpenedAt: new Date() } },
    { new: true, timestamps: false }
  );
  if (!analysis) {
    throw AppError.notFound("Analysis not found");
  }
  return analysis;
}

// The history: opened (or changed) last first; analyses from before
// lastOpenedAt existed follow, by their last change
export async function listAnalyses(userId, { page, limit, propertyId }) {
  const filter = { userId, ...(propertyId && { propertyId }) };

  const [items, total] = await Promise.all([
    Analysis.find(filter)
      .sort({ lastOpenedAt: -1, updatedAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    Analysis.countDocuments(filter),
  ]);

  return { items, meta: { page, limit, total } };
}

export function getAnalysis(userId, id) {
  return findOwned(userId, id);
}

export async function deleteAnalysis(userId, id) {
  const deleted = await Analysis.findOneAndDelete({ _id: id, userId });
  if (!deleted) {
    throw AppError.notFound("Analysis not found");
  }
}

/** POST /api/finance/calculate - results without saving anything. */
export function previewResults(inputs) {
  const resolved = resolveInputs(inputs);
  return { inputs: resolved, results: calculateResults(resolved) };
}
