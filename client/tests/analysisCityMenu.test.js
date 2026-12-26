import test from 'node:test'
import assert from 'node:assert/strict'
import { analysisCity, analysisCityMenu } from '../src/utils/analysisDisplay.js'

const regions = [
  { name: 'מחוז ירושלים', cities: ['ירושלים'] },
  { name: 'מחוז תל אביב', cities: ['תל אביב - יפו', 'בני ברק', 'רמת גן'] },
  { name: 'מחוז הדרום', cities: ['באר שבע'] },
]
const inCity = (city) => ({ propertySnapshot: { city } })

test('lists only the cities that have analyses, by district, with counts', () => {
  const menu = analysisCityMenu(
    [inCity('בני ברק'), inCity('רמת גן'), inCity('בני ברק'), inCity('באר שבע')],
    regions,
  )
  assert.deepEqual(menu, [
    { value: '', label: 'כל הערים', count: 4 },
    {
      group: 'מחוז תל אביב',
      options: [
        { value: 'בני ברק', label: 'בני ברק', count: 2 },
        { value: 'רמת גן', label: 'רמת גן', count: 1 },
      ],
    },
    { group: 'מחוז הדרום', options: [{ value: 'באר שבע', label: 'באר שבע', count: 1 }] },
  ])
})

test('matches a Yad2 name written differently from the CBS list', () => {
  const menu = analysisCityMenu([inCity('תל אביב יפו')], regions)
  assert.equal(menu[1].group, 'מחוז תל אביב')
  // The choice keeps the analysis's own name, so the filter finds it
  assert.equal(menu[1].options[0].value, 'תל אביב יפו')
})

test('a city the list does not know goes under "ערים נוספות"; no city is left out', () => {
  const menu = analysisCityMenu([inCity('עיר חדשה'), inCity(''), {}], regions)
  assert.equal(menu[0].count, 3)
  assert.deepEqual(menu.slice(1), [
    { group: 'ערים נוספות', options: [{ value: 'עיר חדשה', label: 'עיר חדשה', count: 1 }] },
  ])
})

test('analysisCity trims and is empty when unknown', () => {
  assert.equal(analysisCity(inCity(' חיפה ')), 'חיפה')
  assert.equal(analysisCity({}), '')
})

test('analysisCardTitle: rooms and city, else the type, else what is known', async () => {
  const { analysisCardTitle } = await import('../src/utils/analysisDisplay.js')
  assert.equal(analysisCardTitle({ propertySnapshot: { rooms: 3, city: 'בני ברק' } }), '3 חדרים בבני ברק')
  assert.equal(analysisCardTitle({ propertySnapshot: { propertyType: 'מגרש', city: 'חריש' } }), 'מגרש בחריש')
  assert.equal(analysisCardTitle({ propertySnapshot: { city: 'חיפה' } }), 'חיפה')
  assert.equal(analysisCardTitle({}), 'נכס')
})

test('analysisWhen: today and yesterday with the time, else the date', async () => {
  const { analysisWhen } = await import('../src/utils/analysisDisplay.js')
  const now = new Date(2026, 11, 26, 22, 0)
  assert.match(analysisWhen({ updatedAt: new Date(2026, 11, 26, 14, 52) }, now), /^היום, 14:52$/)
  assert.match(analysisWhen({ updatedAt: new Date(2026, 11, 25, 20, 53) }, now), /^אתמול, 20:53$/)
  assert.equal(analysisWhen({ createdAt: new Date(2026, 11, 23, 9, 0) }, now), '23.12.2026')
  assert.equal(analysisWhen({}, now), '')
})
