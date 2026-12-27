import { advisorInputs, rentConfidence } from '../../utils/advisor.js'
import { advisorDecision, personalFit } from '../../utils/advisorFit.js'
import { estimateFromCbs } from '../../utils/rentEstimate.js'
import { isResidential } from './listings.js'

// Same initial yield assumption and restored rent as the advisor on opening.
const target = 4.5

// Apply the session override before filtering. Keep the original for the
// advisor's reset action, without mutating loaded or saved listings.
export function withAdvisorRent(item, saved) {
  if (!saved || !isResidential(item)) return item
  const estimate = !item.rentSource && saved.rooms
    ? estimateFromCbs({ ...item, rooms: Number(saved.rooms) })
    : item.rentEstimate
  const manual = saved.manual != null && saved.manual !== ''
  if (!manual && estimate === item.rentEstimate) return item
  return {
    ...item, originalListing: item,
    rent: manual ? Number(saved.manual) : estimate?.amount ?? 0,
    rentSource: manual ? 'user' : estimate ? 'estimate' : null,
    rentEstimate: estimate,
  }
}

export function listingInputs(terms, item) {
  return {
    ...terms,
    purchasePrice: item.price,
    monthlyRent: item.rentSource === 'user' ? item.rent : item.rentEstimate?.amount ?? '',
    rentSource: item.rentSource ?? 'estimate',
    rentEstimate: item.rentEstimate ?? null,
  }
}

export function listingFit(item, deal, profile) {
  if (!isResidential(item)) return null
  const inputs = advisorInputs(deal, profile, deal.equity)
  const calculation = { ...inputs, riskTolerance: profile.riskTolerance }
  const result = advisorDecision(calculation, target)
  const fit = personalFit(result, profile, target, calculation.availableCapital)
  if (!Number.isFinite(fit?.score)) return null
  return { score: fit.score, coverage: fit.coverage, confidence: rentConfidence(calculation) }
}

export function orderByFit(matches, getFit) {
  const scores = new Map(matches.map(item => [item, getFit(item)]))
  const value = item => scores.get(item)?.score ?? -1
  return { scores, items: [...matches].sort((a, b) => value(b) - value(a)) }
}
