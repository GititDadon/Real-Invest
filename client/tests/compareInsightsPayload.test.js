import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  insightsPayload,
  toInsightsProperty,
} from '../src/utils/compareInsightsPayload.js'

// A property as Compare.jsx builds it for the cards and the table
const compared = {
  id: 12345,
  city: 'חיפה',
  neighborhood: '',
  propertyType: 'דירה',
  rooms: '3',
  sizeSqm: 78,
  price: 1450000,
  isLand: false,
  monthlyRent: 4900,
  rentMissing: false,
  monthlyRentInput: '4900',
  rentSource: 'estimate',
  monthlyExpenses: 0,
  imageUrl: 'https://example.com/a.jpg',
  metrics: { grossYield: 4.06 },
}

test('sends only the fields the insights need', () => {
  assert.deepEqual(toInsightsProperty(compared), {
    id: '12345',
    city: 'חיפה',
    neighborhood: null,
    propertyType: 'דירה',
    rooms: 3,
    area: 78,
    price: 1450000,
    isLand: false,
    monthlyRent: 4900,
    rentSource: 'estimate',
    monthlyExpenses: 0,
  })
})

test('a typed rent is the user\'s, 0 included; an emptied field is the estimate', () => {
  const typed = { ...compared, rentSource: 'user', monthlyRentInput: '0', monthlyRent: 0 }
  assert.equal(toInsightsProperty(typed).rentSource, 'user')
  assert.equal(toInsightsProperty(typed).monthlyRent, 0)

  const emptied = { ...compared, rentSource: 'user', monthlyRentInput: '' }
  assert.equal(toInsightsProperty(emptied).rentSource, 'estimate')
  assert.equal(toInsightsProperty(emptied).monthlyRent, 4900)
})

test('a property with no rent and no estimate sends no rent', () => {
  const plot = { ...compared, isLand: true, rentMissing: true, monthlyRent: 0, monthlyRentInput: '' }
  assert.equal(toInsightsProperty(plot).monthlyRent, null)
  assert.equal(toInsightsProperty(plot).isLand, true)
})

test('numbers out of range or missing are sent as unknown', () => {
  const odd = { ...compared, rooms: 0, sizeSqm: null, price: null, city: '  ', monthlyExpenses: -5 }
  const result = toInsightsProperty(odd)
  assert.equal(result.rooms, null)
  assert.equal(result.area, null)
  assert.equal(result.price, null)
  assert.equal(result.city, 'עיר לא ידועה')
  assert.equal(result.monthlyExpenses, 0)
})

test('keeps the order of the comparison', () => {
  const ids = insightsPayload([compared, { ...compared, id: 'b' }]).map(item => item.id)
  assert.deepEqual(ids, ['12345', 'b'])
})
