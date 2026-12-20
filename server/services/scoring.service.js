// Investment score 0-100. Same formula as the client
// (client/src/utils/investmentCalculations.js), so both show the same score:
//   40% yield     - 6% gross yield or more scores full marks
//   40% cash flow - from -2,000 ₪/month (0) to +2,000 ₪/month (100)
//   20% leverage  - LTV 30% or less scores full marks, 85% or more scores 0

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

export function calculateScore({ grossYield, monthlyCashFlow, loanToValue }) {
  const yieldScore = clamp((grossYield / 6) * 100, 0, 100);
  const cashFlowScore = clamp((monthlyCashFlow + 2000) / 40, 0, 100);
  const leverageScore = clamp(((85 - loanToValue) / 55) * 100, 0, 100);

  return Math.round(yieldScore * 0.4 + cashFlowScore * 0.4 + leverageScore * 0.2);
}
