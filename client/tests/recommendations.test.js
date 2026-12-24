import { test } from 'node:test'
import assert from 'node:assert/strict'
import { recommendAlternatives } from '../src/components/dashboard/recommendations.js'
const f = { places: ['דימונה'], region: null, minRooms: 2, maxRooms: 4, minPrice: null, maxPrice: 950000, equity: 300000, minYield: 4.5, positive: false, myBudget: false, unsupported: false }
const terms = { equity: 300000 }
const item = { city: 'דימונה', price: 1000000, rooms: 3, rent: 4000 }
const run = (items, filters = f, budget = 0) => recommendAlternatives(items, filters, terms, budget)
test('minimal price change preserves other constraints', () => { const [a] = run([item, {...item, price: 1100000}]); assert.equal(a.next, 1000000); assert.equal(a.count, 1); assert.deepEqual(a.filters, {...f, maxPrice: 1000000}) })
test('no alternatives when exact match exists', () => assert.deepEqual(run([{...item, price: 900000}]), []))
test('never invent rent or change city', () => assert.deepEqual(run([{...item, rent: 0}, {...item, city: 'חיפה'}]), []))
test('saved budget remains binding', () => assert.deepEqual(run([item], {...f, myBudget: true}, 950000), []))
test('yield alternative is grounded and rounded down', () => { const [a] = run([{...item, price: 900000, rent: 3000}]); assert.equal(a.key, 'minYield'); assert.equal(a.next, 4); assert.equal(a.count, 1) })
test('unsupported and multiple mismatches produce no suggestions', () => { assert.deepEqual(run([item], {...f, unsupported: true}), []); assert.deepEqual(run([{...item, rooms: 5}]), []) })
test('room change preserves price and yield', () => { const [a] = run([{...item, price: 900000, rooms: 5}]); assert.equal(a.key, 'maxRooms'); assert.equal(a.next, 5) })
