// Blank means unknown; zero is an explicit user assumption.
export const costFields = [
  ['brokerRate', 'תיווך (% לפני מע״מ)'],
  ['lawyerRate', 'עורך דין (% לפני מע״מ)'],
  ['vatRate', 'מע״מ (%)'],
  ['purchaseTax', 'מס רכישה (₪)'],
  ['appraisal', 'שמאות (₪)'],
  ['renovation', 'שיפוץ (₪)'],
  ['registration', 'רישום ואגרות (₪)'],
  ['financingFees', 'הוצאות מימון חד פעמיות (₪)'],
]
const valid = (v) => v !== '' && v != null && Number.isFinite(+v) && +v >= 0
export function acquisitionCosts(i) {
  const p = +i.purchasePrice,
    c = i.acquisition ?? {}
  if (!Number.isFinite(p) || p <= 0) return null
  const vat = valid(c.vatRate) ? 1 + +c.vatRate / 100 : null
  const rate = (k) =>
    valid(c[k])
      ? +c[k] === 0
        ? 0
        : vat === null
          ? null
          : ((p * +c[k]) / 100) * vat
      : null
  const rows = [
    ['תיווך', rate('brokerRate')],
    ['עורך דין', rate('lawyerRate')],
    ...costFields
      .slice(3)
      .map(([k, label]) => [label, valid(c[k]) ? +c[k] : null]),
  ]
  const known = rows.reduce((s, [, v]) => s + (v ?? 0), 0)
  const complete = rows.every(([, v]) => v !== null)
  const total = p + known
  const equity = valid(i.equity) && +i.equity <= p ? +i.equity + known : null
  return { rows, known, complete, total, equity }
}
