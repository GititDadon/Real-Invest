const clamp = (value, min, max) => Math.min(max, Math.max(min, value))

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
  const loanAmount = Math.max(0, price - downPayment)
  const monthlyMortgagePayment = calculateMortgagePayment(
    loanAmount,
    interestRate,
    mortgageYears
  )
  const monthlyCashFlow = rent - expenses - monthlyMortgagePayment

  return {
    purchasePrice: price,
    equity: downPayment,
    monthlyRent: rent,
    monthlyExpenses: expenses,
    loanAmount,
    monthlyMortgagePayment,
    monthlyCashFlow,
    grossYield: price > 0 ? (rent * 12 / price) * 100 : 0,
    netYield: price > 0 ? ((rent - expenses) * 12 / price) * 100 : 0,
    loanToValue: price > 0 ? (loanAmount / price) * 100 : 0,
  }
}

export function calculateInvestmentScore(metrics) {
  const yieldScore = clamp(metrics.grossYield / 6 * 100, 0, 100)
  const cashFlowScore = clamp((metrics.monthlyCashFlow + 2000) / 40, 0, 100)
  const leverageScore = clamp((85 - metrics.loanToValue) / 55 * 100, 0, 100)

  return Math.round(
    yieldScore * 0.4 +
    cashFlowScore * 0.4 +
    leverageScore * 0.2
  )
}

export function projectPropertyValue(purchasePrice, annualGrowthRate, years) {
  const price = Math.max(0, Number(purchasePrice) || 0)
  const growthRate = Number(annualGrowthRate) || 0
  const duration = Math.max(0, Number(years) || 0)

  return price * (1 + growthRate / 100) ** duration
}
