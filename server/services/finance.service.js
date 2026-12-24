// Investment metrics from the analysis inputs. Pure functions; values are
// not rounded here (rounding happens once, when results are stored).
import {
  calculateMonthlyPayment,
  calculateTotalInterest,
} from "./mortgage.service.js";

function percent(part, whole) {
  return whole > 0 ? (part / whole) * 100 : 0;
}

/**
 * inputs: purchasePrice, equity, estimatedMonthlyRent, mortgageAmount,
 *         interestRate, mortgageYears, monthlyOperatingExpenses
 */
export function calculateFinancials(inputs) {
  const {
    purchasePrice,
    equity,
    estimatedMonthlyRent: rent,
    mortgageAmount,
    interestRate,
    mortgageYears,
    monthlyOperatingExpenses: expenses = 0,
  } = inputs;

  const monthlyMortgagePayment = calculateMonthlyPayment(mortgageAmount, interestRate, mortgageYears);
  const netMonthlyRent = rent - expenses;
  const monthlyCashFlow = netMonthlyRent - monthlyMortgagePayment;
  const annualCashFlow = monthlyCashFlow * 12;
  const totalInvestmentCost = purchasePrice;
  const investedEquity = equity;

  return {
    grossYield: percent(rent * 12, purchasePrice),
    netYield: percent(netMonthlyRent * 12, purchasePrice),
    capRate: percent(netMonthlyRent * 12, totalInvestmentCost),
    monthlyMortgagePayment,
    monthlyCashFlow,
    annualCashFlow,
    loanToValue: percent(mortgageAmount, purchasePrice),
    // Yearly cash flow as a percentage of the cash the investor put in
    cashOnCash: percent(annualCashFlow, investedEquity),
    totalInterest: calculateTotalInterest(mortgageAmount, interestRate, mortgageYears),
    // How many times the net rent covers the mortgage payment (no loan: fully covered)
    debtCoverageRatio:
      monthlyMortgagePayment > 0 ? netMonthlyRent / monthlyMortgagePayment : Infinity,
  };
}
