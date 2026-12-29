// Amount fields show thousands separators (1,500,000) while typing.
// A text field, so the mouse wheel and arrow keys never change a value.

const KEPT = /[\d.]/

// Digits and one decimal point (up to 2 decimals); anything else is dropped
export function cleanAmount(raw) {
  const kept = String(raw).replace(/[^\d.]/g, '')
  const [whole = '', ...rest] = kept.split('.')
  const int = whole.replace(/^0+(?=\d)/, '')
  if (!kept.includes('.')) return int
  return `${int || '0'}.${rest.join('').slice(0, 2)}`
}

export function groupAmount(clean) {
  const [int, dec] = clean.split('.')
  const grouped = int.replace(/\B(?=(\d{3})+(?!\d))/g, ',')
  return dec === undefined ? grouped : `${grouped}.${dec}`
}

export function parseAmount(clean) {
  return clean === '' ? null : Number(clean)
}

// A value kept as a number or a string ('' for empty), as AmountInput takes it
export function amountValue(value) {
  if (value === '' || value === null || value === undefined) return null
  const number = Number(value)
  return Number.isFinite(number) ? number : null
}

export function formatAmount(value) {
  return Number.isFinite(value)
    ? groupAmount(cleanAmount(value.toFixed(2).replace(/\.?0+$/, '')))
    : ''
}

// How many digits (and decimal points) come before the caret
export function keptBefore(text, caret) {
  return [...text.slice(0, caret)].filter((char) => KEPT.test(char)).length
}

// The caret position after the same number of digits in the formatted text
export function caretAfter(text, count) {
  if (count <= 0) return 0
  let seen = 0
  for (let i = 0; i < text.length; i++) {
    if (KEPT.test(text[i]) && ++seen === count) return i + 1
  }
  return text.length
}
