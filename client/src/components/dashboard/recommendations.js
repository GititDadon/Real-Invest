import { matchCriteria } from './listings.js'
import { calculateInvestment } from '../../utils/investmentCalculations.js'

// Relax exactly one bound; never invent listings or missing rent.
export function recommendAlternatives(items, criteria, terms, budget) {
  if (!criteria || criteria.unsupported || items.some(item => matchCriteria(item, criteria, terms, budget))) return []
  const results = []
  function add(key, valueOf, direction) {
    const current = criteria[key]
    if (current == null) return
    const relaxed = { ...criteria, [key]: null }
    const values = items.filter(item => matchCriteria(item, relaxed, terms, budget))
      .map(valueOf).filter(value => Number.isFinite(value) && direction * (value - current) > 0)
      .sort((a, b) => direction * (a - b))
    if (!values.length) return
    const next = values[0]
    const filters = { ...criteria, [key]: next }
    const count = items.filter(item => matchCriteria(item, filters, terms, budget)).length
    if (count) results.push({ key, current, next, filters, count })
  }
  add('maxPrice', item => item.price, 1)
  add('minPrice', item => item.price, -1)
  add('maxRooms', item => Number(item.rooms) || NaN, 1)
  add('minRooms', item => Number(item.rooms) || NaN, -1)
  add('minYield', item => item.rent > 0 ? Math.floor(calculateInvestment({ ...terms, purchasePrice: item.price, monthlyRent: item.rent }).grossYield * 100) / 100 : NaN, -1)
  return results
}
