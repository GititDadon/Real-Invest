// The Compare page as the user left it, kept in this tab only
// (sessionStorage), so a return to the page shows the same comparison.
// It is kept only from the user's first change on the page; until then the
// page starts from its default. Closing the tab forgets it, and logging
// out (or a session that ended) clears it. The Yad2 rent estimates are
// kept beside it, so a return does not look them up again.
// Storage can throw (private mode, storage disabled or full), so every
// access is guarded: without it the page simply starts from its default.
const KEY_PREFIX = 'realvest.compare.'

// Imported (unsaved) properties and rent estimates kept at most
const MAX_IMPORTED = 20
const MAX_RENT_ESTIMATES = 50

/** The storage keys of one user's Compare page and rent estimates. */
export function compareSessionKeys(user) {
  const id = user?._id || user?.id || user?.email || 'guest'
  return { state: `${KEY_PREFIX}state.${id}`, rent: `${KEY_PREFIX}rent.${id}` }
}

function readJson(key) {
  try {
    return JSON.parse(window.sessionStorage.getItem(key))
  } catch {
    return null
  }
}

function writeJson(key, value) {
  try {
    window.sessionStorage.setItem(key, JSON.stringify(value))
  } catch {
    // Not kept: the next visit starts from the default
  }
}

const isObject = value => Boolean(value) && typeof value === 'object' && !Array.isArray(value)
const isId = value => (typeof value === 'string' && value !== '') || Number.isFinite(value)

/**
 * The kept page, checked field by field, or null when there is none.
 * Returns { selectedIds, monthlyInputs, importedProperties, chartMetric }.
 * maxProperties: the most selected properties; metrics: the chart metric
 * keys allowed (the first is the default).
 */
export function readCompareState(key, { maxProperties = 3, metrics = [] } = {}) {
  const value = readJson(key)
  if (!isObject(value)) return null

  const selectedIds = [...new Set(
    (Array.isArray(value.selectedIds) ? value.selectedIds : []).filter(isId)
  )].slice(0, maxProperties)

  const importedIds = new Set()
  const importedProperties = (Array.isArray(value.importedProperties)
    ? value.importedProperties
    : [])
    .filter(property => {
      if (!isObject(property) || !isId(property.id) || importedIds.has(property.id)) {
        return false
      }
      importedIds.add(property.id)
      return true
    })
    .slice(-MAX_IMPORTED)

  // Each property's typed amounts, as typed (strings); others are dropped
  const monthlyInputs = {}
  for (const [id, inputs] of Object.entries(isObject(value.monthlyInputs) ? value.monthlyInputs : {})) {
    if (!isObject(inputs)) continue
    const kept = {}
    for (const field of ['monthlyRent', 'monthlyExpenses']) {
      if (typeof inputs[field] === 'string') kept[field] = inputs[field]
    }
    if (Object.keys(kept).length) monthlyInputs[id] = kept
  }

  const chartMetric = metrics.includes(value.chartMetric)
    ? value.chartMetric
    : metrics[0] ?? null

  return { selectedIds, monthlyInputs, importedProperties, chartMetric }
}

export function writeCompareState(key, state) {
  writeJson(key, {
    selectedIds: state.selectedIds,
    monthlyInputs: state.monthlyInputs,
    importedProperties: state.importedProperties,
    chartMetric: state.chartMetric,
  })
}

/** Without a kept page: only the property saved last (the list is newest first). */
export function defaultSelection(savedProperties) {
  return savedProperties.slice(0, 1).map(property => property.id)
}

/**
 * The kept selection, without the properties the page no longer has: a
 * property removed from the saved ones on another page leaves it, one
 * added from a link (kept with the page) stays.
 */
export function restoreSelection(state, savedProperties) {
  const known = new Set(
    [...savedProperties, ...state.importedProperties].map(property => property.id)
  )
  return state.selectedIds.filter(id => known.has(id))
}

// A kept Yad2 result: an estimate with an amount, or none found (null)
function isRentResult(result) {
  if (!isObject(result) || result.failed) return false
  const { estimate } = result
  return estimate === null ||
    (isObject(estimate) && Number.isFinite(estimate.amount) && estimate.amount > 0)
}

/**
 * The Yad2 rent estimates kept in this tab, by the property's signature
 * (the fields the estimate depends on), for useRentEstimates' cache.
 * A failed search is not kept, so the next visit tries again.
 */
export function createRentEstimateCache(key) {
  const stored = readJson(key)
  const entries = new Map(
    Object.entries(isObject(stored) ? stored : {}).filter(([, result]) => isRentResult(result))
  )

  return {
    get(signature) {
      return entries.get(signature)
    },
    set(signature, result) {
      if (!isObject(result) || result.failed) return
      const kept = { estimate: result.estimate ?? null, failed: false }
      if (!isRentResult(kept)) return
      entries.delete(signature)
      entries.set(signature, kept)
      // The oldest go first once there are too many
      while (entries.size > MAX_RENT_ESTIMATES) {
        entries.delete(entries.keys().next().value)
      }
      writeJson(key, Object.fromEntries(entries))
    },
  }
}

/** Forgets the Compare page and rent estimates of every user in this tab. */
export function clearCompareSessions() {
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
