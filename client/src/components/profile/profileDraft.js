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

export function validationError(p) {
  if (amounts.some((key) => p[key] != null && !amountProvided(p[key])))
    return 'יש להזין סכום בין 0 למיליארד ₪ או להשאיר את השדה ריק'
  if (p.equity != null && p.budget != null && p.equity > p.budget)
    return 'ההון העצמי לא יכול להיות גבוה מהתקציב'
  if (p.investmentYears != null && !validYears(p.investmentYears))
    return 'טווח ההשקעה חייב להיות בין שנה ל־50 שנים'
  if (
    p.investmentGoal &&
    !['rental_income', 'value_appreciation', 'both'].includes(p.investmentGoal)
  )
    return 'יש לבחור מטרת השקעה מהרשימה'
  if (p.riskTolerance && !['low', 'medium', 'high'].includes(p.riskTolerance))
    return 'יש לבחור רמת סיכון מהרשימה'
  if (
    p.preferredCities.length > MAX_CITIES ||
    p.preferredCities.some((c) => !c.trim() || c.trim().length > 50)
  )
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
    Boolean(p.investmentGoal),
    Boolean(p.riskTolerance),
    validYears(p.investmentYears),
    p.preferredCities.length > 0,
  ]
  return Math.round((100 * complete.filter(Boolean).length) / fields.length)
}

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

// One pending snapshot at a time. Edits made during a request are rebased
// on the actual server response, including a change back to the original value.
export function createDraft(initial, save, message) {
  let base = { preferredCities: [], ...initial }
  let state = { profile: base, status: 'idle', error: '' }
  const listeners = new Set()
  let timer,
    saving = false,
    queued = false
  function publish(profile, status, error = '') {
    state = { profile, status, error }
    listeners.forEach((fn) => fn())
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
    const patch = diff(base, snapshot)
    if (!Object.keys(patch).length) return
    const error = validationError(snapshot)
    if (error) return publish(snapshot, 'error', error)
    saving = true
    publish(snapshot, 'saving')
    try {
      const user = await save(patch)
      const later = diff(snapshot, state.profile)
      base = { ...base, ...patch, ...user.investorProfile }
      const profile = { ...base, ...later }
      publish(
        profile,
        Object.keys(diff(base, profile)).length ? 'dirty' : 'saved',
      )
    } catch (err) {
      if (snapshot === state.profile) {
        queued = false
        publish(snapshot, 'error', message(err))
      }
    } finally {
      saving = false
      if (queued) {
        queued = false
        await flush()
      }
    }
  }
  return {
    get: () => state,
    subscribe(fn) {
      listeners.add(fn)
      return () => listeners.delete(fn)
    },
    pending: () => saving || Object.keys(diff(base, state.profile)).length > 0,
    edit,
    flush,
    warn: (error) => publish(state.profile, state.status, error),
  }
}
