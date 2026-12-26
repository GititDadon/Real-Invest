import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  FULL_PAGE,
  MAX_REQUESTS_PER_LOAD,
  createFeed,
  emptyPlaces,
  feedSnapshot,
  fillFeed,
  hasMorePages,
  restoreFeed,
} from '../src/utils/propertyFeed.js'

// count sale listings with ids `${prefix}-0`, `${prefix}-1`, ...
const page = (prefix, count) =>
  Array.from({ length: count }, (_, i) => ({
    ad_id: `${prefix}-${i}`,
    price: 1000000 + i,
    deal_type: 'sale',
    location: { city: { name: prefix } },
  }))

// A fake api.get: pages[location or 'region'][page - 1], [] past the end.
// An Error in place of a place (every page) or of one page is thrown.
function fakeGet(pages, calls = []) {
  const get = async (_, { params }) => {
    calls.push({ ...params })
    const key = params.location ?? 'region'
    const answer = pages[key] instanceof Error ? pages[key] : pages[key]?.[params.page - 1]
    if (answer instanceof Error) throw answer
    return { data: { properties: answer ?? [] } }
  }
  return { get, calls }
}

// The server's answer for a place Yad2 does not know
const unknownPlace = () => Object.assign(new Error('Unknown location'), {
  response: { status: 404, data: { code: 'LOCATION_NOT_FOUND' } },
})

test('asks the cities in turn: page 1 of each, then page 2', async () => {
  const { get, calls } = fakeGet({
    A: [page('A', FULL_PAGE), page('A2', 5)],
    B: [page('B', FULL_PAGE), page('B2', 5)],
  })
  const feed = createFeed([{ location: 'A' }, { location: 'B' }])

  await fillFeed(feed, 12, get)
  assert.deepEqual(calls.map(c => [c.location, c.page]), [['A', 1]])
  assert.equal(feed.items.length, FULL_PAGE)
  assert.equal(calls[0].deal_type, 'sale')

  await fillFeed(feed, FULL_PAGE + 12, get)
  await fillFeed(feed, FULL_PAGE * 2 + 1, get)
  await fillFeed(feed, FULL_PAGE * 2 + 6, get)
  assert.deepEqual(calls.map(c => [c.location, c.page]), [
    ['A', 1], ['B', 1], ['A', 2], ['B', 2],
  ])
  // A short page is a city's last one
  assert.equal(hasMorePages(feed), false)
})

test('a short or empty page leaves the turn; one load sends at most 3 requests', async () => {
  const { get, calls } = fakeGet({ A: [], B: [page('B', 2)], C: [], D: [page('D', 3)] })
  const feed = createFeed(['A', 'B', 'C', 'D'].map(location => ({ location })))

  await fillFeed(feed, 12, get)
  assert.equal(calls.length, MAX_REQUESTS_PER_LOAD)
  assert.equal(feed.items.length, 2)
  assert.equal(hasMorePages(feed), true)

  await fillFeed(feed, 12, get)
  assert.deepEqual(calls.map(c => c.location), ['A', 'B', 'C', 'D'])
  assert.equal(feed.items.length, 5)
  assert.equal(hasMorePages(feed), false)
})

test('a failed request is asked again for the same page', async () => {
  const pages = { region: new Error('down') }
  const { get, calls } = fakeGet(pages)
  const feed = createFeed([{ region: 1 }])

  await assert.rejects(fillFeed(feed, 12, get))
  pages.region = [page('R', 3)]
  await fillFeed(feed, 12, get)
  assert.deepEqual(calls.map(c => [c.region, c.page]), [[1, 1], [1, 1]])
  assert.equal(feed.items.length, 3)
})

test('a failed page 2 keeps page 1; the retry asks the same city and page, without repeats', async () => {
  const pages = { A: [page('A', FULL_PAGE), new Error('down')] }
  const { get, calls } = fakeGet(pages)
  const feed = createFeed([{ location: 'A' }])

  await fillFeed(feed, 12, get)
  await assert.rejects(fillFeed(feed, FULL_PAGE + 12, get))
  assert.equal(feed.items.length, FULL_PAGE)
  assert.equal(hasMorePages(feed), true)

  // Kept on leaving the page and restored, then asked again: page 2 has
  // A-0 and A-1 from page 1 again
  const kept = restoreFeed(JSON.parse(JSON.stringify(feedSnapshot(feed))))
  pages.A[1] = page('A2', 5).concat(page('A', 2))
  await fillFeed(kept, FULL_PAGE + 12, get)
  assert.deepEqual(calls.map(c => [c.location, c.page]), [['A', 1], ['A', 2], ['A', 2]])
  assert.equal(kept.items.length, FULL_PAGE + 5)
  assert.equal(new Set(kept.items.map(p => p.id)).size, kept.items.length)
})

test('a preferred city Yad2 does not know is skipped, and the next cities load', async () => {
  const { get, calls } = fakeGet({ A: unknownPlace(), B: [page('B', 5)], C: [] })
  const feed = createFeed(['A', 'B', 'C'].map(location => ({ location })), { skipUnknown: true })

  await fillFeed(feed, 12, get)
  assert.deepEqual(calls.map(c => c.location), ['A', 'B', 'C'])
  assert.equal(feed.items.length, 5)
  assert.equal(hasMorePages(feed), false)
  // A (unknown) and C (no properties) have nothing to show
  assert.deepEqual(emptyPlaces(feed), ['A', 'C'])

  // Kept and restored: still skipped, never asked again
  const kept = restoreFeed(JSON.parse(JSON.stringify(feedSnapshot(feed))))
  assert.equal(kept.skipUnknown, true)
  assert.deepEqual(emptyPlaces(kept), ['A', 'C'])
})

test('skipped unknown places are not counted in the 3 requests of one load', async () => {
  const { get, calls } = fakeGet({
    A: unknownPlace(), B: unknownPlace(), C: unknownPlace(), D: [page('D', 5)],
  })
  const feed = createFeed(['A', 'B', 'C', 'D'].map(location => ({ location })), { skipUnknown: true })

  await fillFeed(feed, 12, get)
  assert.deepEqual(calls.map(c => c.location), ['A', 'B', 'C', 'D'])
  assert.equal(feed.items.length, 5)
})

test('a search or a chosen city that Yad2 does not know still fails', async () => {
  const { get } = fakeGet({ A: unknownPlace() })
  const feed = createFeed([{ location: 'A' }])
  await assert.rejects(fillFeed(feed, 12, get), /Unknown location/)
  assert.equal(hasMorePages(feed), true)
  assert.deepEqual(emptyPlaces(feed), [])
})

test('a place not asked yet, or from a list kept before counting, is not empty', () => {
  const feed = createFeed([{ location: 'A' }, { location: 'B' }])
  assert.deepEqual(emptyPlaces(feed), [])
  const old = restoreFeed({ sources: [{ params: { location: 'A' }, page: 3, done: true }], items: [{ id: 'x' }] })
  assert.equal(old.sources[0].found, null)
  assert.deepEqual(emptyPlaces(old), [])
})

test('keeps priced sales only, once each, with _id', async () => {
  const listings = [
    ...page('A', 2),
    page('A', 1)[0],
    { ad_id: 'no-price', deal_type: 'sale', price_not_published: true },
    { ad_id: 'rent', price: 5000, deal_type: 'rent' },
  ]
  const { get } = fakeGet({ A: [listings] })
  const feed = createFeed([{ location: 'A' }])

  await fillFeed(feed, 12, get)
  assert.deepEqual(feed.items.map(p => p.id), ['A-0', 'A-1'])
  assert.equal(feed.items[0]._id, 'A-0')
  assert.equal(feed.items[0].dataType, 'yad2')
})

test('a kept feed goes on from the same page and city, without repeats', async () => {
  const { get } = fakeGet({
    A: [page('A', FULL_PAGE), page('A2', 5)],
    B: [page('B', FULL_PAGE)],
  })
  const feed = createFeed([{ location: 'A' }, { location: 'B' }])
  await fillFeed(feed, 12, get)

  // Kept as JSON (sessionStorage) and restored on a return to the page
  const kept = restoreFeed(JSON.parse(JSON.stringify(feedSnapshot(feed))))
  assert.equal(kept.items.length, FULL_PAGE)
  assert.equal(hasMorePages(kept), true)

  const later = fakeGet({ A: [page('A', FULL_PAGE), page('A2', 5)], B: [page('B', 3).concat(page('A', 2))] })
  await fillFeed(kept, FULL_PAGE + 1, later.get)
  assert.deepEqual(later.calls.map(c => [c.location, c.page]), [['B', 1]])
  // A-0 and A-1 came again from B's page: kept once
  assert.equal(kept.items.length, FULL_PAGE + 3)
})

test('restoreFeed refuses what is not a kept feed', () => {
  assert.equal(restoreFeed(null), null)
  assert.equal(restoreFeed({ sources: [], items: [] }), null)
  assert.equal(restoreFeed({ sources: [{ params: {} }] }), null)
  const feed = restoreFeed({ sources: [{ params: { region: 1 }, page: -2 }], cursor: 9, items: [{ id: 'x' }, { id: 'x' }, null] })
  assert.equal(feed.sources[0].page, 1)
  assert.equal(feed.cursor, 0)
  assert.equal(feed.items.length, 1)
})
