import { calculateInvestment } from './investmentCalculations.js'
const valid = (v) =>
  v !== '' && v != null && Number.isFinite(Number(v)) && Number(v) >= 0
export function advisorMetrics(i) {
  if (!valid(i.purchasePrice) || +i.purchasePrice <= 0 || !valid(i.monthlyRent))
    return null
  const grossYield = (+i.monthlyRent * 1200) / +i.purchasePrice
  const complete =
    ['equity', 'monthlyExpenses', 'interestRate', 'mortgageYears'].every((k) =>
      valid(i[k]),
    ) &&
    +i.equity <= +i.purchasePrice &&
    Number.isInteger(+i.mortgageYears) &&
    +i.mortgageYears >= 1 &&
    +i.mortgageYears <= 50 &&
    +i.interestRate <= 100
  return { grossYield, full: complete ? calculateInvestment(i) : null }
}
export function advisorScenarios(i) {
  const base = advisorMetrics(i)?.full
  if (!base) return null
  const rent = +i.monthlyRent,
    price = +i.purchasePrice
  const flow = (changes) =>
    calculateInvestment({ ...i, ...changes }).monthlyCashFlow
  const rows = [
    {
      name: 'עליית ריבית',
      assumption: 'תוספת 2 נקודות אחוז לכל ההלוואה',
      cash: flow({ interestRate: +i.interestRate + 2 }),
    },
    {
      name: 'חודשיים ללא שוכר',
      assumption: '10 חודשי שכירות בשנה',
      cash: flow({ monthlyRent: (rent * 10) / 12 }),
    },
    {
      name: 'תרחיש מלחמה',
      assumption: '3 חודשים ללא שוכר וירידה של 10% בשכירות ביתר השנה',
      cash: flow({ monthlyRent: (rent * 0.9 * 9) / 12 }),
    },
    {
      name: 'ירידת שווי',
      assumption: 'ירידה של 10% בשווי הנכס, ללא שינוי בשכירות',
      cash: base.monthlyCashFlow,
      value: price * 0.9,
      equityAfter: price * 0.9 - base.loanAmount,
    },
  ]
  const passed = rows.filter(
    (r) => r.cash >= 0 && (r.equityAfter == null || r.equityAfter >= 0),
  ).length
  return { rows, passed, score: Math.round((passed / rows.length) * 100) }
}
