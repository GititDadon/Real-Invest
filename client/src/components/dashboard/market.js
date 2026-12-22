import { normalizeListings, toRentSubject, withRent } from './listings.js'
import { estimateFromComparables } from '../../utils/rentEstimate.js'

// Similar rentals from the rent page already loaded for the city (the same
// rule as on every page); null when there are fewer than three
export function estimateRent(item, rows) {
  return estimateFromComparables(toRentSubject(item), rows)
}

export async function loadMarket(get, places, signal) {
  const cities = [...new Set(places)].slice(0, 4)
  const jobs = cities.length ? cities : [null]
  let partial = places.length > 4
  let successes = 0
  const sales = [], rentals = []
  async function load(city, type, page) {
    try {
      const { data } = await get('/properties', { params: { ...(city ? { location: city } : {}), deal_type: type, page }, signal, timeout: 15000 })
      if (!Array.isArray(data?.properties)) throw new Error('Missing properties')
      return data.properties
    } catch (error) {
      if (signal.aborted) throw error
      partial = true
      return null
    }
  }
  await Promise.all(jobs.map(async city => {
    const [first, rent] = await Promise.all([load(city, 'sale', 1), city ? load(city, 'rent', 1) : Promise.resolve([])])
    if (first) { successes++; sales.push(...first) }
    if (rent) rentals.push(...rent)
    if (city && first?.length >= 40) {
      const second = await load(city, 'sale', 2)
      if (second) sales.push(...second)
    }
  }))
  if (!successes) throw new Error('Market unavailable')
  const unique = new Map(normalizeListings(sales).map(item => [item.id, item]))
  // Similar rentals replace the CBS / yield estimate; an amount that came with the listing stays
  return {
    partial,
    items: [...unique.values()].map(item => {
      const comparable = estimateRent(item, rentals)
      return comparable ? withRent(item, comparable) : item
    }),
  }
}
