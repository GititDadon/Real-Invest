import api from './api'
import { analysisSavesDone } from './analysisSaveQueue'
import { sameRentEstimate } from '../utils/rentEstimate'

const YAD2_ITEM_URL = 'https://www.yad2.co.il/realestate/item/'
const MAX_PAGE_SIZE = 50

const NUMERIC_INPUTS = [
  'purchasePrice',
  'equity',
  'estimatedMonthlyRent',
  'monthlyOperatingExpenses',
  'interestRate',
  'mortgageYears',
]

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

// The history: opened (or changed) last first. Waits for the saves already
// queued, so a change made just before is in it.
export async function listAnalyses(limit = MAX_PAGE_SIZE) {
  await analysisSavesDone()
  const { data } = await api.get('/analyses', {
    params: { limit },
  })
  return data.data
}

export async function getAnalysis(id) {
  const { data } = await api.get(`/analyses/${encodeURIComponent(id)}`)
  return data.data
}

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

export async function updateAnalysis(id, inputs) {
  const { data } = await api.patch(`/analyses/${encodeURIComponent(id)}`, {
    inputs: toServerInputs(inputs),
  })
  return data.data
}

// The user opened the analysis: it moves to the top of the history
export async function markAnalysisOpened(id) {
  const { data } = await api.post(`/analyses/${encodeURIComponent(id)}/open`)
  return data.data
}

export async function deleteAnalysis(id) {
  await api.delete(`/analyses/${encodeURIComponent(id)}`)
}

export function hasSameInputs(analysis, inputs) {
  const stored = analysis?.inputs
  const next = toServerInputs(inputs)
  const sameNumbers = NUMERIC_INPUTS.every(key => stored?.[key] === next[key])
  if (!sameNumbers || !stored?.rentSource) return sameNumbers

  return stored.rentSource === next.rentSource &&
    sameRentEstimate(stored.rentEstimate, next.rentEstimate)
}

export function toHistoryProperty(analysis) {
  const snapshot = analysis.propertySnapshot ?? {}
  return {
    ...snapshot,
    id: snapshot.adId,
    _id: snapshot.adId,
    dataType: 'history',
  }
}
