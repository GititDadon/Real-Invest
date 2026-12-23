const clamp = (value, min, max) => Math.min(max, Math.max(min, value))

export function calculateDebtCoverageScore(debtCoverageRatio) {
  if (debtCoverageRatio === Infinity) return 100
  if (debtCoverageRatio <= 0.75) return 0
  if (debtCoverageRatio < 1) {
    return ((debtCoverageRatio - 0.75) / 0.25) * 50
  }
  if (debtCoverageRatio < 1.3) {
    return 50 + ((debtCoverageRatio - 1) / 0.3) * 50
  }
  return 100
}

export function calculateMortgagePayment(
  principal,
  annualInterestRate,
  years
) {
  const amount = Math.max(0, Number(principal) || 0)
  const months = Math.max(0, Number(years) || 0) * 12
  const monthlyRate = Math.max(0, Number(annualInterestRate) || 0) / 1200

  if (amount === 0 || months === 0) return 0
  if (monthlyRate === 0) return amount / months

  return (
    amount *
    monthlyRate /
    (1 - (1 + monthlyRate) ** -months)
  )
}

export function calculateInvestment({
  purchasePrice,
  equity,
  monthlyRent,
  monthlyExpenses,
  interestRate,
  mortgageYears,
}) {
  const price = Math.max(0, Number(purchasePrice) || 0)
  const downPayment = Math.max(0, Number(equity) || 0)
  const rent = Math.max(0, Number(monthlyRent) || 0)
  const expenses = Math.max(0, Number(monthlyExpenses) || 0)
  const rate = Math.max(0, Number(interestRate) || 0)
  const termYears = Math.max(0, Number(mortgageYears) || 0)
  const loanAmount = Math.max(0, price - downPayment)
  const monthlyMortgagePayment = calculateMortgagePayment(
    loanAmount,
    rate,
    termYears
  )
  const monthlyCashFlow = rent - expenses - monthlyMortgagePayment
  const annualNetOperatingIncome = (rent - expenses) * 12
  const totalInvestmentCost = price
  const investedEquity = downPayment

  return {
    purchasePrice: price,
    equity: downPayment,
    totalInvestmentCost,
    investedEquity,
    monthlyRent: rent,
    monthlyExpenses: expenses,
    interestRate: rate,
    mortgageYears: termYears,
    loanAmount,
    monthlyMortgagePayment,
    monthlyCashFlow,
    grossYield: price > 0 ? (rent * 12 / price) * 100 : 0,
    netYield: price > 0 ? ((rent - expenses) * 12 / price) * 100 : 0,
    capRate: totalInvestmentCost > 0
      ? (annualNetOperatingIncome / totalInvestmentCost) * 100
      : 0,
    debtCoverageRatio: monthlyMortgagePayment > 0
      ? (rent - expenses) / monthlyMortgagePayment
      : Infinity,
    cashOnCash: investedEquity > 0
      ? (monthlyCashFlow * 12 / investedEquity) * 100
      : 0,
    loanToValue: price > 0 ? (loanAmount / price) * 100 : 0,
  }
}

export function applyDepreciation(metrics, depreciationPercent) {
  const percentage = clamp(Number(depreciationPercent) || 0, 0, 100)
  const marketValue = metrics.purchasePrice * (1 - percentage / 100)

  return {
    ...metrics,
    purchasePrice: marketValue,
    loanToValue: marketValue > 0
      ? (metrics.loanAmount / marketValue) * 100
      : metrics.loanAmount > 0 ? Infinity : 0,
    marketValue,
    marketEquity: marketValue - metrics.loanAmount,
    depreciationAmount: metrics.purchasePrice - marketValue,
  }
}

export function calculateInvestmentScore(metrics) {
  const capRateScore = clamp((metrics.capRate - 2) / 3.5 * 100, 0, 100)
  const debtCoverageScore = calculateDebtCoverageScore(metrics.debtCoverageRatio)
  const cashOnCashScore = clamp((metrics.cashOnCash + 3) / 7 * 100, 0, 100)

  return Math.round(
    capRateScore * 0.45 +
    debtCoverageScore * 0.35 +
    cashOnCashScore * 0.2
  )
}

export function projectPropertyValue(purchasePrice, annualGrowthRate, years) {
  const price = Math.max(0, Number(purchasePrice) || 0)
  const growthRate = Number(annualGrowthRate) || 0
  const duration = Math.max(0, Number(years) || 0)

  return price * (1 + growthRate / 100) ** duration
}

export function calculateProjectedInvestment(metrics, annualGrowthRate, years) {
  const purchasePrice = Math.max(0, Number(metrics.purchasePrice) || 0)
  const equity = Math.max(0, Number(metrics.equity) || 0)
  const loanAmount = Math.max(0, Number(metrics.loanAmount) || 0)
  const monthlyRent = Math.max(0, Number(metrics.monthlyRent) || 0)
  const monthlyExpenses = Math.max(0, Number(metrics.monthlyExpenses) || 0)
  const monthlyMortgagePayment = Math.max(
    0,
    Number(metrics.monthlyMortgagePayment) || 0
  )
  const monthlyInterestRate = Math.max(0, Number(metrics.interestRate) || 0) / 1200
  const mortgageTermMonths = Math.max(
    0,
    Math.round((Number(metrics.mortgageYears) || 0) * 12)
  )
  const holdingYears = Math.max(0, Number(years) || 0)
  const holdingMonths = Math.round(holdingYears * 12)
  const mortgagePaymentMonths = Math.min(holdingMonths, mortgageTermMonths)

  let remainingMortgageBalance = loanAmount
  if (mortgageTermMonths > 0 && mortgagePaymentMonths >= mortgageTermMonths) {
    remainingMortgageBalance = 0
  } else if (monthlyInterestRate === 0) {
    remainingMortgageBalance = Math.max(
      0,
      loanAmount - monthlyMortgagePayment * mortgagePaymentMonths
    )
  } else if (mortgagePaymentMonths > 0) {
    const balanceGrowth = (1 + monthlyInterestRate) ** mortgagePaymentMonths
    remainingMortgageBalance = Math.max(
      0,
      loanAmount * balanceGrowth -
        monthlyMortgagePayment * ((balanceGrowth - 1) / monthlyInterestRate)
    )
  }

  const projectedPropertyValue = projectPropertyValue(
    purchasePrice,
    annualGrowthRate,
    holdingYears
  )
  const propertyValueChange = projectedPropertyValue - purchasePrice
  const cumulativeCashFlow =
    (monthlyRent - monthlyExpenses) * holdingMonths -
    monthlyMortgagePayment * mortgagePaymentMonths
  const netProfit =
    projectedPropertyValue -
    remainingMortgageBalance -
    equity +
    cumulativeCashFlow

  return {
    projectedPropertyValue,
    propertyValueChange,
    cumulativeCashFlow,
    remainingMortgageBalance,
    equity,
    netProfit,
  }
}

export function calculateProjectedProfit(metrics, annualGrowthRate, years) {
  return calculateProjectedInvestment(metrics, annualGrowthRate, years).netProfit
}
