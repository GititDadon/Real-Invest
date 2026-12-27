// AI insights for the Compare page. The model and the user lookup are
// mocked: no Groq calls and no MongoDB used.
import express from 'express'
import mongoose from 'mongoose'
import supertest from 'supertest'
import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('../config/db.js', () => ({
  isDbConnected: () => true,
  connectDB: vi.fn(),
  disconnectDB: vi.fn(),
}))

const { aiCompare, buildInput, stripKeys } = await import('../routes/aiCompare.js')
const { errorHandler } = await import('../middleware/error.middleware.js')
const { User } = await import('../models/User.js')
const { signToken } = await import('../services/auth.service.js')

const user = User.hydrate({
  _id: new mongoose.Types.ObjectId(),
  fullName: 'משקיעה',
  email: 'investor@example.com',
  role: 'user',
  investorProfile: {
    budget: 2000000,
    equity: 800000,
    investmentGoal: 'rental_income',
    riskTolerance: 'low',
    investmentYears: 10,
  },
})

const haifa = {
  id: 'h1',
  city: 'חיפה',
  neighborhood: 'כרמל',
  propertyType: 'דירה',
  rooms: 3,
  area: 78,
  price: 1450000,
  isLand: false,
  monthlyRent: 4900,
  rentSource: 'estimate',
  monthlyExpenses: 0,
}
const beersheva = {
  ...haifa,
  id: 'b1',
  city: 'באר שבע',
  neighborhood: null,
  rooms: 4,
  area: 96,
  price: 1150000,
  monthlyRent: 4300,
  rentSource: 'user',
}
const rishon = { ...haifa, id: 'r1', city: 'ראשון לציון', price: 2350000, monthlyRent: 6800 }

const answerFor = (properties) => ({
  summary: 'באר שבע מובילה בתשואה ברוטו.',
  // The model knows the properties by their keys only (P1, P2, P3)
  properties: properties.map((_, index) => ({
    key: `P${index + 1}`,
    fit: 'mid',
    reason: 'בתוך התקציב.',
    pros: ['מחיר נמוך'],
    cons: ['השכירות היא הערכה'],
  })),
  nextStep: 'הזינו הוצאות חודשיות.',
})

function send(model, body, { token = true } = {}) {
  const app = express()
    .use(express.json())
    .use('/api/ai/compare', aiCompare(model))
    .use(errorHandler)
  const req = supertest(app).post('/api/ai/compare')
  if (token) req.set('Authorization', `Bearer ${signToken(user)}`)
  return req.send(body)
}

beforeEach(() => {
  vi.restoreAllMocks()
  vi.spyOn(User, 'findById').mockResolvedValue(user)
  vi.spyOn(console, 'error').mockImplementation(() => {})
})

describe('POST /api/ai/compare', () => {
  it('requires a signed-in user', async () => {
    const res = await send(() => answerFor([haifa, beersheva]), { properties: [haifa, beersheva] }, { token: false })
    expect(res.status).toBe(401)
  })

  it('needs two to three properties, each once, with no extra fields', async () => {
    const model = vi.fn()
    expect((await send(model, { properties: [haifa] })).status).toBe(400)
    expect((await send(model, { properties: [haifa, haifa] })).status).toBe(400)
    expect((await send(model, { properties: [haifa, beersheva, rishon, { ...rishon, id: 'x' }] })).status).toBe(400)
    expect((await send(model, { properties: [haifa, { ...beersheva, score: 9 }] })).status).toBe(400)
    expect((await send(model, { properties: [haifa, beersheva], profile: {} })).status).toBe(400)
    expect(model).not.toHaveBeenCalled()
  })

  it('sends the model numbers worked out on the server and the profile, without name or email', async () => {
    let seen
    const res = await send((input) => {
      seen = input
      return answerFor([haifa, beersheva])
    }, { properties: [haifa, beersheva] })

    expect(res.status).toBe(200)
    expect(seen.properties[1]).toMatchObject({
      key: 'P2',
      price: '1,150,000 ₪',
      grossYield: '4.49%',
      netYield: null,
      expensesEntered: false,
      rentSource: 'user',
      withinBudget: true,
      overBudget: null,
    })
    expect(seen.investor).toMatchObject({ goal: 'הכנסה משכירות', budget: '2,000,000 ₪' })
    expect(JSON.stringify(seen)).not.toMatch(/investor@example\.com|משקיעה/)
    expect(res.body.insights.properties.map((item) => item.id)).toEqual(['h1', 'b1'])
  })

  it('never sends the model the listing ids', async () => {
    let seen
    const ad = { ...beersheva, id: 'yb60ogk3', city: 'אשקלון' }
    await send((input) => {
      seen = JSON.stringify(input)
      return answerFor([haifa, ad])
    }, { properties: [haifa, ad] })
    expect(seen).not.toContain('yb60ogk3')
    expect(seen).not.toContain('"h1"')
  })

  it('takes out a key the model wrote in the text and gives each property its id back', async () => {
    const ad = { ...beersheva, id: 'yb60ogk3', city: 'אשקלון' }
    const leaked = answerFor([haifa, ad])
    leaked.summary = 'הדירה באשקלון (P2) מובילה בתשואה על פני P1.'
    leaked.properties.reverse()
    leaked.properties[0].pros = ['תשואה גבוהה מ־(P1, P2)', 'P2']
    leaked.nextStep = 'בדקו את השכירות של [P2].'

    const res = await send(() => leaked, { properties: [haifa, ad] })
    expect(res.status).toBe(200)
    const { insights } = res.body
    expect(insights.summary).toBe('הדירה באשקלון מובילה בתשואה על פני.')
    expect(insights.nextStep).toBe('בדקו את השכירות של.')
    expect(insights.properties.map((item) => item.id)).toEqual(['yb60ogk3', 'h1'])
    expect(insights.properties[0].pros).toEqual(['תשואה גבוהה מ־'])
  })

  it('rejects an answer that misses a property or adds one', async () => {
    const missing = await send(() => answerFor([haifa]), { properties: [haifa, beersheva] })
    expect(missing.status).toBe(502)
    const extra = await send(() => answerFor([haifa, beersheva, rishon]), { properties: [haifa, beersheva] })
    expect(extra.status).toBe(502)
    const twice = answerFor([haifa, beersheva])
    twice.properties[1].key = 'P1'
    expect((await send(() => twice, { properties: [haifa, beersheva] })).status).toBe(502)
    const listingId = answerFor([haifa, beersheva])
    listingId.properties[1].key = 'b1'
    expect((await send(() => listingId, { properties: [haifa, beersheva] })).status).toBe(502)
  })

  it('does not accept extra fields from the model, and keeps four points at most', async () => {
    const extraField = await send(
      () => ({ ...answerFor([haifa, beersheva]), score: 99 }),
      { properties: [haifa, beersheva] },
    )
    expect(extraField.status).toBe(502)

    const many = answerFor([haifa, beersheva])
    many.properties[0].pros = ['א', 'ב', 'ג', 'ד', 'ה', 'ו']
    const trimmed = await send(() => many, { properties: [haifa, { ...beersheva, id: 'b2' }] })
    expect(trimmed.body.insights.properties[0].pros).toHaveLength(4)
  })

  it('answers the same data from the cache, without the model', async () => {
    const model = vi.fn(() => answerFor([haifa, rishon]))
    const route = aiCompare(model)
    const app = express().use(express.json()).use('/api/ai/compare', route).use(errorHandler)
    const auth = `Bearer ${signToken(user)}`
    for (let i = 0; i < 2; i++) {
      const res = await supertest(app)
        .post('/api/ai/compare')
        .set('Authorization', auth)
        .send({ properties: [haifa, rishon] })
      expect(res.status).toBe(200)
    }
    expect(model).toHaveBeenCalledTimes(1)
  })

  it('handles the quota without leaking provider output', async () => {
    const res = await send(() => {
      throw Object.assign(new Error('private'), { status: 429 })
    }, { properties: [haifa, beersheva] })
    expect(res.status).toBe(429)
    expect(res.body).toEqual({ error: 'quota' })
  })
})

describe('buildInput', () => {
  const profile = user.investorProfile.toObject()

  it('names the best yield only when every property that needs a rent has one', () => {
    const missing = buildInput([haifa, { ...beersheva, monthlyRent: null }], profile)
    expect(missing.comparison.highestYield).toBeNull()
    expect(missing.comparison.missingRent).toEqual(['P2'])

    const full = buildInput([haifa, beersheva, rishon], profile)
    expect(full.comparison.highestYield).toEqual({ key: 'P2', kind: 'gross', value: '4.49%' })
    expect(full.comparison.lowestPrice).toEqual({ key: 'P2', value: '1,150,000 ₪' })
    expect(full.comparison.withinBudget).toEqual(['P1', 'P2'])
    expect(full.properties[2].overBudget).toBe('350,000 ₪')
  })

  it('names no best yield or price for a listing without a price', () => {
    const input = buildInput([haifa, { ...beersheva, price: null }], profile)
    expect(input.comparison.highestYield).toBeNull()
    expect(input.comparison.missingPrice).toEqual(['P2'])
    expect(input.comparison.lowestPrice.key).toBe('P1')
    expect(input.properties[1]).toMatchObject({ price: null, grossYield: null, withinBudget: null })
  })

  it('leaves a plot without rent out of the yield comparison', () => {
    const plot = { ...rishon, propertyType: 'מגרש', isLand: true, monthlyRent: null }
    const input = buildInput([haifa, plot], profile)
    expect(input.comparison.missingRent).toEqual([])
    expect(input.comparison.highestYield.key).toBe('P1')
    expect(input.properties[1]).toMatchObject({ grossYield: null, rentSource: null })
  })

  it('compares net yields once every property has expenses', () => {
    const input = buildInput(
      [{ ...haifa, monthlyExpenses: 1500 }, { ...beersheva, monthlyExpenses: 300 }],
      profile,
    )
    expect(input.comparison.highestYield).toEqual({ key: 'P2', kind: 'net', value: '4.17%' })
    expect(input.properties[0].netYield).toBe('2.81%')
  })
})

describe('stripKeys', () => {
  it('leaves text without keys as it is, Hebrew and numbers included', () => {
    expect(stripKeys('תשואה של 4.49% (הערכה) בחיפה.')).toBe('תשואה של 4.49% (הערכה) בחיפה.')
  })
})
