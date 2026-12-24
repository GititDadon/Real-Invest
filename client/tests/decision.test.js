import test from 'node:test'
import assert from 'node:assert/strict'
import { decision } from '../src/utils/decision.js'
import { advisorAnswer } from '../src/utils/advisor.js'
const i = {
  purchasePrice: 1280000,
  monthlyRent: 4000,
  equity: 640000,
  monthlyExpenses: 500,
  interestRate: 5,
  mortgageYears: 25,
}
test('partial score never invents market price or available capital', () => {
  const d = decision(i)
  assert.equal(d.coverage, 70)
  assert.equal(d.parts.filter((p) => p.value === null).length, 2)
  assert.ok(d.score >= 0 && d.score <= 100)
})
test('target price and break even', () => {
  const d = decision(i)
  assert.equal(Math.round(d.targetPrice), 1066667)
  assert.equal(d.breakEven, d.metrics.full.monthlyMortgagePayment + 500)
})
test('missing rent has no score', () =>
  assert.equal(decision({ ...i, monthlyRent: '' }), null))
test('invalid financing leaves only yield', () =>
  assert.equal(decision({ ...i, equity: 2000000 }).coverage, 25))
test('answers include calculated target and risk', () => {
  assert.match(advisorAnswer('improve', i), /1,066,667/)
  assert.match(advisorAnswer('risk', i), /עליית ריבית/)
})
test('capital fit is scored only with complete costs', () => {
  const acquisition = {
    brokerRate: 0,
    lawyerRate: 0,
    purchaseTax: 0,
    appraisal: 0,
    renovation: 0,
    registration: 0,
    financingFees: 0,
  }
  assert.equal(
    decision({ ...i, availableCapital: 640000, acquisition }).coverage,
    85,
  )
  assert.equal(decision({ ...i, availableCapital: 640000 }).coverage, 70)
})
