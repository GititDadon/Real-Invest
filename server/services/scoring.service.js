// Investment score 0-100, using normalized return, debt coverage, and cash-on-cash.

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

function debtCoverageScore(ratio) {
  if (ratio === Infinity) return 100;
  if (ratio <= 0.75) return 0;
  if (ratio < 1) return ((ratio - 0.75) / 0.25) * 50;
  if (ratio < 1.3) return 50 + ((ratio - 1) / 0.3) * 50;
  return 100;
}

export function calculateScore({ capRate, debtCoverageRatio, cashOnCash }) {
  const capRateScore = clamp(((capRate - 2) / 3.5) * 100, 0, 100);
  const coverageScore = debtCoverageScore(debtCoverageRatio);
  const cashOnCashScore = clamp(((cashOnCash + 3) / 7) * 100, 0, 100);

  return Math.round(capRateScore * 0.45 + coverageScore * 0.35 + cashOnCashScore * 0.2);
}
