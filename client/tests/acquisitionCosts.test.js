import test from 'node:test'
import assert from 'node:assert/strict'
import { acquisitionCosts } from '../src/utils/acquisitionCosts.js'
import { decision } from '../src/utils/decision.js'
const i = {
  purchasePrice: 1280000,
  equity: 640000,
  monthlyRent: 4000,
  monthlyExpenses: 500,
  interestRate: 5,
  mortgageYears: 25,
  acquisition: {
    brokerRate: 2,
    lawyerRate: 0.5,
    vatRate: 18,
    purchaseTax: 0,
    appraisal: 0,
    renovation: 0,
    registration: 0,
    financingFees: 0,
  },
}
test('broker and lawyer VAT included in capital', () => {
  const c = acquisitionCosts(i)
  assert.equal(c.known, 37760)
  assert.equal(c.equity, 677760)
  assert.equal(c.complete, true)
})
test('unknown costs block complete net return', () => {
  const d = decision({ ...i, acquisition: { brokerRate: 2 } })
  assert.equal(d.costs.complete, false)
  assert.equal(d.netYield, null)
})
test('operating yield includes acquisition costs', () =>
  assert.ok(decision(i).netYield < (3500 * 1200) / 1280000))
