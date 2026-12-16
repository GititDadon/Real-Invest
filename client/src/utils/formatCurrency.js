const currencyFormatter = new Intl.NumberFormat('he-IL', {
  style: 'currency',
  currency: 'ILS',
  maximumFractionDigits: 0,
})

export default function formatCurrency(value) {
  return currencyFormatter.format(Number.isFinite(value) ? value : 0)
}