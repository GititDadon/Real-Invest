// As on the server (MAX_PREFERRED_CITIES): as many places as the dashboard loads
export const MAX_CITIES = 4
const amounts = ['budget', 'equity', 'monthlyIncome', 'monthlyExpenses']
const fields = [
  ...amounts,
  'investmentYears',
  'investmentGoal',
  'riskTolerance',
  'preferredCities',
]

export function amountProvided(value) {
  return Number.isFinite(value) && value >= 0 && value <= 1_000_000_000
}

function validYears(value) {
  return Number.isInteger(value) && value >= 1 && value <= 50
}

const goals = ['rental_income', 'value_appreciation', 'both']
const risks = ['low', 'medium', 'high']
function citiesValid(cities) {
  return (
    cities.length <= MAX_CITIES &&
    cities.every((c) => c.trim() && c.trim().length <= 50)
  )
}

export function validationError(p) {
  if (amounts.some((key) => p[key] != null && !amountProvided(p[key])))
    return 'יש להזין סכום בין 0 למיליארד ₪ או להשאיר את השדה ריק'
  if (p.equity != null && p.budget != null && p.equity > p.budget)
    return 'ההון העצמי לא יכול להיות גבוה מהתקציב'
  if (p.investmentYears != null && !validYears(p.investmentYears))
    return 'טווח ההשקעה חייב להיות בין שנה ל־50 שנים'
  if (p.investmentGoal && !goals.includes(p.investmentGoal))
    return 'יש לבחור מטרת השקעה מהרשימה'
  if (p.riskTolerance && !risks.includes(p.riskTolerance))
    return 'יש לבחור רמת סיכון מהרשימה'
  if (!citiesValid(p.preferredCities))
    return `יש לבחור עד ${MAX_CITIES} ערים עם שמות תקינים`
  return ''
}

export function completion(p) {
  const complete = [
    ...amounts.map(
      (key) =>
        amountProvided(p[key]) &&
        !(key === 'equity' && p.budget != null && p.equity > p.budget),
    ),
    goals.includes(p.investmentGoal),
    risks.includes(p.riskTolerance),
    validYears(p.investmentYears),
    p.preferredCities.length > 0 && citiesValid(p.preferredCities),
  ]
  return Math.round((100 * complete.filter(Boolean).length) / fields.length)
}

// Needed by the fit score and the analysis, with no default behind the scenes:
// the other pages wait until these are saved. Zero equity counts as filled in.
const REQUIRED = [
  ['equity', 'הון עצמי', amountProvided],
  ['investmentGoal', 'מטרת השקעה', (value) => goals.includes(value)],
  ['riskTolerance', 'רמת סיכון', (value) => risks.includes(value)],
  ['investmentYears', 'טווח השקעה', validYears],
]

/** The labels of the required fields that are missing, in page order. */
export function missingRequired(profile) {
  return REQUIRED.filter(([key, , valid]) => !valid(profile?.[key])).map(
    ([, label]) => label,
  )
}

// Fired when a link is pressed while the profile is incomplete
export const PROFILE_REQUIRED_EVENT = 'realvest:profile-required'

export function financialSummary(p) {
  const pair =
    amountProvided(p.budget) && amountProvided(p.equity) && p.equity <= p.budget
  return {
    funding: pair ? p.budget - p.equity : null,
    equityPercentage: pair && p.budget > 0 ? (p.equity * 100) / p.budget : null,
    disposableIncome:
      amountProvided(p.monthlyIncome) && amountProvided(p.monthlyExpenses)
        ? p.monthlyIncome - p.monthlyExpenses
        : null,
  }
}

function diff(base, next) {
  return Object.fromEntries(
    fields
      .filter((k) =>
        k === 'preferredCities'
          ? JSON.stringify(base[k]) !== JSON.stringify(next[k])
          : (base[k] ?? null) !== (next[k] ?? null),
      )
      .map((k) => [k, next[k]]),
  )
}

// Fields that cannot be sent as they are. Budget and equity are held together,
// because the server checks one against the other.
function heldFields(p) {
  const held = new Set(
    amounts.filter((key) => p[key] != null && !amountProvided(p[key])),
  )
  if (
    held.has('budget') ||
    held.has('equity') ||
    (p.equity != null && p.budget != null && p.equity > p.budget)
  ) {
    held.add('budget')
    held.add('equity')
  }
  if (p.investmentYears != null && !validYears(p.investmentYears))
    held.add('investmentYears')
  if (p.investmentGoal && !goals.includes(p.investmentGoal))
    held.add('investmentGoal')
  if (p.riskTolerance && !risks.includes(p.riskTolerance))
    held.add('riskTolerance')
  if (!citiesValid(p.preferredCities)) held.add('preferredCities')
  return held
}

// One pending snapshot at a time. Edits made during a request are rebased
// on the actual server response, including a change back to the original value.
// Invalid fields stay on screen and wait; the valid ones are saved meanwhile.
// `reload` (optional) returns the stored profile, used after a 409 conflict.
export function createDraft(initial, save, message, recovery = {}, reload) {
  let base = { preferredCities: [], ...initial }
  const restored = { ...base, ...recovery }
  let state = Object.keys(diff(base, restored)).length
    ? {
        profile: restored,
        status: 'error',
        error: 'שוחזרו שינויים שלא נשמרו. בדקו את הנתונים ונסו שוב.',
      }
    : { profile: base, status: 'idle', error: '' }
  const listeners = new Set()
  let timer,
    saving = false,
    queued = false
  const waiters = []
  function publish(profile, status, error = '') {
    state = { profile, status, error }
    listeners.forEach((fn) => fn())
  }
  function publishRebased(profile, error = '') {
    if (!Object.keys(diff(base, profile)).length)
      return publish(profile, 'saved')
    const invalid = error || validationError(profile)
    publish(profile, invalid ? 'error' : 'dirty', invalid)
  }
  function edit(key, value) {
    clearTimeout(timer)
    queued = false
    const profile = { ...state.profile, [key]: value === '' ? null : value }
    if (!saving && !Object.keys(diff(base, profile)).length)
      return publish(profile, 'idle')
    publish(profile, 'dirty')
    timer = setTimeout(flush, 1500)
  }
  async function flush() {
    clearTimeout(timer)
    if (saving) {
      queued = true
      return
    }
    const snapshot = state.profile
    const changes = diff(base, snapshot)
    if (!Object.keys(changes).length) return
    const held = heldFields(snapshot)
    const patch = Object.fromEntries(
      Object.entries(changes).filter(([key]) => !held.has(key)),
    )
    const error = validationError(snapshot)
    if (!Object.keys(patch).length) return publish(snapshot, 'error', error)
    // Held fields keep their values on screen after the save
    const kept = Object.fromEntries(
      Object.keys(changes)
        .filter((key) => held.has(key))
        .map((key) => [key, snapshot[key]]),
    )
    saving = true
    publish(snapshot, 'saving', error)
    try {
      const user = await save(patch)
      const later = diff(snapshot, state.profile)
      base = { ...base, ...patch, ...user.investorProfile }
      publishRebased({ ...base, ...kept, ...later })
    } catch (err) {
      if (err?.response?.status === 409 && reload) {
        // Someone else changed the stored profile: show it, with this tab's changes on top
        try {
          const before = state.profile
          const local = diff(base, before)
          base = { ...base, ...(await reload()) }
          queued = false
          return publishRebased(
            { ...base, ...local, ...diff(before, state.profile) },
            message(err),
          )
        } catch {
          /* fall back to keeping the local picture */
        }
      }
      if (!Object.keys(diff(base, state.profile)).length) {
        publish(state.profile, 'idle')
      } else if (snapshot === state.profile) {
        queued = false
        publish(snapshot, 'error', message(err))
      }
    } finally {
      saving = false
      if (queued) {
        queued = false
        await flush()
      }
      if (!saving) waiters.splice(0).forEach((resolve) => resolve())
    }
  }
  return {
    get: () => state,
    changes: () => diff(base, state.profile),
    subscribe(fn) {
      listeners.add(fn)
      return () => listeners.delete(fn)
    },
    pending: () => saving || Object.keys(diff(base, state.profile)).length > 0,
    edit,
    flush,
    // Saves now and resolves once nothing is in flight (before logout)
    async settle() {
      await flush()
      if (saving) await new Promise((resolve) => waiters.push(resolve))
    },
    warn: (error) => publish(state.profile, state.status, error),
    // The stored profile changed elsewhere (another tab saved it). Fields
    // with no unsaved change here take the stored values; a field changed
    // here keeps what was typed, and the next save sends it. During a save
    // nothing is done: the server's answer brings the stored profile.
    sync(stored) {
      if (saving || !stored) return
      const local = diff(base, state.profile)
      base = { ...base, ...stored }
      const profile = { ...base, ...local }
      if (Object.keys(diff(base, profile)).length) {
        if (Object.keys(diff(state.profile, profile)).length)
          publish(profile, state.status, state.error)
        return
      }
      // Nothing is left to save here (the other tab saved the same values)
      if (!Object.keys(local).length && !Object.keys(diff(state.profile, profile)).length) return
      clearTimeout(timer)
      publish(profile, state.status === 'saved' ? 'saved' : 'idle')
    },
  }
}
