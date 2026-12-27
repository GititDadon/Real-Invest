// The Deal Analyzer as the user left it, kept in this tab only
// (sessionStorage), so a return to the page shows the same analysis.
// It is kept from the first property the page opens (chosen in the list,
// from a Yad2 link, or opened from another page); until then the page
// starts empty. Closing the tab forgets it, and logging out (or a session
// that ended) clears it.
// Storage can throw (private mode, storage disabled or full), so every
// access is guarded: without it the page simply starts empty.
const KEY_PREFIX = 'realvest.analyzer.'

const INPUT_KEYS = [
  'purchasePrice',
  'equity',
  'monthlyRent',
  'monthlyExpenses',
  'interestRate',
  'mortgageYears',
]
const SCENARIO_KEYS = ['rateChange', 'additionalEquity', 'vacantMonths', 'depreciationPercent']

/** The storage key of one user's Deal Analyzer. */
export function analyzerSessionKey(user) {
  const id = user?._id || user?.id || user?.email || 'guest'
  return `${KEY_PREFIX}state.${id}`
}

const isObject = value => Boolean(value) && typeof value === 'object' && !Array.isArray(value)
const isProperty = value => isObject(value) &&
  ((typeof value._id === 'string' && value._id !== '') || Number.isFinite(value._id))
const isAmount = value => Number.isFinite(value) || typeof value === 'string'

/**
 * The kept page, checked field by field, or null when there is none (or it
 * is not usable). Returns { property, wasSaved, linkedProperty, inputs,
 * scenario, annualGrowthRate }.
 */
export function readAnalyzerState(key) {
  let value
  try {
    value = JSON.parse(window.sessionStorage.getItem(key))
  } catch {
    return null
  }
  if (!isObject(value) || !isProperty(value.property) || !isObject(value.inputs)) return null
  if (!INPUT_KEYS.every(field => isAmount(value.inputs[field]))) return null

  const inputs = Object.fromEntries(INPUT_KEYS.map(field => [field, value.inputs[field]]))
  inputs.rentSource = value.inputs.rentSource === 'user' ? 'user' : 'estimate'

  const scenario = {}
  for (const field of SCENARIO_KEYS) {
    scenario[field] = Number.isFinite(value.scenario?.[field]) ? value.scenario[field] : 0
  }

  return {
    property: value.property,
    wasSaved: value.wasSaved === true,
    linkedProperty: isProperty(value.linkedProperty) ? value.linkedProperty : null,
    inputs,
    scenario,
    annualGrowthRate: Number.isFinite(value.annualGrowthRate) ? value.annualGrowthRate : 3,
  }
}

export function writeAnalyzerState(key, state) {
  try {
    window.sessionStorage.setItem(key, JSON.stringify({
      property: state.property,
      wasSaved: state.wasSaved,
      linkedProperty: state.linkedProperty,
      inputs: state.inputs,
      scenario: state.scenario,
      annualGrowthRate: state.annualGrowthRate,
    }))
  } catch {
    // Not kept: the next visit starts empty
  }
}

export function removeAnalyzerState(key) {
  try {
    window.sessionStorage.removeItem(key)
  } catch {
    // Storage is unavailable, so nothing was kept
  }
}

/** Forgets the Deal Analyzer of every user in this tab. */
export function clearAnalyzerSessions() {
  try {
    const storage = window.sessionStorage
    for (let index = storage.length - 1; index >= 0; index -= 1) {
      const key = storage.key(index)
      if (key?.startsWith(KEY_PREFIX)) storage.removeItem(key)
    }
  } catch {
    // Storage is unavailable, so nothing was kept
  }
}
