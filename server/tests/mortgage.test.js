import { describe, expect, it } from "vitest";
import {
  calculateMonthlyPayment,
  calculateTotalInterest,
} from "../services/mortgage.service.js";

describe("calculateMonthlyPayment", () => {
  it("matches the Spitzer payment of the sample analysis (1M, 4.5%, 25y)", () => {
    expect(calculateMonthlyPayment(1_000_000, 4.5, 25)).toBeCloseTo(5558.32, 2);
  });

  it("divides evenly when there is no interest", () => {
    expect(calculateMonthlyPayment(120_000, 0, 10)).toBe(1000);
  });

  it("is 0 without a loan or without a term", () => {
    expect(calculateMonthlyPayment(0, 4.5, 25)).toBe(0);
    expect(calculateMonthlyPayment(1_000_000, 4.5, 0)).toBe(0);
  });

  it("treats invalid values as 0", () => {
    expect(calculateMonthlyPayment(-5, "x", undefined)).toBe(0);
  });

  it("pays more each month for a shorter loan", () => {
    expect(calculateMonthlyPayment(1_000_000, 4.5, 15)).toBeGreaterThan(
      calculateMonthlyPayment(1_000_000, 4.5, 25)
    );
  });
});

describe("calculateTotalInterest", () => {
  it("is all payments minus the loan", () => {
    expect(calculateTotalInterest(1_000_000, 4.5, 25)).toBeCloseTo(5558.3248 * 300 - 1_000_000, 0);
  });

  it("is 0 without interest", () => {
    expect(calculateTotalInterest(120_000, 0, 10)).toBe(0);
  });
});
