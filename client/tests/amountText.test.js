import test from 'node:test'
import assert from 'node:assert/strict'
import {
  amountValue,
  caretAfter,
  cleanAmount,
  formatAmount,
  groupAmount,
  keptBefore,
  parseAmount,
} from '../src/components/common/amountText.js'

// What the field shows and saves after the user types or pastes `raw`
const typed = (raw) => {
  const clean = cleanAmount(raw)
  return { text: groupAmount(clean), value: parseAmount(clean) }
}

test('amounts are shown with thousands separators', () => {
  assert.equal(formatAmount(1500000), '1,500,000')
  assert.equal(formatAmount(450000), '450,000')
  assert.equal(formatAmount(999), '999')
  assert.equal(formatAmount(1000000000), '1,000,000,000')
  assert.equal(formatAmount(0), '0')
  assert.equal(formatAmount(1500.5), '1,500.5')
  assert.equal(formatAmount(null), '')
  assert.equal(formatAmount(NaN), '')
})

test('typing keeps digits only, so the value is always a number or empty', () => {
  assert.deepEqual(typed('1500000'), { text: '1,500,000', value: 1500000 })
  assert.deepEqual(typed('1,500,0001'), { text: '15,000,001', value: 15000001 })
  assert.deepEqual(typed('₪ 450,000'), { text: '450,000', value: 450000 })
  assert.deepEqual(typed('-500'), { text: '500', value: 500 })
  assert.deepEqual(typed('abc'), { text: '', value: null })
  assert.deepEqual(typed(''), { text: '', value: null })
  assert.deepEqual(typed('0'), { text: '0', value: 0 })
  assert.deepEqual(typed('007'), { text: '7', value: 7 })
})

test('a decimal point can be typed, with up to two decimals', () => {
  assert.deepEqual(typed('1500.'), { text: '1,500.', value: 1500 })
  assert.deepEqual(typed('1500.256'), { text: '1,500.25', value: 1500.25 })
  assert.deepEqual(typed('.5'), { text: '0.5', value: 0.5 })
  assert.deepEqual(typed('1.2.3'), { text: '1.23', value: 1.23 })
})

test('the caret stays after the same digit when separators move', () => {
  // "1,500,00|0" -> the user types 7 before the last zero
  const raw = '1,500,0070'
  const count = keptBefore(raw, 9)
  const { text } = typed(raw)
  assert.equal(text, '15,000,070')
  assert.equal(text.slice(0, caretAfter(text, count)), '15,000,07')

  // deleting the first digit of "1,500,000" leaves "500,000", caret at the start
  assert.equal(caretAfter('500,000', keptBefore(',500,000', 0)), 0)
  // typing at the end keeps the caret at the end
  assert.equal(caretAfter('45,000', keptBefore('4500' + '0', 5)), 6)
})

test('a value kept as a number or a string becomes what the field takes', () => {
  assert.equal(amountValue(''), null)
  assert.equal(amountValue(null), null)
  assert.equal(amountValue(undefined), null)
  assert.equal(amountValue('4917'), 4917)
  assert.equal(amountValue(0), 0)
  assert.equal(amountValue('0'), 0)
  assert.equal(amountValue('abc'), null)
})
