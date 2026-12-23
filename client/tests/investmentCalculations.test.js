import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  applyDepreciation,
  calculateDebtCoverageScore,
  calculateInvestment,
  calculateMortgagePayment,
  calculateInvestmentScore,
  calculateProjectedInvestment,
  calculateProjectedProfit,
} from '../src/utils/investmentCalculations.js'

test('interest decrease lowers the mortgage payment', () => {
  const baseline = calculateMortgagePayment(500000, 4.5, 25)
  const decreased = calculateMortgagePayment(500000, 3, 25)

  assert.ok(decreased < baseline)
})

test('additional equity increases cash flow by reducing the loan', () => {
  const inputs = {
    purchasePrice: 1000000,
    equity: 500000,
    monthlyRent: 5200,
    monthlyExpenses: 450,
    interestRate: 4.5,
    mortgageYears: 25,
  }

  const baseline = calculateInvestment(inputs)
  const withAdditionalEquity = calculateInvestment({
    ...inputs,
    equity: inputs.equity + 100000,
  })

  assert.equal(withAdditionalEquity.loanAmount, 400000)
  assert.ok(withAdditionalEquity.monthlyCashFlow > baseline.monthlyCashFlow)
  assert.equal(withAdditionalEquity.monthlyMortgagePayment <
    baseline.monthlyMortgagePayment, true)
})

test('depreciation reduces market equity without changing operating score metrics', () => {
  const inputs = {
    purchasePrice: 1000000,
    equity: 500000,
    monthlyRent: 5200,
    monthlyExpenses: 450,
    interestRate: 4.5,
    mortgageYears: 25,
  }

  const baseline = calculateInvestment(inputs)
  const scenario = applyDepreciation(baseline, 10)

  assert.equal(scenario.marketValue, 900000)
  assert.equal(scenario.depreciationAmount, 100000)
  assert.equal(scenario.marketEquity, 400000)
  assert.equal(scenario.loanAmount, baseline.loanAmount)
  assert.equal(scenario.monthlyMortgagePayment, baseline.monthlyMortgagePayment)
  assert.equal(scenario.monthlyCashFlow, baseline.monthlyCashFlow)
  assert.equal(scenario.grossYield, baseline.grossYield)
  assert.ok(scenario.loanToValue > baseline.loanToValue)
  assert.equal(calculateInvestmentScore(scenario), calculateInvestmentScore(baseline))
})

test('Cap Rate and cash-on-cash use the purchase price and down payment', () => {
  const metrics = calculateInvestment({
    purchasePrice: 1000000,
    equity: 500000,
    monthlyRent: 5200,
    monthlyExpenses: 450,
    interestRate: 4.5,
    mortgageYears: 25,
  })

  assert.equal(metrics.totalInvestmentCost, 1000000)
  assert.equal(metrics.investedEquity, 500000)
  assert.equal(metrics.capRate, (4750 * 12 / 1000000) * 100)
  assert.equal(metrics.cashOnCash, (metrics.monthlyCashFlow * 12 / 500000) * 100)
})

test('DSCR normalization follows the defined breakpoints', () => {
  assert.equal(calculateDebtCoverageScore(0.75), 0)
  assert.equal(calculateDebtCoverageScore(1), 50)
  assert.equal(calculateDebtCoverageScore(1.3), 100)
  assert.equal(calculateDebtCoverageScore(Infinity), 100)
})

test('projected profit includes rent, expenses, mortgage payments, and the remaining loan', () => {
  const metrics = calculateInvestment({
    purchasePrice: 1000000,
    equity: 200000,
    monthlyRent: 3000,
    monthlyExpenses: 500,
    interestRate: 0,
    mortgageYears: 10,
  })

  assert.equal(calculateProjectedProfit(metrics, 0, 5), 150000)

  const projection = calculateProjectedInvestment(metrics, 0, 5)
  assert.equal(projection.projectedPropertyValue, 1000000)
  assert.equal(projection.propertyValueChange, 0)
  assert.equal(projection.cumulativeCashFlow, -250000)
  assert.equal(projection.remainingMortgageBalance, 400000)
  assert.equal(projection.equity, 200000)
})

test('projected profit stops deducting mortgage payments after the loan is paid off', () => {
  const metrics = calculateInvestment({
    purchasePrice: 200000,
    equity: 80000,
    monthlyRent: 2000,
    monthlyExpenses: 500,
    interestRate: 0,
    mortgageYears: 10,
  })

  assert.equal(calculateProjectedProfit(metrics, 0, 15), 270000)
})
