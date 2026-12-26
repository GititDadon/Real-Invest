import test from 'node:test'
import assert from 'node:assert/strict'
import {
  describeEmpty,
  describeStatus,
  joinPlaces,
  searchTags,
} from '../src/components/dashboard/dashboardStatus.js'
import { loadMarket } from '../src/components/dashboard/market.js'

const preferred = ['חיפה', 'באר שבע']

test('joins places with "ו" before the last one', () => {
  assert.equal(joinPlaces(['חיפה']), 'חיפה')
  assert.equal(joinPlaces(['חיפה', 'באר שבע'], 'מ'), 'מחיפה ומבאר שבע')
  assert.equal(joinPlaces(['עכו', 'חיפה', 'באר שבע'], 'ב'), 'בעכו, בחיפה ובבאר שבע')
  assert.equal(joinPlaces([]), '')
})

test('default: the preferred cities and their count', () => {
  const line = describeStatus({ filter: 'preferred', count: 5, preferred })
  assert.deepEqual(line, { tone: 'help', text: 'מוצגים 5 נכסים מהערים המועדפות: חיפה, באר שבע.' })
  assert.match(describeStatus({ filter: 'preferred', count: 1, preferred }).text, /^מוצג נכס אחד/)
})

test('a preferred city with no listings is named in the same line', () => {
  const line = describeStatus({ filter: 'preferred', count: 3, preferred, emptyPlaces: ['באר שבע'] })
  assert.equal(line.text, 'מוצגים 3 נכסים מחיפה. בבאר שבע אין כרגע נכסים למכירה.')
})

test('a failed city comes first, red, with a retry, even over a pick', () => {
  const line = describeStatus({ filter: 'preferred', count: 3, preferred, failedPlaces: ['באר שבע'], picked: true })
  assert.equal(line.tone, 'error')
  assert.equal(line.action, 'retry')
  assert.equal(line.text, 'הנכסים מבאר שבע לא נטענו. מוצגים 3 נכסים מהשאר.')
})

test('a property picked on the map replaces the source line', () => {
  const line = describeStatus({ filter: 'all', count: 8, preferred, picked: true })
  assert.equal(line.action, 'unpick')
  assert.match(line.text, /^הנכס שבחרתם במפה מוצג ראשון/)
})

test('loading and an AI search in progress', () => {
  assert.equal(describeStatus({ loading: true }).text, 'טוענים נכסים…')
  assert.equal(describeStatus({ busy: true, loading: true }).text, 'מפענחים את בקשת החיפוש…')
})

test('a search: its count, the AI tags with a way back to the local search', () => {
  assert.equal(describeStatus({ query: 'חיפה', count: 3 }).text, 'נמצאו 3 נכסים לחיפוש ״חיפה״.')
  const ai = { filters: { places: ['חיפה'], maxPrice: 2000000, minRooms: null, maxRooms: null, minPrice: null, equity: null, minYield: null } }
  const line = describeStatus({ query: 'חיפה עד 2 מיליון', count: 2, ai })
  assert.equal(line.action, 'local')
  assert.match(line.text, /RealVest AI: חיפה · עד/)
  // No results: the list's empty box explains, no line
  assert.equal(describeStatus({ query: 'ירושלים', count: 0 }), null)
  assert.match(describeStatus({ query: 'x', count: 0, ai: { error: 'quota' } }).text, /ולכן החיפוש נעשה בלי AI/)
})

test('a search over four places says so in the same line', () => {
  const line = describeStatus({ query: 'א או ב או ג או ד או ה', count: 4, tooManyPlaces: true })
  assert.match(line.text, /^נמצאו 4 נכסים.* החיפוש מוגבל לארבעה מקומות\.$/)
})

test('"כל הנכסים": no preferred cities, a fall back, or simply all', () => {
  const none = describeStatus({ filter: 'all', count: 6, preferred: [] })
  assert.equal(none.action, 'profile')
  assert.match(none.text, /עדיין לא בחרתם ערים מועדפות/)
  const fallback = describeStatus({ filter: 'all', count: 6, preferred, fallbackFrom: preferred })
  assert.equal(fallback.text, 'בערים המועדפות (חיפה, באר שבע) אין כרגע נכסים למכירה, ולכן מוצגים נכסים ממרכז והשרון.')
  assert.equal(describeStatus({ filter: 'all', count: 6, preferred }).text, 'מוצגים 6 נכסים ממרכז והשרון, בלי סינון לפי עיר.')
})

test('budget and saved tabs; nothing to say when the list is empty', () => {
  assert.match(describeStatus({ filter: 'budget', count: 2, preferred, budget: 2500000 }).text, /^מוצגים 2 נכסים מהערים המועדפות, עד התקציב שלכם/)
  assert.equal(describeStatus({ filter: 'budget', count: 0, preferred, budget: null }), null)
  assert.equal(describeStatus({ filter: 'favorites', count: 2 }).text, 'מוצגים 2 נכסים מהנכסים השמורים.')
  assert.equal(describeStatus({ filter: 'favorites', count: 0 }), null)
  assert.equal(describeStatus({ filter: 'preferred', count: 0, preferred: [] }), null)
})

test('the empty box says why, once', () => {
  assert.equal(describeEmpty({ filter: 'budget', budget: null }).action, 'profile')
  assert.equal(describeEmpty({ query: 'ירושלים' }).title, 'לא נמצאו נכסים לחיפוש ״ירושלים״')
  assert.equal(describeEmpty({ filter: 'favorites' }).title, 'עדיין לא שמרתם נכסים')
  assert.equal(describeEmpty({ filter: 'preferred', preferred: [] }).action, 'profile')
  assert.equal(describeEmpty({ filter: 'preferred', preferred }).action, 'all')
  assert.equal(describeEmpty({ query: 'x', criteria: { positive: true }, equity: null }).title, 'חסר הון עצמי בפרופיל')
})

test('search tags list every condition', () => {
  const tags = searchTags({ places: ['נתניה'], region: null, minRooms: 4, maxRooms: 4, minPrice: null, maxPrice: 3000000, myBudget: false, equity: null, positive: true, minYield: null })
  assert.match(tags, /^נתניה · 4 חדרים · עד .* · תזרים חיובי$/)
})

test('loadMarket names the cities that have no listings for sale', async () => {
  const get = async (_, { params }) => ({
    data: { properties: params.location === 'עכו' || params.deal_type === 'rent' ? [] : [{ ad_id: params.location, price: 1000000 }] },
  })
  const result = await loadMarket(get, ['חיפה', 'עכו'], new AbortController().signal)
  assert.deepEqual(result.emptyPlaces, ['עכו'])
  assert.deepEqual(result.locations, ['חיפה', 'עכו'])
})

test('a search without a city says where it looked', () => {
  const inPreferred = { kind: 'preferred', places: ['חיפה', 'עכו'] }
  assert.match(describeStatus({ query: '3 חדרים', count: 2, searchedIn: inPreferred }).text,
    /לא צוינה עיר, ולכן החיפוש נעשה בערים המועדפות: חיפה ועכו\./)
  assert.match(describeStatus({ query: '3 חדרים', count: 2, searchedIn: { kind: 'default' } }).text,
    /לא צוינה עיר, ולכן החיפוש נעשה במרכז והשרון\./)
  // With no results the empty box says it, not the line
  assert.equal(describeStatus({ query: '3 חדרים', count: 0, searchedIn: inPreferred }), null)
  assert.match(describeEmpty({ query: '3 חדרים', searchedIn: inPreferred }).text, /בערים המועדפות: חיפה ועכו/)
  assert.doesNotMatch(describeStatus({ query: 'חיפה', count: 2 }).text, /לא צוינה עיר/)
})

test('a region search names the cities it checked', () => {
  const south = { kind: 'region', name: 'דרום', places: ['אשקלון', 'אשדוד', 'באר שבע', 'נתיבות'], total: 13 }
  assert.match(describeStatus({ query: 'בדרום', count: 5, searchedIn: south }).text,
    /בדרום נבדקו 4 מתוך 13 ערים: אשקלון, אשדוד, באר שבע ונתיבות\./)
  const jerusalem = { kind: 'region', name: 'ירושלים והסביבה', places: ['ירושלים', 'בית שמש', 'מודיעין'], total: 3 }
  assert.match(describeStatus({ query: 'x', count: 1, searchedIn: jerusalem }).text,
    /בירושלים והסביבה נבדקו הערים ירושלים, בית שמש ומודיעין\./)
})

test('AI errors use plain words, never the provider or the key', () => {
  for (const error of ['missing_key', 'invalid_key', 'other']) {
    const { text } = describeStatus({ query: 'x', count: 1, ai: { error } })
    assert.match(text, /חיפוש ה־AI לא זמין כרגע, ולכן החיפוש נעשה בלי AI\./)
    assert.doesNotMatch(text, /Groq|מפתח/)
  }
})

test('search tags show the property type', () => {
  assert.equal(searchTags({ propertyTypes: ['דירת גן'], places: ['חיפה'] }), 'דירת גן · חיפה')
})
