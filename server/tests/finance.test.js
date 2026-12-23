import { describe, expect, it } from "vitest";
import { calculateResults, resolveInputs } from "../services/analysis.service.js";
import { calculateFinancials } from "../services/finance.service.js";

// The sample analysis from data/db.json
const sample = {
  purchasePrice: 1_450_000,
  equity: 450_000,
  estimatedMonthlyRent: 4800,
  mortgageAmount: 1_000_000,
  interestRate: 4.5,
  mortgageYears: 25,
  monthlyOperatingExpenses: 300,
};

describe("calculateFinancials", () => {
  it("computes the metrics of the sample analysis", () => {
    const metrics = calculateFinancials(sample);

    expect(metrics.grossYield).toBeCloseTo(3.97, 2);
    expect(metrics.netYield).toBeCloseTo(3.72, 2);
    expect(metrics.capRate).toBeCloseTo(3.72, 2);
    expect(metrics.monthlyCashFlow).toBeCloseTo(-1058.32, 1);
    expect(metrics.annualCashFlow).toBeCloseTo(-12699.9, 0);
    expect(metrics.loanToValue).toBeCloseTo(68.97, 2);
    expect(metrics.cashOnCash).toBeCloseTo(-2.82, 2);
    expect(metrics.debtCoverageRatio).toBeCloseTo(0.81, 2);
  });

  it("an all-cash purchase: no mortgage, full debt coverage", () => {
    const metrics = calculateFinancials({ ...sample, equity: 1_450_000, mortgageAmount: 0 });

    expect(metrics.monthlyMortgagePayment).toBe(0);
    expect(metrics.monthlyCashFlow).toBe(4500);
    expect(metrics.loanToValue).toBe(0);
    expect(metrics.debtCoverageRatio).toBe(Infinity);
  });

  it("cash-on-cash is 0 without equity (no division by zero)", () => {
    expect(calculateFinancials({ ...sample, equity: 0 }).cashOnCash).toBe(0);
  });
});

describe("calculateResults", () => {
  it("rounds money to shekels and percentages to 2 decimals", () => {
    expect(calculateResults(sample)).toEqual({
      grossYield: 3.97,
      netYield: 3.72,
      capRate: 3.72,
      monthlyMortgagePayment: 5558,
      monthlyCashFlow: -1058,
      annualCashFlow: -12700,
      loanToValue: 68.97,
      cashOnCash: -2.82,
      totalInterest: 667497,
      score: 27,
      riskLevel: "medium",
    });
  });
});

describe("resolveInputs", () => {
  const { purchasePrice, mortgageAmount, ...entered } = sample;

  it("takes the price from the listing and the mortgage as price - equity", () => {
    const inputs = resolveInputs(entered, 1_450_000);
    expect(inputs.purchasePrice).toBe(1_450_000);
    expect(inputs.mortgageAmount).toBe(1_000_000);
  });

  it("uses the purchase price and equity as the investment basis", () => {
    const metrics = calculateFinancials(sample);

    expect(metrics.capRate).toBeCloseTo((4500 * 12) / 1_450_000 * 100, 5);
    expect(metrics.cashOnCash).toBeCloseTo((-1058.32 * 12) / 450_000 * 100, 2);
  });

  it("an entered price wins over the listing price", () => {
    expect(resolveInputs({ ...entered, purchasePrice: 1_300_000 }, 1_450_000).purchasePrice).toBe(1_300_000);
  });

  it("uses database property defaults when rent and expenses are omitted", () => {
    const { monthlyOperatingExpenses, ...withoutExpenses } = entered;
    const { estimatedMonthlyRent, ...withoutRent } = withoutExpenses;
    const inputs = resolveInputs(withoutRent, 1_450_000, {
      estimatedMonthlyRent: 5200,
      monthlyOperatingExpenses: 450,
    });
    expect(inputs.estimatedMonthlyRent).toBe(5200);
    expect(inputs.monthlyOperatingExpenses).toBe(450);
  });

  it.each([
    ["no price anywhere", entered, null, "inputs.purchasePrice"],
    ["equity above the price", { ...entered, equity: 2_000_000 }, 1_450_000, "inputs.equity"],
    ["mortgage above the price", { ...entered, mortgageAmount: 1_500_000 }, 1_450_000, "inputs.mortgageAmount"],
  ])("rejects %s", (_, inputs, listingPrice, path) => {
    expect(() => resolveInputs(inputs, listingPrice)).toThrow(
      expect.objectContaining({ statusCode: 400, details: [expect.objectContaining({ path })] })
    );
  });
});
