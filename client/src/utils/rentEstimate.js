// Estimated monthly rent for a property, the same on every page.
// The order, stopping at the first source that has an answer:
//   1. the amount the user entered (handled by the pages, never replaced here)
//   2. at least 3 similar rentals on Yad2: median asking price per m² × size
//   3. the CBS average rent for the city and number of rooms
//   4. price × the district's gross yield ÷ 12
//   5. price × the national gross yield ÷ 12
// Without enough data there is no estimate: a number is never invented.
// A plot (מגרש / קרקע) has no estimate at all, and no Yad2 search.
//
// A property here uses the app's field names:
//   { city, neighborhood, propertyType, rooms, sizeSqm, price }
// An estimate is a plain object, so it can be stored with an analysis:
//   { amount, method: 'comparables' | 'cbs' | 'yield' | 'national', ...details }
import cbsRent from '../data/cbsRent.json' with { type: 'json' }
import { isLand } from './propertyType.js'

export const MIN_COMPARABLES = 3
export const MAX_ROOMS_GAP = 0.5
// Page 2 is asked for only when page 1 came back this full
export const SECOND_PAGE_MIN_LISTINGS = 40

const numberFormatter = new Intl.NumberFormat('he-IL', {
  maximumFractionDigits: 2,
})

function toPositive(value) {
  const number = Number(value)
  return Number.isFinite(number) && number > 0 ? number : null
}

function text(value) {
  return String(value ?? '').trim()
}

/**
 * One spelling for a city name: hyphens and extra spaces dropped,
 * קרית → קריית, תקוה → תקווה, and תל אביב → תל אביב יפו.
 */
export function normalizeCityName(name) {
  return text(name)
    .replace(/[-־–]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/(^| )קרית(?= |$)/g, '$1קריית')
    .replace(/(^| )תקוה(?= |$)/g, '$1תקווה')
    .replace(/^תל אביב$/, 'תל אביב יפו')
}

const cbsByCity = new Map(
  Object.entries(cbsRent.averageRent).map(([city, rents]) => [
    normalizeCityName(city),
    { city, rents },
  ])
)

const districtByCity = new Map(
  Object.entries(cbsRent.cityDistricts).flatMap(([district, cities]) =>
    cities.map(city => [normalizeCityName(city), district])
  )
)

// The CBS room groups: up to 2 | over 2 to 3 | over 3 to 4 | over 4
function roomGroupIndex(rooms) {
  if (rooms <= 2) return 0
  if (rooms <= 3) return 1
  if (rooms <= 4) return 2
  return 3
}

/** The middle value; with an even count, the average of the two middle ones. */
export function median(values) {
  const sorted = [...values].sort((a, b) => a - b)
  const middle = Math.floor(sorted.length / 2)
  return sorted.length % 2
    ? sorted[middle]
    : (sorted[middle - 1] + sorted[middle]) / 2
}

/** Step 3: the CBS average rent for the city and the number of rooms. */
export function estimateFromCbs(property) {
  const rooms = toPositive(property?.rooms)
  const row = cbsByCity.get(normalizeCityName(property?.city))
  if (!rooms || !row) return null

  const group = roomGroupIndex(rooms)
  const amount = toPositive(row.rents[group])
  if (!amount) return null

  return {
    amount: Math.round(amount),
    method: 'cbs',
    city: row.city,
    roomsGroup: cbsRent.roomGroups[group],
    period: cbsRent.period,
  }
}

/**
 * Steps 4-5: price × gross yield ÷ 12. The district's yield when the city is
 * in the district list and the district has one, otherwise the national one.
 */
export function estimateFromYield(property) {
  const price = toPositive(property?.price)
  if (!price) return null

  const district = districtByCity.get(normalizeCityName(property?.city))
  const districtYield = district ? toPositive(cbsRent.districtYields[district]) : null
  const yieldPercent = districtYield ?? cbsRent.nationalYield

  return {
    amount: Math.round((price * yieldPercent) / 100 / 12),
    method: districtYield ? 'yield' : 'national',
    price,
    yieldPercent,
    district: districtYield ? district : null,
    period: cbsRent.period,
  }
}

/**
 * Steps 3-5: shown at once, before (or without) the Yad2 search.
 * A plot has no rent estimate: these are rents of homes.
 */
export function estimateBaseRent(property) {
  if (isLand(property)) return null
  return estimateFromCbs(property) ?? estimateFromYield(property)
}

/** Step 2 needs all of these (and not a plot); without them no request is sent. */
export function canSearchComparables(property) {
  return Boolean(
    !isLand(property) &&
    normalizeCityName(property?.city) &&
    text(property?.neighborhood) &&
    text(property?.propertyType) &&
    toPositive(property?.rooms) &&
    toPositive(property?.sizeSqm)
  )
}

// Built area first, the total area only when it is missing
function listingSize(row) {
  return toPositive(row?.built_size_m2) ?? toPositive(row?.size_m2)
}

/** A Yad2 rental listing (raw ReefAPI shape) similar to the property. */
export function isComparableListing(property, row) {
  if (!row || (row.deal_type && row.deal_type !== 'rent')) return false
  if (row.price_not_published || !toPositive(row.price) || !listingSize(row)) {
    return false
  }

  const location = row.location ?? {}
  const city = location.city?.name ?? location.city
  const rooms = Number(row.rooms)

  return (
    normalizeCityName(city) === normalizeCityName(property.city) &&
    text(location.neighborhood?.name) === text(property.neighborhood) &&
    text(row.property_type ?? row.propertyType) === text(property.propertyType) &&
    Number.isFinite(rooms) &&
    Math.abs(rooms - Number(property.rooms)) <= MAX_ROOMS_GAP
  )
}

/**
 * Step 2: at least 3 similar rentals (each ad counted once).
 * Rent = median of (asking price ÷ area) × the property's area.
 */
export function estimateFromComparables(property, rows) {
  if (!canSearchComparables(property)) return null

  const seen = new Set()
  const pricesPerSqm = []
  for (const row of Array.isArray(rows) ? rows : []) {
    const id = row?.ad_id ?? row?._id
    if (id == null || seen.has(String(id))) continue
    if (!isComparableListing(property, row)) continue
    seen.add(String(id))
    pricesPerSqm.push(Number(row.price) / listingSize(row))
  }
  if (pricesPerSqm.length < MIN_COMPARABLES) return null

  const pricePerSqm = median(pricesPerSqm)
  const sizeSqm = toPositive(property.sizeSqm)

  return {
    amount: Math.round(pricePerSqm * sizeSqm),
    method: 'comparables',
    count: pricesPerSqm.length,
    neighborhood: text(property.neighborhood),
    pricePerSqm: Math.round(pricePerSqm * 100) / 100,
    sizeSqm,
  }
}

/**
 * Step 2 from Yad2, through GET /api/properties: page 1, and page 2 only
 * while there are fewer than 3 matches and page 1 had 40 listings or more.
 * `get` is an axios-like function (api.get). Never throws: resolves to
 * { estimate, failed } - estimate null when fewer than 3 were found, and
 * failed true when Yad2 could not be asked (an error or a used-up quota).
 */
export async function searchComparableRent(property, get, { signal } = {}) {
  if (!canSearchComparables(property)) return { estimate: null, failed: false }

  const rows = []
  try {
    for (const page of [1, 2]) {
      const { data } = await get('/properties', {
        params: { location: text(property.city), deal_type: 'rent', page },
        signal,
        timeout: 15000,
      })
      const listings = Array.isArray(data?.properties) ? data.properties : []
      rows.push(...listings)

      const estimate = estimateFromComparables(property, rows)
      if (estimate || listings.length < SECOND_PAGE_MIN_LISTINGS) {
        return { estimate, failed: false }
      }
    }
  } catch {
    return { estimate: null, failed: true }
  }
  return { estimate: null, failed: false }
}

/** Step 2: the estimate from similar Yad2 rentals, or null (also on failure). */
export async function findComparableRent(property, get, options) {
  return (await searchComparableRent(property, get, options)).estimate
}

function formatNumber(value) {
  return numberFormatter.format(value)
}

function formatShekels(value) {
  return `${formatNumber(Math.round(Number(value)))} ₪`
}

/** True when two stored estimates are the same (key order does not matter). */
export function sameRentEstimate(a, b) {
  if (!a || !b) return (a ?? null) === (b ?? null)
  const keys = Object.keys(a).filter(key => a[key] !== undefined)
  const otherKeys = Object.keys(b).filter(key => b[key] !== undefined)
  return keys.length === otherKeys.length && keys.every(key => a[key] === b[key])
}

/**
 * The content of the rent explanation (the question mark), the same on every page.
 * source: 'estimate' (the default) | 'user' (typed by the user) |
 *         'saved' (an analysis saved before the source was kept: treated as the user's)
 * amount: the rent shown ('' when the field is empty)
 * land: a plot, which never has an estimate
 * Returns { title, lines, note }.
 */
export function explainRent({ source, amount, estimate, land = false }) {
  const described = describeRentEstimate(estimate)
  const estimateLines = described
    ? [described.source, described.calculation].filter(Boolean)
    : []
  const noEstimate = land ? 'לנכס מסוג מגרש אין הערכת שכירות.' : 'אין מספיק נתונים להערכה.'

  if (source === 'estimate') {
    return described
      ? { title: 'איך חושבה השכירות?', lines: estimateLines, note: 'זו הערכה בלבד, ואפשר לשנות אותה.' }
      : {
        title: 'איך חושבה השכירות?',
        lines: [noEstimate],
        note: land ? 'ניתן להזין שכירות ידנית.' : 'אפשר להזין שכירות בעצמך.',
      }
  }

  const hasAmount = amount !== '' && amount != null && Number.isFinite(Number(amount))
  let title = 'השכירות שהזנת'
  let intro = `הסכום ${formatShekels(amount)} הוזן על ידך.`
  if (!hasAmount) {
    title = 'איך חושבה השכירות?'
    intro = 'השדה ריק.'
  } else if (source === 'saved') {
    title = 'השכירות שנשמרה'
    intro = `הסכום ${formatShekels(amount)} שמור בניתוח הזה.`
  }

  return {
    title,
    lines: described
      ? [intro, `ההערכה שלנו: ${formatShekels(estimate.amount)}`, ...estimateLines]
      : [intro, noEstimate],
    note: null,
  }
}

/**
 * The texts of the "how was the rent calculated?" explanation:
 * { source, calculation } (calculation is null for the CBS table).
 */
export function describeRentEstimate(estimate) {
  if (!estimate) return null
  const amount = `${formatNumber(estimate.amount)} ₪`

  switch (estimate.method) {
    case 'comparables':
      return {
        source: `לפי ${estimate.count} דירות דומות להשכרה ביד 2 בשכונת ${estimate.neighborhood} (חציון מחיר מבוקש למ״ר)`,
        calculation: `${formatNumber(estimate.pricePerSqm)} ₪ למ״ר × ${formatNumber(estimate.sizeSqm)} מ״ר ≈ ${amount}`,
      }
    case 'cbs':
      return {
        source: `ממוצע הלמ״ס ב${estimate.city} לפי מספר חדרים, ${estimate.period}`,
        calculation: null,
      }
    case 'yield':
    case 'national':
      return {
        source: `לפי מחיר הנכס ותשואה של ${estimate.yieldPercent}% (${
          estimate.district ? `מחוז ${estimate.district}` : 'ממוצע ארצי'
        }), ${estimate.period}`,
        calculation: `${formatNumber(estimate.price)} ₪ × ${estimate.yieldPercent}% ÷ 12 ≈ ${amount}`,
      }
    default:
      return null
  }
}
