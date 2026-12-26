import { test, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import {
  clearCompareSessions,
  compareSessionKeys,
  createRentEstimateCache,
  defaultSelection,
  readCompareState,
  restoreSelection,
  writeCompareState,
} from '../src/utils/compareSession.js'

// A minimal sessionStorage for node
function fakeStorage() {
  const data = new Map()
  return {
    get length() { return data.size },
    key: index => [...data.keys()][index] ?? null,
    getItem: key => (data.has(key) ? data.get(key) : null),
    setItem: (key, value) => data.set(key, String(value)),
    removeItem: key => data.delete(key),
  }
}

const METRICS = ['grossYield', 'price', 'monthlyRent']
const read = key => readCompareState(key, { maxProperties: 3, metrics: METRICS })

beforeEach(() => {
  globalThis.window = { sessionStorage: fakeStorage() }
})

test('each user has their own keys for the page and the rent estimates', () => {
  assert.deepEqual(compareSessionKeys({ _id: 'u1', email: 'a@b.c' }), {
    state: 'realvest.compare.state.u1',
    rent: 'realvest.compare.rent.u1',
  })
  const first = compareSessionKeys({ _id: 'u1' })
  writeCompareState(first.state, {
    selectedIds: ['a'], monthlyInputs: {}, importedProperties: [], chartMetric: 'price',
  })
  assert.equal(read(compareSessionKeys({ _id: 'u2' }).state), null)
  assert.deepEqual(read(first.state).selectedIds, ['a'])
})

test('nothing kept, broken JSON or a non-object: no kept page', () => {
  const { state } = compareSessionKeys({ _id: 'u1' })
  assert.equal(read(state), null)
  window.sessionStorage.setItem(state, '{broken')
  assert.equal(read(state), null)
  window.sessionStorage.setItem(state, '[1,2]')
  assert.equal(read(state), null)
})

test('the page comes back as it was written', () => {
  const { state } = compareSessionKeys({ _id: 'u1' })
  const page = {
    selectedIds: ['a', 'b'],
    monthlyInputs: { a: { monthlyRent: '4500', monthlyExpenses: '300' }, b: { monthlyRent: '' } },
    importedProperties: [{ id: 'b', city: 'חיפה', price: 900000 }],
    chartMetric: 'monthlyRent',
  }
  writeCompareState(state, page)
  assert.deepEqual(read(state), page)
})

test('a kept page is checked field by field', () => {
  const { state } = compareSessionKeys({ _id: 'u1' })
  window.sessionStorage.setItem(state, JSON.stringify({
    selectedIds: ['a', 'a', '', null, 'b', 'c', 'd'],
    monthlyInputs: { a: { monthlyRent: 4500, monthlyExpenses: '0', other: 'x' }, b: 'no', c: {} },
    importedProperties: [{ id: 'x' }, { id: 'x', city: 'שוב' }, { city: 'בלי מזהה' }, 'no'],
    chartMetric: 'nothing',
  }))
  assert.deepEqual(read(state), {
    selectedIds: ['a', 'b', 'c'],
    monthlyInputs: { a: { monthlyExpenses: '0' } },
    importedProperties: [{ id: 'x' }],
    chartMetric: 'grossYield',
  })
})

test('the default is only the property saved last (the list is newest first)', () => {
  assert.deepEqual(defaultSelection([{ id: 'new' }, { id: 'old' }, { id: 'older' }]), ['new'])
  assert.deepEqual(defaultSelection([]), [])
})

test('a property no longer saved leaves the comparison; one from a link stays', () => {
  const kept = {
    selectedIds: ['gone', 'saved', 'linked'],
    importedProperties: [{ id: 'linked' }],
  }
  assert.deepEqual(restoreSelection(kept, [{ id: 'saved' }, { id: 'other' }]), ['saved', 'linked'])
})

test('rent estimates are kept for the next visit; failures are not', () => {
  const { rent } = compareSessionKeys({ _id: 'u1' })
  const cache = createRentEstimateCache(rent)
  const estimate = { amount: 5200, method: 'comparables', count: 4 }
  cache.set('a~חיפה', { estimate, failed: false })
  cache.set('b~חיפה', { estimate: null, failed: false })
  cache.set('c~חיפה', { estimate: null, failed: true })
  cache.set('d~חיפה', { estimate: { amount: 0 }, failed: false })

  const next = createRentEstimateCache(rent)
  assert.deepEqual(next.get('a~חיפה'), { estimate, failed: false })
  assert.deepEqual(next.get('b~חיפה'), { estimate: null, failed: false })
  assert.equal(next.get('c~חיפה'), undefined)
  assert.equal(next.get('d~חיפה'), undefined)
})

test('at most 50 rent estimates: the oldest go first', () => {
  const { rent } = compareSessionKeys({ _id: 'u1' })
  const cache = createRentEstimateCache(rent)
  for (let index = 0; index < 52; index += 1) {
    cache.set(`p${index}`, { estimate: { amount: 1000 + index }, failed: false })
  }
  const next = createRentEstimateCache(rent)
  assert.equal(next.get('p0'), undefined)
  assert.equal(next.get('p1'), undefined)
  assert.equal(next.get('p2').estimate.amount, 1002)
  assert.equal(next.get('p51').estimate.amount, 1051)
})

test('logout clears every kept comparison and estimate, and nothing else', () => {
  const storage = window.sessionStorage
  for (const id of ['u1', 'u2']) {
    const keys = compareSessionKeys({ _id: id })
    writeCompareState(keys.state, {
      selectedIds: [], monthlyInputs: {}, importedProperties: [], chartMetric: 'price',
    })
    createRentEstimateCache(keys.rent).set('a', { estimate: null, failed: false })
  }
  storage.setItem('realvest.properties.u1', '{}')
  clearCompareSessions()
  assert.equal(storage.length, 1)
  assert.equal(storage.key(0), 'realvest.properties.u1')
})

test('without storage the page starts from its default and nothing throws', () => {
  globalThis.window = {
    get sessionStorage() { throw new Error('blocked') },
  }
  const keys = compareSessionKeys({ _id: 'u1' })
  assert.equal(read(keys.state), null)
  assert.doesNotThrow(() => writeCompareState(keys.state, {
    selectedIds: ['a'], monthlyInputs: {}, importedProperties: [], chartMetric: 'price',
  }))
  const cache = createRentEstimateCache(keys.rent)
  assert.doesNotThrow(() => cache.set('a', { estimate: null, failed: false }))
  assert.deepEqual(cache.get('a'), { estimate: null, failed: false })
  assert.doesNotThrow(() => clearCompareSessions())
})
