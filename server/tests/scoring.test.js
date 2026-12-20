import { describe, expect, it } from "vitest";
import { calculateScore } from "../services/scoring.service.js";

describe("calculateScore", () => {
  it("scores the sample analysis 42 (same as the client formula)", () => {
    expect(calculateScore({ grossYield: 3.972, monthlyCashFlow: -1058.32, loanToValue: 68.97 })).toBe(42);
  });

  it("gives 100 to a great deal", () => {
    expect(calculateScore({ grossYield: 7, monthlyCashFlow: 2500, loanToValue: 25 })).toBe(100);
  });

  it("gives 0 to a terrible deal", () => {
    expect(calculateScore({ grossYield: 0, monthlyCashFlow: -3000, loanToValue: 90 })).toBe(0);
  });

  it("weights yield 40%, cash flow 40%, leverage 20%", () => {
    // Only the yield is perfect -> 40
    expect(calculateScore({ grossYield: 6, monthlyCashFlow: -2000, loanToValue: 85 })).toBe(40);
    // Only the cash flow is perfect -> 40
    expect(calculateScore({ grossYield: 0, monthlyCashFlow: 2000, loanToValue: 85 })).toBe(40);
    // Only the leverage is perfect -> 20
    expect(calculateScore({ grossYield: 0, monthlyCashFlow: -2000, loanToValue: 30 })).toBe(20);
  });

  it("always stays between 0 and 100", () => {
    for (const metrics of [
      { grossYield: 50, monthlyCashFlow: 1e6, loanToValue: -10 },
      { grossYield: -50, monthlyCashFlow: -1e6, loanToValue: 500 },
    ]) {
      const score = calculateScore(metrics);
      expect(score).toBeGreaterThanOrEqual(0);
      expect(score).toBeLessThanOrEqual(100);
    }
  });
});
