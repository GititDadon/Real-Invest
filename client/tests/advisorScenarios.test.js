import test from 'node:test'
import assert from 'node:assert/strict'
import {
  advisorMetrics,
  advisorScenarios,
} from '../src/utils/advisorScenarios.js'
const i = {
  purchasePrice: 1000000,
  monthlyRent: 5000,
  equity: 1000000,
  monthlyExpenses: 500,
  interestRate: 4,
  mortgageYears: 25,
}
test('missing rent never becomes zero', () =>
  assert.equal(advisorMetrics({ ...i, monthlyRent: '' }), null))
test('invalid equity blocks scenarios', () =>
  assert.equal(advisorScenarios({ ...i, equity: 1100000 }), null))
test('vacancy and war reduce cash flow', () => {
  const s = advisorScenarios(i)
  assert.equal(s.rows[1].cash, (5000 * 10) / 12 - 500)
  assert.equal(s.rows[2].cash, 2875)
  assert.equal(s.score, 100)
})
test('price decline does not change cash flow', () => {
  const s = advisorScenarios(i)
  assert.equal(s.rows[3].cash, 4500)
  assert.equal(s.rows[3].value, 900000)
})
