import { test } from 'node:test'
import assert from 'node:assert/strict'
import { parseLocalQuery, marketPlaces } from '../src/components/dashboard/localQuery.js'
import { metric, normalizeListings, searchListings } from '../src/components/dashboard/listings.js'
import { cachedMarketGet, loadMarket } from '../src/components/dashboard/market.js'

const signal = new AbortController().signal
const sale = (city, rooms = 3) => ({ ad_id: city, city, rooms, price: 1500000 })
const response = (...properties) => ({ data: { properties } })
const matching = (rows, q) => searchListings(rows, parseLocalQuery(q), 'all', {}, [], {})

test('city overrides preferences and requests only that city via the existing API', async () => {
  const q = 'דירה בחיפה עד 2 מיליון'
  const calls = []
  const { items } = await loadMarket(async (url, { params }) => {
    assert.equal(url, '/properties')
    calls.push(params.location)
    return params.deal_type === 'sale' ? response(sale('חיפה'), sale('עכו')) : response()
  }, marketPlaces(parseLocalQuery(q), ['אשקלון']), signal)
  assert.deepEqual(calls, ['חיפה', 'חיפה'])
  assert.deepEqual(matching(items, q).map(i => i.city), ['חיפה'])
})

test('room bounds are independent of money', () => {
  const rows = [2, 3, 4].map(n => sale('נתניה', n))
  assert.equal(matching(rows, 'עד 3 חדרים').length, 2)
  assert.equal(matching(rows, 'לפחות 3 חדרים').length, 2)
  assert.equal(matching(rows, '3-4 חדרים בנתניה עד 1,500,000 ₪').length, 2)
  assert.equal(matching(rows, '4 חדרים בנתניה עד 3 מיליון').length, 1)
  assert.equal(matching(rows, 'עד 3 חדרים עד מיליון').length, 0)
})

test('equity, budget and positive cash flow do not pollute city names', () => {
  const f = parseLocalQuery('דירה בחיפה עם הון עצמי 500 אלף ותזרים חיובי בתקציב שלי')
  assert.equal(f.equity, 500000)
  assert.equal(f.positive && f.myBudget, true)
  assert.deepEqual(f.keywords, [])
  assert.deepEqual(f.places, ['חיפה'])
  assert.equal(parseLocalQuery('450 אלף הון עצמי').equity, 450000)
})

test('compound names, alternative cities, spelling and areas', () => {
  assert.deepEqual(parseLocalQuery('בבאר שבע או בפתח תקוה').places, ['באר שבע', 'פתח תקווה'])
  assert.equal(matching([sale('תל אביב-יפו')], 'דירות בתל אביב').length, 1)
  assert.deepEqual(parseLocalQuery('דירות בקצרין').places, ['קצרין'])
  assert.ok(marketPlaces(parseLocalQuery('בדרום'), []).includes('באר שבע'))
  assert.deepEqual(marketPlaces(parseLocalQuery('3 חדרים'), ['נתניה']), ['נתניה'])
})

test('sale failure has no demo fallback or rental request, retry is uncached', async () => {
  let calls = 0
  const get = cachedMarketGet(async () => {
    if (++calls === 1) throw Error('offline')
    return response()
  })
  await assert.rejects(loadMarket(get, ['חיפה'], signal), /unavailable/)
  const result = await loadMarket(get, ['חיפה'], signal)
  assert.deepEqual(result.items, [])
  assert.equal(result.partial, false)
  assert.equal(calls, 2)
})

test('partial retry fetches only missing pages and reset reuses previous cities', async () => {
  const calls = []
  const get = cachedMarketGet(async (_, { params: { location, deal_type } }) => {
    calls.push(location)
    if (location === 'עכו' && calls.length === 2) throw Error('offline')
    return deal_type === 'rent' ? response() : response(sale(location))
  })
  const first = await loadMarket(get, ['חיפה', 'עכו'], signal)
  assert.equal(first.partial && first.failed, true)
  assert.equal(first.items.length, 1)
  assert.equal((await loadMarket(get, ['חיפה', 'עכו'], signal)).partial, false)
  await loadMarket(get, ['חיפה'], signal)
  assert.deepEqual(calls, ['חיפה', 'עכו', 'חיפה', 'עכו', 'עכו'])
})

test('bounded city requests, no rentals for empty cities, cancellation before dispatch', async () => {
  let calls = 0
  const get = async () => { calls++; return response() }
  const data = await loadMarket(get, ['חיפה', 'חיפה', 'עכו', 'נתניה', 'ירושלים', 'לוד'], signal)
  assert.equal(data.partial, true)
  assert.equal(data.failed, false)
  await assert.rejects(loadMarket(get, ['חיפה'], AbortSignal.abort()), { name: 'AbortError' })
  assert.equal(calls, 4)
})

test('a street named after another city is not a city match', () => {
  const row = { ...sale('עכו'), address: 'חיפה 3' }
  assert.equal(matching([row], 'בחיפה').length, 0)
  assert.equal(matching([row], 'בעכו').length, 1)
})

test('one display area for built, reported, saved and land listings', () => {
  const cases = [
    [{ built_size_m2: 80, size_m2: 100 }, 80, 'שטח בנוי'],
    [{ built_size_m2: 0, size_m2: 100 }, 100, 'שטח מדווח'],
    [{ sizeSqm: 65, isBuiltSize: true }, 65, 'שטח בנוי'],
    [{ property_type: 'מגרש', built_size_m2: 10, size_m2: 200 }, 200, 'שטח קרקע'],
    [{ land_size_m2: 400 }, 400, 'שטח קרקע'],
  ]
  for (const [fields, size, label] of cases) {
    const [item] = normalizeListings([{ ...sale('חיפה'), ...fields }])
    assert.equal(item.displaySize, size)
    assert.equal(item.sizeLabel, label)
  }
  assert.equal(normalizeListings([sale('חיפה')])[0].displaySize, null)
})

test('missing metrics stay distinct from a real zero', () => {
  for (const value of [null, undefined, false, '', ' ', NaN, Infinity, 'unknown']) {
    assert.equal(metric(value), null)
  }
  assert.equal(metric('0'), 0)
  assert.equal(metric(0), 0)
  assert.equal(metric(-200), -200)
})

test('Hebrew amounts, hyphens, conjunctions and combined ranges', () => {
  for (const [q, expected] of [
    ['דירות בחיפה עד מיליון וחצי', { maxPrice: 1500000 }],
    ['בין 2 ל-4 חדרים בחיפה', { minRooms: 2, maxRooms: 4 }],
    ['עד 2 מיליון ו-3 חדרים', { maxPrice: 2000000, minRooms: 3, places: [] }],
    ['עד שני מיליון ו־3 חדרים', { maxPrice: 2000000, maxRooms: 3 }],
    ['בנתניה 3–4 חדרים 1.5–2 מיליון', { minRooms: 3, maxRooms: 4, minPrice: 1500000, maxPrice: 2000000 }],
    ['בחיפה 1,000,000-1,500,000 ₪', { minPrice: 1000000, maxPrice: 1500000 }],
  ]) {
    const f = parseLocalQuery(q)
    assert.ok(!f.unclear, q)
    assert.deepEqual(f.keywords, [])
    for (const [key, value] of Object.entries(expected)) assert.deepEqual(f[key], value, q)
  }
})

test('ambiguous filters require clarification, explicit new towns remain searchable', () => {
  for (const q of ['ו', 'או', 'עד', 'בין', 'בחיפה עם מרפסת', 'במחיר', '3-2 חדרים', 'וחצי', 'חניה']) {
    assert.ok(parseLocalQuery(q).unclear, q)
  }
  assert.deepEqual(parseLocalQuery('בעיר קצרין').places, ['קצרין'])
  assert.deepEqual(parseLocalQuery('ביישוב כפר ורדים').places, ['כפר ורדים'])
})

test('invalid locations never dispatch even for an AI response', async () => {
  let calls = 0
  for (const place of ['ו', 'עם', 'חיפה או', 'עד 3', 'וחצי', '']) {
    await assert.rejects(loadMarket(async () => { calls++ }, [place], signal), /Invalid location/)
  }
  assert.equal(calls, 0)
})

test('scope reflects successful cities and partial coverage', async () => {
  const data = await loadMarket(async (_, { params }) => {
    if (params.location === 'עכו') throw Error('offline')
    return response()
  }, ['חיפה', 'עכו'], signal)
  assert.deepEqual(data.locations, ['חיפה'])
  assert.deepEqual(data.failedPlaces, ['עכו'])
  assert.ok(data.partial)
})

test('a conflicting filter requires clarification instead of overwriting an earlier bound', () => {
  assert.ok(parseLocalQuery('בחיפה 3 חדרים ו-4 חדרים').unclear)
  assert.ok(parseLocalQuery('עד מיליון ועד 2 מיליון').unclear)
  assert.deepEqual(parseLocalQuery('דירה ב-חיפה עד 2 מיליון').places, ['חיפה'])
})

test('"מעל", "מתחת ל" and yield above set the bounds', () => {
  assert.equal(parseLocalQuery('בחיפה מעל מיליון').minPrice, 1e6)
  assert.equal(parseLocalQuery('בחיפה מתחת ל-2 מיליון').maxPrice, 2e6)
  assert.equal(parseLocalQuery('3 חדרים מתחת למיליון').maxPrice, 1e6)
  assert.equal(parseLocalQuery('תשואה מעל 4% בבאר שבע').minYield, 4)
  const rooms = parseLocalQuery('מעל 3 חדרים בחיפה')
  assert.deepEqual([rooms.minRooms, rooms.maxRooms, rooms.unclear], [3.5, null, undefined])
})

test('property types are read and matched', () => {
  const f = parseLocalQuery('דירת גן בחיפה')
  assert.deepEqual([f.propertyTypes, f.places, f.unclear], [['דירת גן'], ['חיפה'], undefined])
  assert.deepEqual(parseLocalQuery('קוטג׳ בבית שמש').places, ['בית שמש'])
  assert.deepEqual(parseLocalQuery('קוטג׳ בבית שמש').propertyTypes, ['בית פרטי'])
  assert.ok(!parseLocalQuery('דירות גן').unclear)
  const rows = normalizeListings([
    { ad_id: 1, city: 'חיפה', price: 1e6, property_type: 'דירת גן', rooms: 3, square_meters: 80 },
    { ad_id: 2, city: 'חיפה', price: 1e6, property_type: 'דירה', rooms: 3, square_meters: 80 },
    { ad_id: 3, city: 'חיפה', price: 1e6, property_type: 'מגרש', square_meters: 400 },
  ])
  assert.deepEqual(matching(rows, 'דירת גן בחיפה').map(item => item.id), ['1'])
  assert.deepEqual(matching(rows, 'מגרש בחיפה').map(item => item.id), ['3'])
})
