import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  describeRentEstimate,
  explainRent,
  sameRentEstimate,
  estimateBaseRent,
  estimateFromComparables,
  findComparableRent,
  normalizeCityName,
} from '../src/utils/rentEstimate.js'

const property = {
  city: 'ראשון לציון',
  neighborhood: 'נחלת יהודה',
  propertyType: 'דירה',
  rooms: 4,
  sizeSqm: 80,
  price: 2000000,
}

let nextId = 1
const rental = (price, size, overrides = {}) => ({
  ad_id: `ad${nextId++}`,
  deal_type: 'rent',
  price,
  built_size_m2: size,
  rooms: 4,
  property_type: 'דירה',
  location: { city: { name: 'ראשון לציון' }, neighborhood: { name: 'נחלת יהודה' } },
  ...overrides,
})

const sample = () => [rental(4000, 80), rental(4950, 90), rental(4200, 70)]

test('1. ראשון לציון, 4 rooms -> CBS 5615', () => {
  assert.equal(estimateBaseRent({ city: 'ראשון לציון', rooms: 4 }).amount, 5615)
})

test('2. ראשון לציון, 4.5 rooms -> CBS 7530', () => {
  assert.equal(estimateBaseRent({ city: 'ראשון לציון', rooms: 4.5 }).amount, 7530)
})

test('3. "תל אביב-יפו", 3 rooms -> CBS 7160', () => {
  assert.equal(estimateBaseRent({ city: 'תל אביב-יפו', rooms: 3 }).amount, 7160)
})

test('4. עפולה, price 1200000 -> district yield 2630', () => {
  const estimate = estimateBaseRent({ city: 'עפולה', price: 1200000 })
  assert.equal(estimate.amount, 2630)
  assert.equal(estimate.method, 'yield')
  assert.equal(estimate.district, 'צפון')
})

test('5. קרית אתא, price 1200000 -> national yield 2690', () => {
  const estimate = estimateBaseRent({ city: 'קרית אתא', price: 1200000 })
  assert.equal(estimate.amount, 2690)
  assert.equal(estimate.method, 'national')
})

test('6. עפולה without a price -> no estimate', () => {
  assert.equal(estimateBaseRent({ city: 'עפולה', rooms: 3 }), null)
})

test('7. median price per m² × size: 4000/80, 4950/90, 4200/70, 80 m² -> 4400', () => {
  const estimate = estimateFromComparables(property, sample())
  assert.equal(estimate.amount, 4400)
  assert.equal(estimate.count, 3)
  assert.equal(estimate.pricePerSqm, 55)
})

test('8. only 2 similar rentals -> the next step', async () => {
  const rows = sample().slice(0, 2)
  assert.equal(estimateFromComparables(property, rows), null)
  const found = await findComparableRent(property, async () => ({ data: { properties: rows } }))
  assert.equal(found, null)
  assert.equal(estimateBaseRent(property).method, 'cbs')
})

test('9. another neighborhood or property type is not counted', () => {
  const rows = [
    ...sample().slice(0, 2),
    rental(4200, 70, { location: { city: { name: 'ראשון לציון' }, neighborhood: { name: 'רמת אליהו' } } }),
    rental(4200, 70, { property_type: 'דירת גן' }),
  ]
  assert.equal(estimateFromComparables(property, rows), null)
})

test('rooms within half a room, each ad once, total area when built area is missing', () => {
  const rows = [
    rental(4000, 80, { rooms: 3.5 }),
    rental(4950, 90, { rooms: 4.5 }),
    rental(9000, 90, { rooms: 5 }),
    rental(4200, null, { size_m2: 70 }),
  ]
  rows.push({ ...rows[0] })
  assert.equal(estimateFromComparables(property, rows).count, 3)
})

test('listings without a published price or an area are not counted', () => {
  const rows = [
    ...sample().slice(0, 2),
    rental(4200, 70, { price_not_published: true }),
    rental(4200, null),
  ]
  assert.equal(estimateFromComparables(property, rows), null)
})

test('no request without neighborhood, type, rooms or size', async () => {
  let calls = 0
  const get = async () => {
    calls++
    return { data: { properties: sample() } }
  }
  for (const key of ['neighborhood', 'propertyType', 'rooms', 'sizeSqm']) {
    assert.equal(await findComparableRent({ ...property, [key]: '' }, get), null)
  }
  assert.equal(calls, 0)
})

test('page 2 only while fewer than 3 matches and page 1 had 40 or more', async () => {
  const filler = () => Array.from({ length: 40 }, () => rental(4000, 80, { rooms: 2 }))
  const pages = []
  const get = async (url, { params }) => {
    assert.equal(url, '/properties')
    assert.equal(params.deal_type, 'rent')
    assert.equal(params.location, property.city)
    pages.push(params.page)
    return { data: { properties: params.page === 1 ? filler() : sample() } }
  }
  assert.equal((await findComparableRent(property, get)).amount, 4400)
  assert.deepEqual(pages, [1, 2])

  pages.length = 0
  await findComparableRent(property, async (url, { params }) => {
    pages.push(params.page)
    return { data: { properties: sample().slice(0, 2) } }
  })
  assert.deepEqual(pages, [1])

  pages.length = 0
  await findComparableRent(property, async (url, { params }) => {
    pages.push(params.page)
    return { data: { properties: [...filler(), ...sample()] } }
  })
  assert.deepEqual(pages, [1])
})

test('a failed request or used-up quota resolves to no estimate', async () => {
  const error = Object.assign(new Error('quota'), { response: { status: 429 } })
  assert.equal(await findComparableRent(property, async () => { throw error }), null)
})

test('city spellings', () => {
  assert.equal(normalizeCityName('תל אביב'), 'תל אביב יפו')
  assert.equal(normalizeCityName('תל-אביב - יפו'), 'תל אביב יפו')
  assert.equal(normalizeCityName('פתח תקוה'), 'פתח תקווה')
  assert.equal(normalizeCityName('קרית גת'), 'קריית גת')
  assert.equal(estimateBaseRent({ city: 'קרית גת', price: 1200000 }).district, 'דרום')
  assert.equal(estimateBaseRent({ city: 'פתח תקוה', rooms: 3 }).amount, 4239)
})

test('missing CBS cell falls back to the district yield', () => {
  const estimate = estimateBaseRent({ city: 'כפר סבא', rooms: 2, price: 1500000 })
  assert.equal(estimate.method, 'yield')
  assert.equal(estimate.amount, 3088)
})

test('explanation texts', () => {
  assert.deepEqual(describeRentEstimate(estimateFromComparables(property, sample())), {
    source: 'לפי 3 דירות דומות להשכרה ביד 2 בשכונת נחלת יהודה (חציון מחיר מבוקש למ״ר)',
    calculation: '55 ₪ למ״ר × 80 מ״ר ≈ 4,400 ₪',
  })
  assert.deepEqual(describeRentEstimate(estimateBaseRent({ city: 'ראשון לציון', rooms: 4 })), {
    source: 'ממוצע הלמ״ס בראשון לציון לפי מספר חדרים, רבעון 3, 2026',
    calculation: null,
  })
  assert.equal(
    describeRentEstimate(estimateBaseRent({ city: 'רעננה', price: 1200000 })).source,
    'לפי מחיר הנכס ותשואה של 2.47% (מחוז מרכז), רבעון 3, 2026'
  )
  assert.equal(
    describeRentEstimate(estimateBaseRent({ city: 'קרית אתא', price: 1200000 })).calculation,
    '1,200,000 ₪ × 2.69% ÷ 12 ≈ 2,690 ₪'
  )
})

test('explanation for each source', () => {
  const estimate = estimateFromComparables(property, sample())
  assert.deepEqual(explainRent({ source: 'estimate', amount: 4400, estimate }), {
    title: 'איך חושבה השכירות?',
    lines: [
      'לפי 3 דירות דומות להשכרה ביד 2 בשכונת נחלת יהודה (חציון מחיר מבוקש למ״ר)',
      '55 ₪ למ״ר × 80 מ״ר ≈ 4,400 ₪',
    ],
    note: 'זו הערכה בלבד, ואפשר לשנות אותה.',
  })
  const typed = explainRent({ source: 'user', amount: '6000', estimate })
  assert.equal(typed.title, 'השכירות שהזנת')
  assert.deepEqual(typed.lines.slice(0, 2), ['הסכום 6,000 ₪ הוזן על ידך.', 'ההערכה שלנו: 4,400 ₪'])
  assert.equal(explainRent({ source: 'user', amount: '', estimate }).lines[0], 'השדה ריק.')
  assert.equal(explainRent({ source: 'saved', amount: 5200, estimate }).lines[0], 'הסכום 5,200 ₪ שמור בניתוח הזה.')
  assert.deepEqual(explainRent({ source: 'estimate', amount: '', estimate: null }).lines, ['אין מספיק נתונים להערכה.'])
})

test('a plot gets no estimate and no Yad2 request', async () => {
  for (const propertyType of ['מגרשים', 'קרקע חקלאית']) {
    const plot = { ...property, propertyType }
    assert.equal(estimateBaseRent(plot), null)
    assert.equal(estimateFromComparables(plot, sample()), null)
    let calls = 0
    assert.equal(await findComparableRent(plot, async () => { calls++ }), null)
    assert.equal(calls, 0)
  }
})

test('explanation for a plot', () => {
  assert.deepEqual(explainRent({ source: 'estimate', amount: '', estimate: null, land: true }), {
    title: 'איך חושבה השכירות?',
    lines: ['לנכס מסוג מגרש אין הערכת שכירות.'],
    note: 'ניתן להזין שכירות ידנית.',
  })
  assert.deepEqual(
    explainRent({ source: 'user', amount: '3000', estimate: null, land: true }).lines,
    ['הסכום 3,000 ₪ הוזן על ידך.', 'לנכס מסוג מגרש אין הערכת שכירות.']
  )
})

test('same estimate regardless of key order', () => {
  const a = estimateBaseRent({ city: 'עפולה', price: 1200000 })
  assert.equal(sameRentEstimate(a, { ...a }), true)
  assert.equal(sameRentEstimate(a, Object.fromEntries(Object.entries(a).reverse())), true)
  assert.equal(sameRentEstimate(a, { ...a, amount: 1 }), false)
  assert.equal(sameRentEstimate(null, undefined), true)
  assert.equal(sameRentEstimate(a, null), false)
})
