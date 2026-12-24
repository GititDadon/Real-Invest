import { normalizeListings, toRentSubject, withRent } from './listings.js'
import { estimateFromComparables } from '../../utils/rentEstimate.js'

// Similar rentals from the rent page already loaded for the city (the same
// rule as on every page); null when there are fewer than three
export function estimateRent(item, rows) {
  return estimateFromComparables(toRentSubject(item), rows)
}

// At most 4 places per search, as many as the preferred cities (no extra requests)
const MAX_PLACES = 4

/**
 * Sale listings (with rent estimates) for up to 4 places, or region 1 with
 * no places. shownPlaces: the places that have listings, in their order;
 * allPlacesShown: false when a place failed, had none or was past the first 4.
 * A failed rent search or second page does not count: its place is shown.
 */
export async function loadMarket(get, places, signal) {
  const asked = [...new Set(places)]
  const cities = asked.slice(0, MAX_PLACES)
  const jobs = cities.length ? cities : [null]
  let successes = 0
  const loaded = new Set()
  const sales = [], rentals = []
  async function load(city, type, page) {
    try {
      const { data } = await get('/properties', { params: { ...(city ? { location: city } : {}), deal_type: type, page }, signal, timeout: 15000 })
      if (!Array.isArray(data?.properties)) throw new Error('Missing properties')
      return data.properties
    } catch (error) {
      if (signal.aborted) throw error
      return null
    }
  }
  await Promise.all(jobs.map(async city => {
    const [first, rent] = await Promise.all([load(city, 'sale', 1), city ? load(city, 'rent', 1) : Promise.resolve([])])
    if (first) { successes++; sales.push(...first); if (city && first.length) loaded.add(city) }
    if (rent) rentals.push(...rent)
    if (city && first?.length >= 40) {
      const second = await load(city, 'sale', 2)
      if (second) sales.push(...second)
    }
  }))
  if (!successes) throw new Error('Market unavailable')
  const unique = new Map(normalizeListings(sales).map(item => [item.id, item]))
  // Similar rentals replace the CBS / yield estimate; an amount that came with the listing stays
  const shownPlaces = cities.filter(city => loaded.has(city))
  return {
    shownPlaces,
    allPlacesShown: shownPlaces.length === asked.length,
    items: [...unique.values()].map(item => {
      const comparable = estimateRent(item, rentals)
      return comparable ? withRent(item, comparable) : item
    }),
  }
}
