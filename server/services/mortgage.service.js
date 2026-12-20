// Mortgage math (Spitzer / fixed monthly payment). Pure functions.

function toNonNegative(value) {
  return Math.max(0, Number(value) || 0);
}

/** Fixed monthly payment for a loan, by the Spitzer (annuity) formula. */
export function calculateMonthlyPayment(principal, annualInterestRate, years) {
  const amount = toNonNegative(principal);
  const months = toNonNegative(years) * 12;
  const monthlyRate = toNonNegative(annualInterestRate) / 1200;

  if (amount === 0 || months === 0) return 0;
  if (monthlyRate === 0) return amount / months;

  return (amount * monthlyRate) / (1 - (1 + monthlyRate) ** -months);
}

/** Interest paid over the whole loan. */
export function calculateTotalInterest(principal, annualInterestRate, years) {
  const months = toNonNegative(years) * 12;
  const payment = calculateMonthlyPayment(principal, annualInterestRate, years);
  return Math.max(0, payment * months - toNonNegative(principal));
}
