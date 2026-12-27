import test from 'node:test'
import assert from 'node:assert/strict'
import { advisorDecision, projection, personalFit } from '../src/utils/advisorFit.js'
import { investmentBrief } from '../src/utils/advisor.js'
import { costFields } from '../src/utils/acquisitionCosts.js'

const acquisition = Object.fromEntries(costFields.map(([name]) => [name, 0]))
acquisition.purchaseTax = 10000
const deal = {
  purchasePrice: 1000000, equity: 400000, monthlyRent: 4000, monthlyExpenses: 500,
  interestRate: 0, mortgageYears: 10, acquisition,
}
const profile = { investmentGoal: 'both', riskTolerance: 'medium', investmentYears: 5,
  monthlyIncome: 14000, monthlyExpenses: 9000, equity: 410000 }
const result = advisorDecision(deal, 4.5)
for (const [investmentGoal, weights] of Object.entries({
  rental_income: [30, 30, 10, 15, 15],
  value_appreciation: [20, 40, 20, 20],
  both: [20, 20, 25, 15, 20],
})) {
  test(investmentGoal + ' uses the approved weights and a flat baseline', () => {
    const client = { ...profile, investmentGoal }
    const fit = personalFit(result, client, 4.5)
    assert.deepEqual(fit.parts.map(p => p.weight), weights)
    assert.equal(fit.coverage, 100)
    assert.equal(fit.base.growth, 0)
    const up = projection(result, 5, 3)
    const down = projection(result, 5, -3)
    assert.ok(up.profit > fit.base.profit && fit.base.profit > down.profit)
    assert.equal(up.breakEvenPrice, down.breakEvenPrice)
    assert.equal(personalFit(result, client, 4.5).score, fit.score)
    const low = personalFit(result, { ...client, riskTolerance: 'low' }, 4.5)
    assert.equal(low.parts.at(-1).weight, weights.at(-1) + 10)
    const brief = investmentBrief({ ...result, base: fit.base }, deal, client, 9)
    assert.equal(brief.reason.includes('9%'), investmentGoal !== 'value_appreciation')
  })
}
test('principal, net rent, known costs and debt are counted once, including after maturity', () => {
  const p = projection(result, 5, 0)
  assert.equal(p.remainingMortgageBalance, 300000)
  assert.equal(p.cumulativeCashFlow, -90000)
  assert.equal(p.profit, 200000)
  assert.equal(p.contributions, 90000)
  assert.equal(p.invested, 500000)
  assert.equal(p.totalReturn, 40)
  const later = projection(result, 15, 0)
  assert.equal(later.contributions, 180000)
  assert.ok(later.cumulativeCashFlow > 0)
  assert.equal(later.totalReturn, 620000 * 100 / 590000)
  assert.equal(projection(result, 15, 0).profit, 620000)
  assert.equal(projection(result, null, 0), null)
  const richer = advisorDecision({ ...deal, monthlyRent: 6000 }, 4.5)
  const residual = d => personalFit(d, profile, 4.5).parts[2].value
  assert.equal(residual(result), residual(richer))
})
test('missing inputs do not earn invented points, zero is valid', () => {
  const partial = advisorDecision({ ...deal, acquisition: { purchaseTax: 10000 } }, 4.5)
  assert.equal(projection(partial, 5, 0).profit, 200000)
  assert.ok(projection(partial, 5, 0).missingCosts.includes('תיווך'))
  assert.equal(personalFit(partial, { ...profile, monthlyIncome: null }, 4.5).score, null)
  assert.equal(personalFit(result, { ...profile, monthlyIncome: 0 }, 4.5).parts[1].value, 0)
  assert.equal(personalFit(result, { ...profile, investmentGoal: null }, 4.5), null)
  assert.equal(advisorDecision({ ...deal, monthlyRent: '' }, 4.5), null)
  assert.equal(projection(advisorDecision({ ...deal, equity: '' }, 4.5), 5, 0), null)
  assert.equal(projection(advisorDecision({ ...deal, equity: 0, acquisition: {} }, 4.5), 5, 0).totalReturn, null)
})
test('land ignores apartment rent, explicit no-rent assets have no vacancy scenarios', () => {
  for (const d of [advisorDecision(deal, 4.5, true), advisorDecision({ ...deal, monthlyRent: 0 }, 4.5)]) {
    assert.equal(d.metrics.full.monthlyRent, 0)
    assert.equal(d.stress, null)
    assert.equal(projection(d, 5, 0).profit, -40000)
    const fit = personalFit(d, { ...profile, investmentGoal: 'value_appreciation' }, 4.5)
    assert.equal(fit.parts.length, 4)
  }
})

import { equityQuestion, personalInputs } from '../src/utils/personalFinance.js'
test('equity chat and overview agree, including a mortgage with interest', () => {
  const input = { ...deal, interestRate: 4.5 }
  const q = 'הון עצמי של 500 אלף'
  const next = personalInputs(q, input)
  const d = advisorDecision(next, 4.5)
  const fit = personalFit(d, profile, 4.5, next.availableCapital)
  assert.ok(fit.base.remainingMortgageBalance > next.purchasePrice / 4)
  assert.ok(equityQuestion(q, input, 4.5, profile).includes(fit.score + '/100'))
  assert.equal(fit.base.breakEvenPrice, projection(d, 5, 5).breakEvenPrice)
})

test('1,190,000 listing: household capacity cannot turn 0/4 into full resilience', () => {
  // Financing and household figures are fixture assumptions reproducing the reported flow and old 91.
  const inputs = { ...deal, purchasePrice: 1190000, monthlyRent: 3242, monthlyExpenses: 450,
    equity: 663080, acquisition: {} }
  const buyer = { ...profile, equity: inputs.equity, monthlyIncome: 28000, monthlyExpenses: 10000 }
  const d = advisorDecision(inputs, 4)
  const fit = personalFit(d, buyer, 4)
  assert.equal(d.metrics.grossYield.toFixed(2), '3.27')
  assert.equal(d.metrics.full.monthlyCashFlow, -1599)
  assert.equal(d.stress.rows.length, 4)
  assert.equal(d.stress.passed, 0)
  assert.equal(fit.coverage, 60)
  assert.equal(fit.parts[4].value, 0)
  assert.equal(fit.parts[2].value, null)
  assert.equal(fit.parts[3].value, null)
  assert.equal(fit.score, Math.round((100 * d.metrics.grossYield / 4 + 100 * (1 - 1599 / 18000) + 0) / 3))
  assert.equal(fit.score, 58)
  assert.equal(fit.base.contributions, 1599 * 60)
  assert.equal(fit.base.totalReturn, null)
  assert.equal(personalFit(d, { ...buyer, monthlyIncome: 90000 }, 4).parts[4].value, 0)
  for (const monthlyIncome of [null, '', undefined]) {
    const incomplete = personalFit(d, { ...buyer, monthlyIncome }, 4)
    assert.equal(incomplete.parts[1].value, null)
    assert.equal(incomplete.coverage, 40)
    assert.equal(incomplete.score, null)
  }
})
