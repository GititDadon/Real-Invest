import { test, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import {
  clearPropertiesSessions,
  propertiesSessionKey,
  readPropertiesSession,
  writePropertiesSession,
} from '../src/utils/propertiesSession.js'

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

beforeEach(() => {
  globalThis.window = { sessionStorage: fakeStorage() }
})

test('keeps one page per user and reads it back', () => {
  const key = propertiesSessionKey({ _id: 'u1', email: 'a@b.c' })
  assert.equal(key, 'realvest.properties.u1')
  writePropertiesSession(key, { filters: { selectedCity: 'ירושלים' } })
  assert.deepEqual(readPropertiesSession(key), { filters: { selectedCity: 'ירושלים' } })
  assert.equal(readPropertiesSession(propertiesSessionKey({ _id: 'u2' })), null)
})

test('logout clears every kept page and nothing else', () => {
  const storage = window.sessionStorage
  writePropertiesSession('realvest.properties.u1', { a: 1 })
  writePropertiesSession('realvest.properties.u2', { a: 2 })
  storage.setItem('realvest.dashboard.return.u1', '{}')
  clearPropertiesSessions()
  assert.equal(storage.length, 1)
  assert.equal(storage.getItem('realvest.dashboard.return.u1'), '{}')
})

test('broken or blocked storage never throws', () => {
  window.sessionStorage.setItem('realvest.properties.u1', '{not json')
  assert.equal(readPropertiesSession('realvest.properties.u1'), null)
  globalThis.window = {
    get sessionStorage() { throw new Error('blocked') },
  }
  assert.equal(readPropertiesSession('k'), null)
  assert.doesNotThrow(() => writePropertiesSession('k', {}))
  assert.doesNotThrow(() => clearPropertiesSessions())
})
