import test from 'node:test'
import assert from 'node:assert/strict'
import { equityQuestion } from '../src/utils/personalFinance.js'
const i = {
  purchasePrice: 1890000,
  monthlyRent: 6200,
  equity: 500000,
  monthlyExpenses: 500,
  interestRate: 5,
  mortgageYears: 25,
}
test('explicit equity recalculates loan and funding gap', () => {
  const a = equityQuestion('אם יש לי הון עצמי של 800 אלף שקל', i)
  assert.match(a, /1,090,000/)
  assert.match(a, /145,000/)
  assert.match(a, /מחושב מחדש/)
  assert.notEqual(a, equityQuestion('הון עצמי של 900 אלף', i))
})
test('unrelated question not intercepted', () =>
  assert.equal(equityQuestion('מה הסיכונים?', i), null))
import { personalInputs } from '../src/utils/personalFinance.js'
import {
  advisorMetrics,
  advisorScenarios,
} from '../src/utils/advisorScenarios.js'
test('personal financing feeds the same base and stress calculations', () => {
  const d = personalInputs('הון עצמי של 800 אלף', i)
  assert.equal(d.equity, 800000)
  assert.equal(d.availableCapital, 800000)
  assert.equal(
    advisorScenarios(d).rows[3].cash,
    advisorMetrics(d).full.monthlyCashFlow,
  )
})
test('unknown acquisition costs are not presented as zero', () => {
  const a = equityQuestion('הון עצמי של 800 אלף', i)
  assert.match(a, /טרם הוזנו/)
  assert.match(a, /אין מספיק נתונים לציון התאמה אישי/)
  assert.match(a, /פער מימון/)
})
test('known fees reduce capital before calculating loan', () => {
  const d = personalInputs('הון עצמי של 800 אלף', {
    ...i,
    acquisition: { brokerRate: 2, vatRate: 18 },
  })
  assert.equal(d.equity, 755396)
})
