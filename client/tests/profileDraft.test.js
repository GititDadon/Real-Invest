import { setImmediate } from 'node:timers'
import test from 'node:test'
import assert from 'node:assert/strict'
import {
  createDraft,
  completion,
  validationError,
  financialSummary,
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
