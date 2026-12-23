import { describe, expect, it } from "vitest";
import { calculateScore } from "../services/scoring.service.js";

describe("calculateScore", () => {
  it("scores the sample analysis using normalized metrics", () => {
    expect(calculateScore({
      capRate: 3.72,
      debtCoverageRatio: 0.81,
      cashOnCash: -2.82,
    })).toBe(27);
  });

  it("gives 100 to a great deal", () => {
    expect(calculateScore({ capRate: 5.5, debtCoverageRatio: 1.3, cashOnCash: 4 })).toBe(100);
  });

  it("gives 0 to a terrible deal", () => {
    expect(calculateScore({ capRate: 0, debtCoverageRatio: 0.75, cashOnCash: -3 })).toBe(0);
  });

  it("weights Cap Rate 45%, DSCR 35%, and cash-on-cash 20%", () => {
    expect(calculateScore({ capRate: 5.5, debtCoverageRatio: 0.75, cashOnCash: -3 })).toBe(45);
    expect(calculateScore({ capRate: 2, debtCoverageRatio: 1.3, cashOnCash: -3 })).toBe(35);
    expect(calculateScore({ capRate: 2, debtCoverageRatio: 0.75, cashOnCash: 4 })).toBe(20);
  });

  it("awards full DSCR points when there is no mortgage", () => {
    expect(calculateScore({ capRate: 2, debtCoverageRatio: Infinity, cashOnCash: -3 })).toBe(35);
  });

  it("always stays between 0 and 100", () => {
    for (const metrics of [
      { capRate: 50, debtCoverageRatio: Infinity, cashOnCash: 1e6 },
      { capRate: -50, debtCoverageRatio: -10, cashOnCash: -1e6 },
    ]) {
      const score = calculateScore(metrics);
      expect(score).toBeGreaterThanOrEqual(0);
      expect(score).toBeLessThanOrEqual(100);
    }
  });
});
