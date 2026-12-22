import { normalizeListings } from './listings.js'

export function estimateRent(item, rows) {
  if (!item.city || !item.area || !Number(item.rooms) || !item.type) return null
  const seen = new Set()
  const prices = rows.filter(row => {
    const id = row._id ?? row.ad_id
    if (!id || seen.has(String(id)) || row.deal_type !== 'rent' || row.price_not_published || !Number.isFinite(Number(row.price)) || Number(row.price) <= 0) return false
    if (row.location?.city?.name !== item.city || row.location?.neighborhood?.name !== item.area || Number(row.rooms) !== Number(item.rooms) || (row.property_type ?? row.propertyType) !== item.type) return false
    seen.add(String(id))
    return true
  }).map(row => Number(row.price)).sort((a,b) => a-b)
  if (prices.length < 3) return null
  const mid = Math.floor(prices.length / 2)
  return { rent: prices.length % 2 ? prices[mid] : (prices[mid-1] + prices[mid])/2, rentSamples: prices.length }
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
  return { partial, items: [...unique.values()].map(item => item.rent > 0 ? item : { ...item, ...estimateRent(item, rentals) }) }
}
