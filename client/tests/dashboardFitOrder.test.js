import test from 'node:test'
import assert from 'node:assert/strict'
import { listingFit, orderByFit, listingInputs, withAdvisorRent } from '../src/components/dashboard/fitOrder.js'
import { searchListings, normalizeListings } from '../src/components/dashboard/listings.js'
import { calculateInvestment } from '../src/utils/investmentCalculations.js'
import { advisorDecision, personalFit } from '../src/utils/advisorFit.js'

const home = { type: 'דירה', rooms: 3, city: 'אשקלון' }
const profile = {
  investmentGoal: 'both', riskTolerance: 'medium', investmentYears: 5,
  equity: 400000, monthlyIncome: 18000, monthlyExpenses: 9000,
}
const deal = {
  purchasePrice: 1190000, equity: profile.equity, monthlyRent: 3242,
  interestRate: 4.5, monthlyExpenses: 450, mortgageYears: 25,
  rentSource: 'estimate', rentEstimate: { method: 'yield', district: 'דרום' },
}

test('descending before pagination, stable ties, unscored last and zero valid', () => {
  const list = [null, 0, 35, null, 91, 35].map((score, id) => ({ score, id }))
  let calls = 0
  const { items } = orderByFit(list, item => {
    calls++
    return item.score === null ? null : item
  })
  assert.equal(calls, list.length)
  assert.deepEqual(items.map(i => i.id), [4, 2, 5, 1, 0, 3])
  assert.equal(list[0].score, null)
})

test('dashboard matches the advisor score, coverage and rent confidence', () => {
  for (const investmentGoal of ['both', 'rental_income', 'value_appreciation']) {
    const investor = { ...profile, investmentGoal }
    const fit = personalFit(advisorDecision(deal, 4.5), investor, 4.5)
    const ranked = listingFit(home, deal, investor)
    assert.equal(ranked?.score ?? null, fit.score)
    if (fit.score != null) {
      assert.equal(ranked.coverage, fit.coverage)
      assert.match(ranked.confidence, /אמינות נמוכה/)
    }
  }
})
const original = { ...home, price: deal.purchasePrice, rent: deal.monthlyRent,
  rentSource: 'estimate', rentEstimate: { ...deal.rentEstimate, amount: deal.monthlyRent } }
const matches = (item, filter) => searchListings([item], {
  places: [], minRooms: null, maxRooms: null, minYield: null, ...filter,
}, 'all', profile, [], deal).length

for (const manual of [0, 5600]) {
  test('edited rent ' + manual + ' drives card, score, filters and reset', () => {
    const item = withAdvisorRent(original, { manual: String(manual) })
    const inputs = listingInputs(deal, item)
    assert.equal(inputs.monthlyRent, manual)
    const card = calculateInvestment(inputs)
    const ranked = listingFit(item, inputs, profile)
    const result = advisorDecision({ ...deal, monthlyRent: manual, rentSource: 'user' }, 4.5)
    assert.equal(card.grossYield, result.metrics.grossYield)
    assert.equal(card.monthlyCashFlow, result.metrics.full.monthlyCashFlow)
    assert.equal(ranked.score, personalFit(result, profile, 4.5).score)
    assert.match(ranked.confidence, /לא אומת/)
    assert.equal(matches(item, { positive: true }), manual ? 1 : 0)
    assert.equal(matches(item, { minYield: 4 }), manual ? 1 : 0)
    assert.equal(matches(item, { minYield: 0 }), 1)
    const reset = withAdvisorRent(item.originalListing, { manual: null })
    assert.equal(listingInputs(deal, reset).monthlyRent, 3242)
    assert.equal(matches(reset, { minYield: 4 }), 0)
  })
}

test('missing rental data is not an explicit zero', () => {
  const unknown = { ...home, price: deal.purchasePrice, rent: 0, rentSource: null }
  assert.equal(listingInputs(deal, unknown).monthlyRent, '')
  assert.equal(matches(unknown, { minYield: 0 }), 0)
  const [zero] = normalizeListings([{ ...home, _id: 'zero', price: deal.purchasePrice, monthlyRent: 0 }])
  assert.equal(listingInputs(deal, zero).monthlyRent, 0)
})
test('no residential score for land, missing rent or incomplete profiles', () => {
  assert.equal(listingFit({ type: 'מגרש' }, deal, profile), null)
  assert.equal(listingFit({ ...home, sizeLabel: 'שטח קרקע' }, deal, profile), null)
  assert.equal(listingFit(home, { ...deal, monthlyRent: '' }, profile), null)
  assert.equal(listingFit(home, deal, { ...profile, monthlyIncome: null }), null)
})
