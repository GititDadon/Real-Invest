import test from 'node:test'
import assert from 'node:assert/strict'
import { advisorAnswer } from '../src/utils/advisor.js'
const inputs = {
  purchasePrice: 550000,
  monthlyRent: 2190,
  equity: 550000,
  monthlyExpenses: 450,
  interestRate: 4.5,
  mortgageYears: 25,
}
test('gross yield uses actual inputs', () =>
  assert.match(advisorAnswer('yield', inputs), /4\.78%/))
test('missing rent stays unknown', () =>
  assert.match(
    advisorAnswer('overview', { ...inputs, monthlyRent: '' }),
    /אין נתון/,
  ))
test('invalid financing is rejected', () =>
  assert.match(
    advisorAnswer('overview', { ...inputs, equity: 600000 }),
    /הנחות מימון/,
  ))
test('positive flow is not a guarantee', () =>
  assert.match(advisorAnswer('overview', inputs), /אין בכך קביעה/))

import { advisorInputs, localTopic } from '../src/utils/advisor.js'
import {
  isResidential,
  normalizeListings,
} from '../src/components/dashboard/listings.js'
import { advisorMetrics } from '../src/utils/advisorScenarios.js'
test('no synthetic rent, equity or household expenses in the advisor', () => {
  const deal = {
    ...inputs,
    rentSource: 'estimate',
    rentEstimate: { method: 'national' },
  }
  const missing = advisorInputs({ ...deal, monthlyRent: '' }, { equity: null })
  assert.equal(missing.monthlyRent, '')
  assert.equal(missing.equity, '')
  assert.equal(advisorMetrics(missing), null)
  const actual = advisorInputs(
    { ...deal, rentEstimate: { method: 'comparables' } },
    { equity: 200000, monthlyExpenses: 8000 },
  )
  assert.equal(actual.equity, 200000)
  assert.equal(actual.monthlyExpenses, 450)
  assert.equal(actual.monthlyRent, 2190)
  assert.equal(advisorInputs(deal, { equity: 200000 }, 0).equity, 0)
})
test('plots do not get housing metrics or an advisor', () => {
  for (const type of ['מגרש', 'קרקע חקלאית', 'land', 'building plot']) {
    const [item] = normalizeListings([
      {
        ad_id: 'plot',
        price: 500000,
        property_type: type,
        rooms: 3,
        city: 'חיפה',
      },
    ])
    assert.equal(isResidential(item), false)
    assert.equal(item.rentEstimate, null)
  }
  assert.equal(isResidential({ type: "בית פרטי/ קוטג'" }), true)
  assert.equal(isResidential({}), false)
})
test('local question variants avoid AI', () => {
  assert.equal(localTopic('מה התשואה?'), 'yield')
  assert.equal(localTopic('מה הסיכונים?'), 'risk')
  assert.equal(localTopic('כמה הון עצמי נדרש?'), 'equity')
  assert.equal(localTopic('מה חשוב לבדוק בטאבו?'), null)
})

import {
  investmentBrief,
  rentConfidence,
  stressAdvice,
} from '../src/utils/advisor.js'
import { decision } from '../src/utils/decision.js'
test('Rosh HaAyin retains the dashboard estimate and discloses its circular basis', () => {
  const [property] = normalizeListings([
    {
      ad_id: 'qa',
      city: 'ראש העין',
      price: 2390000,
      property_type: 'דירה',
      rooms: 4,
    },
  ])
  const i = advisorInputs(
    {
      ...inputs,
      purchasePrice: property.price,
      monthlyRent: property.rent,
      rentEstimate: property.rentEstimate,
      rentSource: property.rentSource,
    },
    { equity: 850000 },
  )
  assert.equal(i.monthlyRent, 4919)
  const d = decision(i)
  assert.equal(d.metrics.grossYield.toFixed(2), '2.47')
  assert.match(rentConfidence(i), /אמינות נמוכה.*מחוז מרכז/)
  assert.equal(investmentBrief(d, i, {}, 4.5).ceiling, 1311733)
  assert.equal(investmentBrief(d, i, {}, 4.5).weak, true)
  assert.doesNotMatch(rentConfidence({ ...i, rentSource: 'user' }), /מחוז/)
})
test('budget, disposable income, risk preference and stress losses inform the local brief', () => {
  const i = { ...inputs, equity: 210000, riskTolerance: 'low' }
  const d = decision(i)
  const brief = investmentBrief(
    d,
    i,
    {
      budget: 500000,
      monthlyIncome: 12000,
      monthlyExpenses: 11000,
      riskTolerance: 'low',
    },
    4.5,
  )
  assert.match(brief.reason, /50,000/)
  assert.match(brief.fit, /יתרה חודשית/)
  assert.ok(brief.insights.length > 1)
  assert.equal(brief.insights.join('. '), brief.reason)
  assert.ok(brief.insights.some(note => note.includes('מתוך 4 תרחישים')))
  assert.equal(d.parts.at(-1).weight, 30)
  assert.equal(
    d.parts.reduce((s, p) => s + p.weight, 0),
    100,
  )
  assert.match(stressAdvice({ cash: -1000 }, 100), /12,000/)
  assert.match(stressAdvice({ equityAfter: -20000 }, 100), /20,000/)
  assert.doesNotMatch(investmentBrief(d, i, {}, 4.5).fit, /יתרה חודשית/)
})

import { flowComparison, missingProfile } from '../src/utils/advisor.js'
test('cash flow comparison identifies local overrides and absent equity', () => {
  const base = advisorMetrics(inputs).full
  assert.match(flowComparison(inputs, inputs, base), /התזרים לא השתנה/)
  const changed = { ...inputs, monthlyRent: inputs.monthlyRent + 500 }
  assert.match(
    flowComparison(inputs, changed, advisorMetrics(changed).full),
    /גבוה.*500.*שכירות/,
  )
  assert.match(
    flowComparison({ ...inputs, equity: null }, { ...inputs, equity: '' }, null),
    /חסר הון עצמי/,
  )
})
test('theoretical yield ceiling and discount always use the asking price', () => {
  const data = { ...inputs, purchasePrice: 2390000, monthlyRent: 4919 }
  assert.match(
    investmentBrief(decision(data), data, {}, 4.5).actions[0],
    /45\.1%/,
  )
  assert.match(investmentBrief(decision(data, 2), data, {}, 2).actions[0], /0%/)
  assert.ok(!missingProfile({ equity: 0 }).includes('הון עצמי'))
  assert.deepEqual(
    missingProfile({
      investmentYears: 5,
      equity: 100,
      budget: 200,
      monthlyIncome: 100,
      monthlyExpenses: 50,
      investmentGoal: 'both',
      riskTolerance: 'low',
    }),
    [],
  )
})

test('overview keeps budget warnings once and standalone profile answers retain them', () => {
  const profile = { budget: 500000, monthlyIncome: 30000, monthlyExpenses: 0 }
  const brief = investmentBrief(decision(inputs), inputs, profile, 4.5)
  assert.match(brief.reason, /50,000/)
  assert.doesNotMatch(brief.highlights, /50,000/)
  assert.match(brief.highlights, /יתרה חודשית/)
  assert.match(brief.fit, /50,000/)
  assert.equal(investmentBrief(decision(inputs), inputs, {}, 4.5).highlights, '')
})
