import { validLocation } from './localQuery.js'
import { normalizeListings, toRentSubject, withRent } from './listings.js'
import { estimateFromComparables } from '../../utils/rentEstimate.js'

// Similar rentals from the rent page already loaded for the city (the same
// rule as on every page); null when there are fewer than three
export function estimateRent(item, rows) {
  return estimateFromComparables(toRentSubject(item), rows)
}

export async function loadMarket(get, places, signal) {
  if (places.some(place => !validLocation(place))) throw new Error('Invalid location')
  const cities = [...new Set(places)].slice(0, 4)
  const jobs = cities.length ? cities : [null]
  const failedPlaces = new Set()
  const checked = new Set()
  const sales = [], rentals = []
  async function load(city, type, page) {
    signal.throwIfAborted()
    try {
      const { data } = await get('/properties', { params: { ...(city ? { location: city } : {}), deal_type: type, page }, signal, timeout: 15000 })
      if (!Array.isArray(data?.properties)) throw new Error('Missing properties')
      return data.properties
    } catch (error) {
      if (signal.aborted) throw error
      failedPlaces.add(city)
      return null
    }
  }
  await Promise.all(jobs.map(async city => {
    const first = await load(city, 'sale', 1)
    if (!first) return
    checked.add(city)
    sales.push(...first)
    if (!city || !first.length) return
    const [second, rent] = await Promise.all([
      first.length >= 40 ? load(city, 'sale', 2) : [],
      load(city, 'rent', 1),
    ])
    if (second) sales.push(...second)
    if (rent) rentals.push(...rent)
  }))
  if (!checked.size) throw new Error('Market unavailable')
  const unique = new Map(normalizeListings(sales).map(item => [item.id, item]))
  // Similar rentals replace the CBS / yield estimate; an amount that came with the listing stays
  return {
    failed: failedPlaces.size > 0,
    failedPlaces: [...failedPlaces].filter(Boolean),
    locations: cities.filter(city => checked.has(city)),
    partial: failedPlaces.size > 0 || new Set(places).size > 4,
    items: [...unique.values()].map(item => {
      const comparable = estimateRent(item, rentals)
      return comparable ? withRent(item, comparable) : item
    }),
  }
}

// Per dashboard instance. Only complete responses are reused, including on reset.
export function cachedMarketGet(get) {
  const cache = new Map()
  return async (url, options) => {
    const key = JSON.stringify(options.params)
    const hit = cache.get(key)
    if (hit && hit.until > Date.now()) return hit.response
    const { data } = await get(url, options)
    const response = { data }
    if (!options.signal.aborted && Array.isArray(response?.data?.properties)) {
      if (cache.size >= 32) cache.delete(cache.keys().next().value)
      cache.set(key, { response, until: Date.now() + 5 * 60 * 1000 })
    }
    return response
  }
}

export function resultsInfo({ saved, locations, matches, total, partial }) {
  const source = saved ? 'שמורים מיד2' : 'יד2'
  const scope = locations.length ? locations.join(', ') :
    saved ? 'רשימת השמורים' : 'מרכז והשרון (ברירת מחדל)'
  return [source, scope, matches + ' התאמות מתוך ' + total + ' נכסים שנטענו',
    partial && 'תוצאות חלקיות'].filter(Boolean).join(' · ')
}
