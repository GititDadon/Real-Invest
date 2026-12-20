import { describe, expect, it } from "vitest";
import { calculateRiskLevel } from "../services/risk.service.js";

const safe = { monthlyCashFlow: 500, loanToValue: 50, debtCoverageRatio: 1.5 };

describe("calculateRiskLevel", () => {
  it("the sample analysis is medium (negative cash flow, LTV 69%, coverage 0.81)", () => {
    expect(
      calculateRiskLevel({ monthlyCashFlow: -1058, loanToValue: 68.97, debtCoverageRatio: 0.81 })
    ).toBe("medium");
  });

  it("low: positive cash flow, LTV up to 60%, coverage of 120% or more", () => {
    expect(calculateRiskLevel(safe)).toBe("low");
    expect(calculateRiskLevel({ ...safe, loanToValue: 60, debtCoverageRatio: 1.2 })).toBe("low");
    expect(calculateRiskLevel({ ...safe, loanToValue: 0, debtCoverageRatio: Infinity })).toBe("low");
  });

  it.each([
    ["negative cash flow", { monthlyCashFlow: -1 }],
    ["LTV above 60%", { loanToValue: 60.01 }],
    ["coverage below 120%", { debtCoverageRatio: 1.19 }],
  ])("medium: %s", (_, change) => {
    expect(calculateRiskLevel({ ...safe, ...change })).toBe("medium");
  });

  it.each([
    ["negative cash flow and LTV above 75%", { monthlyCashFlow: -1, loanToValue: 75.01 }],
    ["coverage below 80%", { debtCoverageRatio: 0.79 }],
  ])("high: %s", (_, change) => {
    expect(calculateRiskLevel({ ...safe, ...change })).toBe("high");
  });

  it("LTV above 75% alone (positive cash flow, good coverage) is medium, not high", () => {
    expect(calculateRiskLevel({ ...safe, loanToValue: 80 })).toBe("medium");
  });
});
