import { calculateProjectedInvestment, calculateMortgagePayment } from './investmentCalculations.js'
import { advisorMetrics } from './advisorScenarios.js'
import { acquisitionCosts } from './acquisitionCosts.js'
import { decision } from './decision.js'

const weights = {
  rental_income: [30, 30, 10, 15, 15],
  value_appreciation: [0, 20, 40, 20, 20],
  both: [20, 20, 25, 15, 20],
}
export const goals = {
  rental_income: 'הכנסה משכירות',
  value_appreciation: 'עליית ערך',
  both: 'שכירות ועליית ערך',
}
const clamp = n => Math.max(0, Math.min(100, n))
const amount = n => Number.isFinite(n) && n >= 0

export function householdSurplus(profile) {
  return amount(profile.monthlyIncome) && amount(profile.monthlyExpenses)
    ? profile.monthlyIncome - profile.monthlyExpenses : null
}

// A plot has no residential rent or vacancy scenarios. Its carrying costs
// must be supplied separately, never copied from the apartment defaults.
export function advisorDecision(inputs, target, plot) {
  if (!plot && +inputs.monthlyRent !== 0) return decision(inputs, target)
  const data = plot ? { ...inputs, monthlyRent: 0 } : inputs
  const metrics = advisorMetrics(data)
  if (!metrics) return null
  const m = metrics.full
  return {
    metrics, costs: acquisitionCosts(data), stress: null, targetPrice: 0,
    annualGap: m ? -m.monthlyCashFlow * 12 : null,
    breakEven: m ? -m.monthlyCashFlow : null,
  }
}

export function projection(result, years, growth) {
  const m = result?.metrics.full
  if (!m || !Number.isInteger(years) || years < 1 || years > 50 ||
      !Number.isFinite(growth) || growth < -100) return null
  const { known, equity, rows } = result.costs
  const projected = calculateProjectedInvestment(m, growth, years)
  const profit = projected.netProfit - known
  if (!Number.isFinite(profit)) return null
  // A later surplus must not erase contributions made during the loan term.
  const loanMonths = 12 * Math.min(years, m.mortgageYears)
  const laterMonths = years * 12 - loanMonths
  const contributions = loanMonths * Math.max(0, -m.monthlyCashFlow) +
    laterMonths * Math.max(0, m.monthlyExpenses - m.monthlyRent)
  const invested = equity + contributions
  return {
    ...projected, profit, years, growth, contributions, invested,
    totalReturn: result.costs.complete && invested > 0 ? profit * 100 / invested : null,
    missingCosts: rows.filter(([, value]) => value === null).map(([label]) => label),
    breakEvenPrice: projected.remainingMortgageBalance + equity - projected.cumulativeCashFlow,
  }
}

export function personalFit(result, profile, target, availableCapital) {
  const goal = profile.investmentGoal
  if (!result || !Object.hasOwn(weights, goal)) return null
  const w = [...weights[goal]]
  const shift = profile.riskTolerance === 'low' ? 10 : profile.riskTolerance === 'high' ? -5 : 0
  w[goal === 'rental_income' ? 0 : 2] -= shift
  w[4] += shift
  const { metrics, costs } = result
  const m = metrics.full
  const base = projection(result, profile.investmentYears, 0)
  const capital = availableCapital ?? profile.equity
  const surplus = householdSurplus(profile)
  const values = [target > 0 ? clamp(100 * metrics.grossYield / target) : null, null, null, null, null]
  if (m) {
    // Cash flow measures household capacity only, never rewards extra rent.
    if (surplus !== null) {
      const gap = Math.max(0, -m.monthlyCashFlow)
      values[1] = surplus < gap ? 0 : gap === 0 ? 100 : 100 * (1 - gap / surplus)
    }
    if (base && costs.complete) {
      // Exclude gross receipts already scored in the yield component.
      const residual = base.profit - (w[0] ? m.monthlyRent * 12 * base.years : 0)
      values[2] = clamp(100 + 100 * residual / (0.1 * m.purchasePrice))
    }
    if (costs.complete && amount(capital) && costs.equity > 0)
      values[3] = clamp(100 * capital / costs.equity)
    // Use the exact property tests shown in the overview, including a zero.
    // With no rent only the collateral and financing shocks apply.
    if (result.stress) {
      values[4] = result.stress.score
    } else if (m.monthlyRent === 0) {
      const checks = [m.loanAmount <= 0.9 * m.purchasePrice]
      if (m.loanAmount > 0 && surplus !== null) {
        const payment = calculateMortgagePayment(m.loanAmount, m.interestRate + 2, m.mortgageYears)
        checks.push(payment + m.monthlyExpenses <= surplus)
      }
      if (!m.loanAmount || surplus !== null)
        values[4] = 100 * checks.filter(Boolean).length / checks.length
    }
  }
  const labels = ['שכירות מול היעד', 'יכולת משק הבית לכסות גירעון', 'רווחיות בשווי קבוע', 'כיסוי ההון הנדרש', result.stress ? 'עמידות הנכס בתרחישים' : 'עמידות במימון ובירידת שווי']
  const parts = labels.map((label, i) => ({ label, weight: w[i], value: values[i] })).filter(p => p.weight)
  const known = parts.filter(p => Number.isFinite(p.value))
  const coverage = known.reduce((sum, p) => sum + p.weight, 0)
  const score = m && coverage >= 50 && known.length >= 2
    ? Math.round(known.reduce((sum, p) => sum + p.weight * p.value, 0) / coverage) : null
  return { parts, score, coverage, base }
}
