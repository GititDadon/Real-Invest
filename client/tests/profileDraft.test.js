import { setImmediate } from 'node:timers'
import test from 'node:test'
import assert from 'node:assert/strict'
import {
  createDraft,
  completion,
  validationError,
  financialSummary,
  missingRequired,
} from '../src/components/profile/profileDraft.js'
import { advisorInputs, investmentBrief } from '../src/utils/advisor.js'
import { advisorMetrics } from '../src/utils/advisorScenarios.js'
import { decision } from '../src/utils/decision.js'
import { matchCriteria } from '../src/components/dashboard/listings.js'
import { parseLocalQuery } from '../src/components/dashboard/localQuery.js'

const initial = {
  budget: 900000,
  equity: 200000,
  monthlyIncome: 12000,
  monthlyExpenses: 0,
  preferredCities: ['חיפה'],
}
const tick = () => new Promise((resolve) => setImmediate(resolve))
test('debounce starts again on edit, manual and automatic saves share one request', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const calls = []
  const draft = createDraft(
    initial,
    async (patch) => {
      calls.push(patch)
      return { investorProfile: patch }
    },
    String,
  )
  draft.edit('equity', 1)
  t.mock.timers.tick(1499)
  draft.edit('equity', 0)
  t.mock.timers.tick(1499)
  assert.equal(calls.length, 0)
  t.mock.timers.tick(1)
  await draft.flush()
  await tick()
  assert.deepEqual(calls, [{ equity: 0 }])
  assert.equal(draft.get().status, 'saved')
  draft.edit('monthlyExpenses', '')
  await draft.flush()
  t.mock.timers.tick(1500)
  assert.deepEqual(calls[1], { monthlyExpenses: null })
  assert.equal(calls.length, 2)
})
test('navigation flush serializes changes including reverting an in-flight edit', async () => {
  const calls = [],
    resolve = []
  const draft = createDraft(
    initial,
    (patch) =>
      new Promise((done) => {
        calls.push(patch)
        resolve.push(() => done({ investorProfile: patch }))
      }),
    String,
  )
  draft.edit('budget', 800000)
  const done = draft.flush()
  draft.edit('budget', 900000)
  draft.edit('equity', 0)
  await draft.flush()
  assert.equal(calls.length, 1)
  resolve[0]()
  await tick()
  assert.deepEqual(calls[1], { budget: 900000, equity: 0 })
  assert.equal(draft.get().status, 'saving')
  resolve[1]()
  await done
  assert.equal(draft.get().profile.equity, 0)
  assert.equal(draft.pending(), false)
})
test('invalid or failed drafts stay editable and can be retried', async () => {
  let calls = 0
  const draft = createDraft(
    initial,
    async (patch) => {
      if (!calls++) throw Error('offline')
      return { investorProfile: patch }
    },
    String,
  )
  draft.edit('equity', 1000000)
  await draft.flush()
  assert.equal(calls, 0)
  assert.equal(draft.get().status, 'error')
  draft.edit('equity', 400000)
  await draft.flush()
  assert.match(draft.get().error, /offline/)
  assert.ok(draft.pending())
  await draft.flush()
  assert.equal(draft.get().status, 'saved')
})
test('zero, missing, financial summaries and completion', () => {
  assert.equal(completion({ preferredCities: [] }), 0)
  assert.equal(
    completion({
      ...initial,
      investmentYears: 50,
      riskTolerance: 'low',
      investmentGoal: 'both',
    }),
    100,
  )
  assert.equal(financialSummary(initial).disposableIncome, 12000)
  assert.equal(
    financialSummary({ ...initial, monthlyExpenses: null }).disposableIncome,
    null,
  )
  assert.equal(financialSummary({ ...initial, equity: null }).funding, null)
  assert.equal(financialSummary({ ...initial, equity: 0 }).funding, 900000)
  assert.equal(
    validationError({ ...initial, investmentYears: 50, budget: 1e9 }),
    '',
  )
  for (const patch of [
    { investmentYears: 51 },
    { budget: 1e9 + 1 },
    { monthlyExpenses: -1 },
    { equity: NaN },
  ])
    assert.ok(validationError({ ...initial, ...patch }))
})
test('missing equity prevents cash flow, but explicit zero is a real financing scenario', () => {
  const values = {
    purchasePrice: 900000,
    monthlyRent: 6000,
    monthlyExpenses: 450,
    interestRate: 4.5,
    mortgageYears: 25,
  }
  const item = { price: 900000, rent: 6000 }
  const unknown = advisorInputs(values, { equity: null })
  const zero = advisorInputs(values, { equity: 0 })
  assert.equal(advisorMetrics(unknown).full, null)
  assert.equal(advisorMetrics(zero).full.loanAmount, 900000)
  assert.equal(
    matchCriteria(item, parseLocalQuery('תזרים חיובי'), {
      ...values,
      equity: null,
    }),
    false,
  )
  assert.equal(matchCriteria(item, parseLocalQuery('תזרים חיובי'), zero), true)
  assert.equal(matchCriteria(item, parseLocalQuery('תשואה 4%'), unknown), true)
  assert.match(
    investmentBrief(decision(zero), zero, initial, 4.5).fit,
    /יתרה חודשית/,
  )
})

test('completion requires valid preferences and equity, including explicit zero', () => {
  const valid = { ...initial, investmentGoal: 'both', riskTolerance: 'low', investmentYears: 5, equity: 0 }
  assert.equal(completion(valid), 100)
  for (const missing of [{ equity: null }, { investmentGoal: 'invalid' }, { riskTolerance: 'invalid' }, { preferredCities: [' '] }]) {
    assert.ok(completion({ ...valid, ...missing }) < 100)
  }
})

test('session recovery keeps only changed fields until retry', async () => {
  const old = createDraft(initial, async () => { throw Error('expired') }, String)
  old.edit('equity', 0)
  await old.flush()
  const calls = []
  const restored = createDraft({ ...initial, budget: 950000 }, async patch => {
    calls.push(patch)
    return { investorProfile: patch }
  }, String, old.changes())
  assert.equal(restored.get().status, 'error')
  assert.equal(restored.get().profile.budget, 950000)
  assert.equal(calls.length, 0)
  await restored.flush()
  assert.deepEqual(calls, [{ equity: 0 }])
  assert.equal(restored.pending(), false)
})

test('profile matches the four-city dashboard limit', () => {
  const preferredCities = ['חיפה', 'ירושלים', 'עכו', 'נתניה']
  assert.equal(validationError({ ...initial, preferredCities }), '')
  assert.match(validationError({ ...initial, preferredCities: [...preferredCities, 'ערד'] }), /4/)
})

// A server that follows user.service.js: a single budget or equity is checked
// against the stored counterpart (409).
function fakeServer(stored) {
  const db = { ...stored }
  const calls = []
  const save = async (patch) => {
    calls.push(patch)
    const budget = patch.budget === undefined ? db.budget : patch.budget
    const equity = patch.equity === undefined ? db.equity : patch.equity
    if (budget != null && equity != null && equity > budget)
      throw { response: { status: 409 } }
    Object.assign(db, patch)
    return { investorProfile: { ...db } }
  }
  return { db, calls, save, reload: async () => ({ ...db }) }
}
const conflict = (err) => (err?.response?.status === 409 ? 'conflict' : 'failed')

test('equity above the budget waits, while the other fields are saved', async () => {
  const server = fakeServer(initial)
  const draft = createDraft(initial, server.save, String)
  draft.edit('equity', 2000000)
  draft.edit('riskTolerance', 'low')
  await draft.flush()
  assert.deepEqual(server.calls, [{ riskTolerance: 'low' }])
  assert.equal(server.db.equity, 200000)
  assert.equal(draft.get().profile.equity, 2000000)
  assert.equal(draft.get().status, 'error')
  assert.match(draft.get().error, /גבוה מהתקציב/)
  assert.ok(draft.pending())
  draft.edit('budget', 2500000)
  await draft.flush()
  assert.deepEqual(server.calls[1], { budget: 2500000, equity: 2000000 })
  assert.equal(draft.get().status, 'saved')
})

test('budget and equity wait together when one of them is not a number', async () => {
  const server = fakeServer(initial)
  const draft = createDraft(initial, server.save, String)
  draft.edit('budget', 950000)
  draft.edit('equity', NaN)
  draft.edit('monthlyIncome', 18000)
  await draft.flush()
  assert.deepEqual(server.calls, [{ monthlyIncome: 18000 }])
  assert.equal(draft.get().profile.budget, 950000)
  assert.equal(draft.get().status, 'error')
})

test('equity is saved while the budget is still empty', async () => {
  const empty = { budget: null, equity: null, preferredCities: [] }
  const server = fakeServer(empty)
  const draft = createDraft(empty, server.save, String)
  draft.edit('equity', 450000)
  await draft.flush()
  assert.equal(server.db.equity, 450000)
  assert.equal(draft.get().status, 'saved')
})

test('after a 409 the stored values are shown, with this tab\'s change on top', async () => {
  // Another tab raised equity to 800,000; this tab still shows 200,000
  const server = fakeServer({ ...initial, equity: 800000 })
  const draft = createDraft(initial, server.save, conflict, {}, server.reload)
  draft.edit('budget', 500000)
  await draft.flush()
  const { profile, status, error } = draft.get()
  assert.equal(profile.budget, 500000)
  assert.equal(profile.equity, 800000)
  assert.equal(status, 'error')
  assert.equal(error, 'conflict')
  draft.edit('equity', 100000)
  await draft.flush()
  assert.deepEqual(server.calls.at(-1), { budget: 500000, equity: 100000 })
  assert.equal(draft.get().status, 'saved')
})

test('settle waits for the save in flight and the edit made during it (logout)', async () => {
  const calls = [],
    resolve = []
  const draft = createDraft(
    initial,
    (patch) =>
      new Promise((done) => {
        calls.push(patch)
        resolve.push(() => done({ investorProfile: { ...initial, ...patch } }))
      }),
    String,
  )
  draft.edit('budget', 800000)
  draft.flush()
  draft.edit('equity', 100000)
  let settled = false
  draft.settle().then(() => (settled = true))
  await tick()
  resolve[0]()
  await tick()
  assert.equal(settled, false)
  assert.deepEqual(calls[1], { equity: 100000 })
  resolve[1]()
  await tick()
  assert.equal(settled, true)
  assert.equal(draft.pending(), false)
})

test('the other pages wait for equity, goal, risk and years, with no defaults', () => {
  assert.deepEqual(missingRequired(undefined), ['הון עצמי', 'מטרת השקעה', 'רמת סיכון', 'טווח השקעה'])
  assert.deepEqual(missingRequired({ ...initial, budget: null, monthlyIncome: null }), ['מטרת השקעה', 'רמת סיכון', 'טווח השקעה'])
  const ready = { equity: 0, investmentGoal: 'both', riskTolerance: 'medium', investmentYears: 10, preferredCities: [] }
  assert.deepEqual(missingRequired(ready), [])
  for (const [key, value] of [['equity', null], ['equity', NaN], ['investmentGoal', 'minmum'], ['riskTolerance', undefined], ['investmentYears', 0]])
    assert.ok(missingRequired({ ...ready, [key]: value }).length === 1, key)
})
