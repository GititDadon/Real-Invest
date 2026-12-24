// Risk level of an investment (approved rule):
//   high   - negative cash flow AND LTV above 75%,
//            or the net rent covers less than 80% of the mortgage payment
//   medium - negative cash flow, or LTV above 60%,
//            or the net rent covers less than 120% of the mortgage payment
//   low    - everything else

export const RISK_THRESHOLDS = Object.freeze({
  highLoanToValue: 75,
  mediumLoanToValue: 60,
  highDebtCoverage: 0.8,
  mediumDebtCoverage: 1.2,
});

export function calculateRiskLevel({ monthlyCashFlow, loanToValue, debtCoverageRatio }) {
  const t = RISK_THRESHOLDS;
  const negativeCashFlow = monthlyCashFlow < 0;

  if (
    (negativeCashFlow && loanToValue > t.highLoanToValue) ||
    debtCoverageRatio < t.highDebtCoverage
  ) {
    return "high";
  }

  if (
    negativeCashFlow ||
    loanToValue > t.mediumLoanToValue ||
    debtCoverageRatio < t.mediumDebtCoverage
  ) {
    return "medium";
  }

  return "low";
}
