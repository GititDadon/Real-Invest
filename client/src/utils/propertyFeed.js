import { isPricedSale, normalizeYad2Property } from './yad2Property.js'

// A full page of GET /api/properties; a shorter page is the source's last
export const FULL_PAGE = 40
// The server accepts pages up to 500 and turns a larger one into page 1
const LAST_PAGE = 500
// Requests one "load more" may send, so a click never spends many credits
export const MAX_REQUESTS_PER_LOAD = 3

/**
 * A paged list of sale listings from one or more searches (sources), each a
 * set of GET /api/properties params such as { location: 'חיפה' } or
 * { region: 1 }. Sources are asked in turn: page 1 of each, then page 2 of
 * each, and so on. A source leaves the turn after its last page.
 * skipUnknown (the preferred cities): a place Yad2 does not know leaves the
 * turn instead of failing the list. Each source counts its new properties
 * (found).
 */
export function createFeed(sources, { skipUnknown = false } = {}) {
  return {
    sources: sources.map(params => ({ params, page: 1, done: false, found: 0 })),
    cursor: 0,
    skipUnknown,
    ids: new Set(),
    items: [],
    controller: new AbortController(),
  }
}

/** What a feed needs to go on later from where it is, as plain JSON. */
export function feedSnapshot(feed) {
  return {
    sources: feed.sources.map(({ params, page, done, found }) => ({ params, page, done, found })),
    cursor: feed.cursor,
    skipUnknown: feed.skipUnknown,
    items: feed.items,
  }
}

/**
 * A feed that goes on from a feedSnapshot(): the next page of each source,
 * in the same turn, without the properties it already has. Null when the
 * snapshot is not one.
 */
export function restoreFeed(snapshot) {
  if (
    !Array.isArray(snapshot?.sources) ||
    !snapshot.sources.length ||
    !Array.isArray(snapshot.items)
  ) {
    return null
  }
  const feed = createFeed([], { skipUnknown: Boolean(snapshot.skipUnknown) })
  feed.sources = snapshot.sources.map(source => ({
    params: source?.params ?? {},
    page: Number.isInteger(source?.page) && source.page > 0 ? source.page : 1,
    done: Boolean(source?.done),
    // Unknown in a list kept before it was counted
    found: Number.isInteger(source?.found) && source.found >= 0 ? source.found : null,
  }))
  feed.cursor =
    Number.isInteger(snapshot.cursor) && snapshot.cursor < feed.sources.length
      ? Math.max(snapshot.cursor, 0)
      : 0
  for (const item of snapshot.items) {
    if (item?.id != null && !feed.ids.has(item.id)) {
      feed.ids.add(item.id)
      feed.items.push(item)
    }
  }
  return feed
}

function nextSourceIndex(feed) {
  const count = feed.sources.length
  for (let step = 0; step < count; step++) {
    const index = (feed.cursor + step) % count
    if (!feed.sources[index].done) return index
  }
  return -1
}

/** True while some source may still have another page. */
export function hasMorePages(feed) {
  return nextSourceIndex(feed) !== -1
}

/**
 * The places that have nothing to show: asked to the end (or unknown to
 * Yad2) with no properties found. A place not asked yet is not one.
 */
export function emptyPlaces(feed) {
  return feed.sources
    .filter(source => source.done && source.found === 0 && source.params.location)
    .map(source => source.params.location)
}

const isUnknownPlace = error =>
  error?.response?.data?.code === 'LOCATION_NOT_FOUND'

function toProperties(listings) {
  return listings.filter(isPricedSale).map(listing => {
    const property = normalizeYad2Property(listing, 'yad2')
    return { ...property, _id: property.id }
  })
}

// Asks the next source for its next page and adds the new properties.
// The feed moves on only after a success, so a retry asks for the same page.
// With skipUnknown, a place Yad2 does not know leaves the turn ('skipped').
async function loadNextPage(feed, get, signal) {
  const index = nextSourceIndex(feed)
  const source = feed.sources[index]
  let data
  try {
    ({ data } = await get('/properties', {
      params: { ...source.params, deal_type: 'sale', page: source.page },
      signal,
      timeout: 15000,
    }))
  } catch (error) {
    if (!feed.skipUnknown || !isUnknownPlace(error)) throw error
    source.done = true
    feed.cursor = (index + 1) % feed.sources.length
    return 'skipped'
  }
  if (!Array.isArray(data?.properties)) throw new Error('Missing properties')

  source.page += 1
  if (data.properties.length < FULL_PAGE || source.page > LAST_PAGE) {
    source.done = true
  }
  feed.cursor = (index + 1) % feed.sources.length

  for (const property of toProperties(data.properties)) {
    if (!feed.ids.has(property.id)) {
      feed.ids.add(property.id)
      feed.items.push(property)
      if (source.found !== null) source.found += 1
    }
  }
  return 'loaded'
}

/**
 * Loads pages until the feed holds `target` properties, it has no more
 * pages, or MAX_REQUESTS_PER_LOAD requests were sent. `get` is api.get;
 * `signal` cancels the requests (the feed's own controller by default).
 * A skipped unknown place is not counted: it is asked once, and the server
 * remembers it without asking Yad2 again.
 * Throws on a failed request (what was loaded before it stays).
 */
export async function fillFeed(feed, target, get, signal = feed.controller.signal) {
  let requests = 0
  while (
    feed.items.length < target &&
    hasMorePages(feed) &&
    requests < MAX_REQUESTS_PER_LOAD
  ) {
    if (await loadNextPage(feed, get, signal) === 'loaded') requests += 1
  }
}
