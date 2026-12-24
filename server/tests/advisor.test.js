import { it, expect, vi, afterEach } from 'vitest'
import express from 'express'
import supertest from 'supertest'
import { aiSearch } from '../routes/aiSearch.js'

const create = vi.hoisted(() => vi.fn())
vi.mock('groq-sdk', () => ({
  default: class {
    chat = { completions: { create } }
  },
}))
vi.mock('../config/db.js', () => ({ isDbConnected: () => true }))
vi.mock('../services/auth.service.js', () => ({
  getUserFromToken: async (token) => ({ _id: token }),
}))
const app = express()
  .use(express.json())
  .use('/api/ai', aiSearch())
  .use((err, req, res, next) => res.sendStatus(err.statusCode || 500))
const input = {
  question: 'מה חשוב לבדוק?',
  context: {
    price: 1000000,
    grossYield: null,
    cashFlow: null,
    stressScore: null,
  },
}
const ask = (body) =>
  supertest(app)
    .post('/api/ai/advisor')
    .set('Authorization', 'Bearer qa')
    .send(body)
afterEach(() => vi.unstubAllEnvs())

it('rejects extra profile fields before contacting the provider', async () => {
  await ask({ ...input, profile: {} }).expect(400)
  expect(create).not.toHaveBeenCalled()
})
it('does not contact the provider without a key', async () => {
  vi.stubEnv('GROQ_API_KEY', '')
  await ask(input).expect(503)
  expect(create).not.toHaveBeenCalled()
})
it('reuses identical answers and respects the daily limit', async () => {
  vi.stubEnv('GROQ_API_KEY', 'test')
  vi.stubEnv('GROQ_DAILY_LIMIT', '1')
  create.mockResolvedValue({ choices: [{ message: { content: 'בדיקה' } }] })
  await ask(input).expect(200, { answer: 'בדיקה' })
  await ask(input).expect(200, { answer: 'בדיקה' })
  await ask({ ...input, question: 'מה חסר?' }).expect(429)
  expect(create).toHaveBeenCalledTimes(1)
})

it('blocks anonymous questions before calling the provider', async () => {
  await supertest(app).post('/api/ai/advisor').send(input).expect(401)
})

it('keeps cached answers private and does not cache provider failures', async () => {
  vi.stubEnv('GROQ_API_KEY', 'test')
  vi.stubEnv('GROQ_DAILY_LIMIT', '30')
  const other = () =>
    supertest(app)
      .post('/api/ai/advisor')
      .set('Authorization', 'Bearer other')
      .send(input)
  create.mockRejectedValueOnce(new Error('offline'))
  await other().expect(502)
  create.mockResolvedValueOnce({
    choices: [{ message: { content: 'תשובה אחרת' } }],
  })
  await other().expect(200, { answer: 'תשובה אחרת' })
})
