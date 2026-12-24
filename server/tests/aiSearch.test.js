import { it, expect } from 'vitest'
import express from 'express'
import supertest from 'supertest'
import { aiSearch } from '../routes/aiSearch.js'
import { matchCriteria } from '../../client/src/components/dashboard/listings.js'
const f = {
  places: ['רמלה'],
  minPrice: null,
  maxPrice: 2000000,
  minRooms: 4,
  maxRooms: 4,
  region: null,
  equity: null,
  positive: false,
  minYield: null,
  myBudget: false,
  unsupported: false,
}
const body = { query: 'ארבעה חדרים ברמלה עד שני מיליון' }
function send(parse, data = body) {
  const app = express().use(express.json()).use('/api/ai', aiSearch(parse))
  return supertest(app).post('/api/ai/search').send(data)
}
it('passes only the search text to the parser', async () => {
  let seen
  const res = await send((q) => {
    seen = q
    return f
  })
  expect(seen).toBe(body.query)
  expect(res.body.filters).toEqual(f)
})
it('keeps only the first 4 places (as many as the site loads)', async () => {
  const places = ['רמלה', 'לוד', 'יבנה', 'רחובות', 'נס ציונה', 'גדרה']
  const res = await send(() => ({ ...f, places }))
  expect(res.status).toBe(200)
  expect(res.body.filters.places).toEqual(places.slice(0, 4))
})
it('rejects extra profile data', async () => {
  expect((await send(() => f, { ...body, profile: {} })).status).toBe(400)
})
it('does not accept extra fields from model', async () => {
  expect((await send(() => ({ ...f, score: 99 }))).status).toBe(502)
})
it('handles quota without leaking provider output', async () => {
  const res = await send(() => {
    throw Object.assign(new Error('private'), { status: 429 })
  })
  expect(res.body).toEqual({ error: 'quota' })
})
it('rejects contradictory filters', async () => {
  expect((await send(() => ({ ...f, minRooms: 5 }))).status).toBe(422)
})
it('filters actual listings and never guesses rent', () => {
  const item = { city: 'רמלה', price: 1390000, rooms: 4 }
  expect(matchCriteria(item, f, {}, 0)).toBe(true)
  expect(matchCriteria({ ...item, price: 2100000 }, f, {}, 0)).toBe(false)
  expect(matchCriteria(item, { ...f, minYield: 4 }, {}, 0)).toBe(false)
})
