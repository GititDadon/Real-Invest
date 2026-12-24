import { acquisitionCosts } from './acquisitionCosts.js'
import { advisorMetrics, advisorScenarios } from './advisorScenarios.js'
import { calculateMortgagePayment } from './investmentCalculations.js'
const clamp = (n) => Math.max(0, Math.min(100, n))
export function decision(inputs, target = 4.5) {
  const metrics = advisorMetrics(inputs)
  if (!metrics || !Number.isFinite(metrics.grossYield)) return null
  const price = +inputs.purchasePrice,
    rent = +inputs.monthlyRent
  const targetPrice = target > 0 ? (rent * 1200) / target : null
  const full = metrics.full,
    stress = advisorScenarios(inputs)
  const costs = acquisitionCosts(inputs)
  const netYield =
    full && costs?.complete
      ? ((rent - full.monthlyExpenses) * 1200) / costs.total
      : null
  const cashOnCash =
    full && costs?.complete && costs.equity > 0
      ? (full.monthlyCashFlow * 1200) / costs.equity
      : null
  const parts = [
    {
      label: 'תשואה ברוטו מול היעד',
      weight: inputs.riskTolerance === 'low' ? 15 : 25,
      value: target > 0 ? clamp((metrics.grossYield / target) * 100) : null,
    },
    {
      label: 'תזרים ביחס לשכירות',
      weight: 25,
      value:
        full && rent > 0
          ? clamp(50 + (50 * full.monthlyCashFlow) / rent)
          : null,
    },
    { label: 'מחיר מול עסקאות דומות', weight: 15, value: null },
    {
      label: 'התאמה להון זמין בתרחיש מימון 50%',
      weight: 15,
      value:
        costs?.complete &&
        inputs.availableCapital != null &&
        Number.isFinite(+inputs.availableCapital) &&
        +inputs.availableCapital >= 0
          ? clamp(
              (+inputs.availableCapital / (price * 0.5 + costs.known)) * 100,
            )
          : null,
    },
    {
      label: 'עמידות בתרחישים',
      weight: inputs.riskTolerance === 'low' ? 30 : 20,
      value: stress?.score ?? null,
    },
  ]
  const known = parts.filter((p) => p.value !== null),
    coverage = known.reduce((s, p) => s + p.weight, 0)
  const score = coverage
    ? Math.round(known.reduce((s, p) => s + p.value * p.weight, 0) / coverage)
    : null
  const factor = full
    ? calculateMortgagePayment(1, +inputs.interestRate, +inputs.mortgageYears)
    : 0
  const available = full ? rent - full.monthlyExpenses : null
  const maxLoan =
    full && factor > 0 && available >= 0 ? available / factor : null
  return {
    costs,
    netYield,
    cashOnCash,
    score,
    coverage,
    parts,
    targetPrice,
    breakEven: full ? full.monthlyExpenses + full.monthlyMortgagePayment : null,
    annualGap: full ? Math.max(0, -full.monthlyCashFlow) * 12 : null,
    maxPrice: maxLoan === null ? null : +inputs.equity + maxLoan,
    extraEquity:
      maxLoan === null ? null : Math.max(0, full.loanAmount - maxLoan),
    stress,
    metrics,
  }
}
