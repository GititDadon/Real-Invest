import api from './api'
import { sameRentEstimate } from '../utils/rentEstimate'

const YAD2_ITEM_URL = 'https://www.yad2.co.il/realestate/item/'

// The server returns at most 50 per request
const MAX_PAGE_SIZE = 50

// The numbers the results are calculated from
const NUMERIC_INPUTS = [
  'purchasePrice',
  'equity',
  'estimatedMonthlyRent',
  'monthlyOperatingExpenses',
  'interestRate',
  'mortgageYears',
]

/**
 * The analysis form's values in the server's names (the db.json structure).
 * The mortgage is left out: the server sets it to price minus equity.
 * monthlyRent is the rent shown (the user's amount or the estimate);
 * rentSource says whose it is, and rentEstimate is kept next to it.
 * An analysis saved before the source was kept ('saved') counts as the user's.
 */
export function toServerInputs(inputs) {
  return {
    purchasePrice: Number(inputs.purchasePrice),
    equity: Number(inputs.equity),
    estimatedMonthlyRent: Number(inputs.monthlyRent) || 0,
    monthlyOperatingExpenses: Number(inputs.monthlyExpenses) || 0,
    interestRate: Number(inputs.interestRate),
    mortgageYears: Number(inputs.mortgageYears),
    rentSource: inputs.rentSource === 'estimate' ? 'estimate' : 'user',
    rentEstimate: inputs.rentEstimate ?? null,
  }
}

/**
 * A saved analysis' inputs in the analysis form's names.
 * Without a saved rent source (analyses saved before it), the amount is
 * kept as the user's ('saved').
 */
export function toFormInputs(inputs = {}) {
  return {
    purchasePrice: inputs.purchasePrice ?? '',
    equity: inputs.equity ?? '',
    monthlyRent: inputs.estimatedMonthlyRent ?? '',
    monthlyExpenses: inputs.monthlyOperatingExpenses ?? 0,
    interestRate: inputs.interestRate ?? '',
    mortgageYears: inputs.mortgageYears ?? '',
    rentSource: inputs.rentSource ?? 'saved',
    rentEstimate: inputs.rentEstimate ?? null,
  }
}

// The history, updated-last first
export async function listAnalyses(limit = MAX_PAGE_SIZE) {
  const { data } = await api.get('/analyses', {
    params: { limit },
  })
  return data.data
}

export async function getAnalysis(id) {
  const { data } = await api.get(`/analyses/${encodeURIComponent(id)}`)
  return data.data
}

/**
 * Saves a new analysis. A saved property is sent by its id (source "saved");
 * any other property (a pasted link, or a listing not saved) by its Yad2 link
 * (source "link", stored with propertyId null).
 * The server builds the property snapshot and the results.
 */
export async function createAnalysis(property, inputs) {
  const body = property.savedPropertyId
    ? {
        source: 'saved',
        propertyId: property.savedPropertyId,
        inputs: toServerInputs(inputs),
      }
    : {
        source: 'link',
        url: YAD2_ITEM_URL + property._id,
        inputs: toServerInputs(inputs),
      }

  const { data } = await api.post('/analyses', body)
  return data.data
}

// Changes the inputs of an existing analysis; the server recalculates the results
export async function updateAnalysis(id, inputs) {
  const { data } = await api.patch(`/analyses/${encodeURIComponent(id)}`, {
    inputs: toServerInputs(inputs),
  })
  return data.data
}

export async function deleteAnalysis(id) {
  await api.delete(`/analyses/${encodeURIComponent(id)}`)
}

/**
 * True when the form's values are the ones already stored in the analysis.
 * The rent source and estimate count only in analyses that already keep them,
 * so opening an older analysis changes nothing until the user edits it.
 */
export function hasSameInputs(analysis, inputs) {
  const stored = analysis?.inputs
  const next = toServerInputs(inputs)
  const sameNumbers = NUMERIC_INPUTS.every(key => stored?.[key] === next[key])
  if (!sameNumbers || !stored?.rentSource) return sameNumbers

  return stored.rentSource === next.rentSource &&
    sameRentEstimate(stored.rentEstimate, next.rentEstimate)
}

/**
 * The property of a history analysis, built from its frozen snapshot, so it can
 * be shown again without asking ReefAPI. Same shape as a saved property item.
 */
export function toHistoryProperty(analysis) {
  const snapshot = analysis.propertySnapshot ?? {}
  return {
    ...snapshot,
    id: snapshot.adId,
    _id: snapshot.adId,
    dataType: 'history',
  }
}
