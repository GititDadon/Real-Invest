import test from 'node:test'
import assert from 'node:assert/strict'
import { analysisSavesDone, queueAnalysisSave } from '../src/services/analysisSaveQueue.js'
import { analysisTime, analysisWhen } from '../src/utils/analysisDisplay.js'

const later = (ms, value) => new Promise(resolve => setTimeout(() => resolve(value), ms))

test('saves run one after another, in the order they were queued', async () => {
  const order = []
  const first = queueAnalysisSave(async () => {
    await later(20)
    order.push('first')
    return 1
  })
  const second = queueAnalysisSave(async () => {
    order.push('second')
    return 2
  })

  assert.equal(await first, 1)
  assert.equal(await second, 2)
  assert.deepEqual(order, ['first', 'second'])
})

test('the history waits for a save started just before (leaving the analysis page)', async () => {
  const order = []
  queueAnalysisSave(async () => {
    await later(20)
    order.push('save')
  })

  await analysisSavesDone()
  order.push('list')

  assert.deepEqual(order, ['save', 'list'])
})

test('a failed save rejects its caller only; the next saves and the history go on', async () => {
  const failed = queueAnalysisSave(async () => {
    throw new Error('network')
  })
  const next = queueAnalysisSave(async () => 'ok')

  await assert.rejects(failed, /network/)
  assert.equal(await next, 'ok')
  await analysisSavesDone()
})

test('the history order is the last opening, else the last change', () => {
  const opened = { lastOpenedAt: '2026-12-27T10:00:00Z', updatedAt: '2026-12-20T10:00:00Z' }
  const old = { updatedAt: '2026-12-20T10:00:00Z', createdAt: '2026-12-01T10:00:00Z' }

  assert.equal(analysisTime(opened), Date.parse('2026-12-27T10:00:00Z'))
  assert.equal(analysisTime(old), Date.parse('2026-12-20T10:00:00Z'))
  assert.ok(Number.isNaN(analysisTime({})))
})

test('the card shows when the analysis was last opened', () => {
  const now = new Date(2026, 11, 27, 18, 0)
  const opened = {
    lastOpenedAt: new Date(2026, 11, 27, 14, 52).toISOString(),
    updatedAt: new Date(2026, 11, 20, 9, 0).toISOString(),
  }

  assert.match(analysisWhen(opened, now), /^היום, /)
  assert.equal(analysisWhen({}, now), '')
})
