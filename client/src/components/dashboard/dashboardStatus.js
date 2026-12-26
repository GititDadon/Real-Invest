import money from '../../utils/formatCurrency.js'

// The dashboard's one line under the tabs: what the search, the opportunity
// map and the list show now. Pure, so every case is tested
// (tests/dashboardStatus.test.js). The design is in docs/MESSAGES_DESIGN.md.

// What Yad2 returns without a city (the server's default)
export const DEFAULT_AREA = 'מרכז והשרון'

// Plain words only: a missing or rejected key is "not available now"
const AI_ERRORS = {
  quota: 'מכסת הבקשות ל־AI מוגבלת כרגע',
  unsupported: 'ה־AI לא הצליח לפרש את כל תנאי הבקשה',
  query: 'יש להזין בין 2 ל־350 תווים',
}
const AI_UNAVAILABLE = 'חיפוש ה־AI לא זמין כרגע'

/** "חיפה", "חיפה ובאר שבע", "עכו, חיפה ובאר שבע", each with a prefix. */
export function joinPlaces(places, prefix = '') {
  const named = places.map(place => prefix + place)
  if (named.length < 2) return named[0] ?? ''
  return named.slice(0, -1).join(', ') + ' ו' + named[named.length - 1]
}

const shown = count => (count === 1 ? 'מוצג נכס אחד' : `מוצגים ${count} נכסים`)
const found = count => (count === 1 ? 'נמצא נכס אחד' : `נמצאו ${count} נכסים`)

/** The tags of an AI search: "חיפה · עד 2,000,000 ₪ · תזרים חיובי". */
export function searchTags(f) {
  if (!f) return ''
  return [
    ...(f.propertyTypes ?? []),
    ...(f.places ?? []),
    f.region,
    f.minRooms && (f.minRooms === f.maxRooms ? f.minRooms + ' חדרים' : 'מ־' + f.minRooms + ' חדרים'),
    f.maxRooms && f.minRooms !== f.maxRooms && 'עד ' + f.maxRooms + ' חדרים',
    f.minPrice != null && 'מ־' + money(f.minPrice),
    f.maxPrice != null && 'עד ' + money(f.maxPrice),
    f.myBudget && 'בתקציב שלי',
    f.equity != null && 'הון עצמי ' + money(f.equity),
    f.positive && 'תזרים חיובי',
    f.minYield != null && 'תשואה ברוטו מ־' + f.minYield + '%',
  ].filter(Boolean).join(' · ')
}

/**
 * Where a search without a city looked: searchedIn is
 * { kind: 'preferred', places }, { kind: 'default' } or
 * { kind: 'region', name, places, total } (Yad2 is asked for four cities).
 * Null for a search that names its cities.
 */
export function searchedNote(searchedIn) {
  if (!searchedIn) return ''
  const { kind, places = [] } = searchedIn
  if (kind === 'preferred') return `לא צוינה עיר, ולכן החיפוש נעשה בערים המועדפות: ${joinPlaces(places)}.`
  if (kind === 'default') return `לא צוינה עיר, ולכן החיפוש נעשה ב${DEFAULT_AREA}.`
  if (kind === 'region') {
    const total = searchedIn.total ?? places.length
    return total > places.length
      ? `ב${searchedIn.name} נבדקו ${places.length} מתוך ${total} ערים: ${joinPlaces(places)}.`
      : `ב${searchedIn.name} נבדקו הערים ${joinPlaces(places)}.`
  }
  return ''
}

/**
 * The line, or null when there is nothing to say (the list's empty box
 * explains an empty list). Returns { tone, text, action }:
 * tone 'help' (grey), 'info' or 'error'; action 'retry', 'unpick',
 * 'profile' (choose cities) or 'local' (leave the AI search), or none.
 * An error comes first, then a property picked on the map, then the source.
 */
export function describeStatus({
  busy = false,
  loading = false,
  query = '',
  ai = null,
  filter = 'preferred',
  count = 0,
  preferred = [],
  failedPlaces = [],
  emptyPlaces = [],
  fallbackFrom = null,
  budget = null,
  picked = false,
  tooManyPlaces = false,
  estimatedRent = false,
  searchedIn = null,
}) {
  if (busy) return { tone: 'help', text: 'מפענחים את בקשת החיפוש…' }
  if (loading) return { tone: 'help', text: 'טוענים נכסים…' }

  if (failedPlaces.length) {
    const rest = count ? ` ${shown(count)} מהשאר.` : ''
    return {
      tone: 'error',
      text: `הנכסים ${joinPlaces(failedPlaces, 'מ')} לא נטענו.${rest}`,
      action: 'retry',
    }
  }

  if (picked) {
    return {
      tone: 'info',
      text: 'הנכס שבחרתם במפה מוצג ראשון, ואחריו הנכסים הקרובים אליו במפה.',
      action: 'unpick',
    }
  }

  const notes = [
    tooManyPlaces && 'החיפוש מוגבל לארבעה מקומות.',
    estimatedRent && 'התזרים והתשואה מבוססים על שכירות משוערת.',
  ].filter(Boolean)
  const withNotes = text => [text, ...notes].filter(Boolean).join(' ')

  if (query) {
    const aiNote = ai?.error
      ? `${AI_ERRORS[ai.error] || AI_UNAVAILABLE}, ולכן החיפוש נעשה בלי AI.`
      : ''
    const tags = ai?.filters ? searchTags(ai.filters) : ''
    const text = withNotes([
      count ? `${found(count)} לחיפוש ״${query}״.` : '',
      // With no results the empty box says where the search looked
      count ? searchedNote(searchedIn) : '',
      aiNote,
      tags && `RealVest AI${ai.adjusted ? ' (תנאים מעודכנים)' : ''}: ${tags}.`,
    ].filter(Boolean).join(' '))
    if (!text) return null
    return { tone: 'help', text, ...(tags && { action: 'local' }) }
  }

  if (filter === 'favorites') {
    return count ? { tone: 'help', text: `${shown(count)} מהנכסים השמורים.` } : null
  }

  if (filter === 'budget') {
    if (budget == null || !count) return null
    const from = preferred.length ? 'מהערים המועדפות' : 'מ' + DEFAULT_AREA
    return { tone: 'help', text: withNotes(`${shown(count)} ${from}, עד התקציב שלכם (${money(budget)}).`) }
  }

  if (filter === 'preferred') {
    if (!preferred.length || !count) return null
    if (emptyPlaces.length) {
      const withListings = preferred.filter(place => !emptyPlaces.includes(place))
      return {
        tone: 'help',
        text: withNotes(
          `${shown(count)} ${joinPlaces(withListings, 'מ')}. ${joinPlaces(emptyPlaces, 'ב')} אין כרגע נכסים למכירה.`,
        ),
      }
    }
    return { tone: 'help', text: withNotes(`${shown(count)} מהערים המועדפות: ${preferred.join(', ')}.`) }
  }

  // "כל הנכסים": Yad2 without a city
  if (fallbackFrom?.length) {
    return {
      tone: 'info',
      text: `בערים המועדפות (${fallbackFrom.join(', ')}) אין כרגע נכסים למכירה, ולכן מוצגים נכסים מ${DEFAULT_AREA}.`,
    }
  }
  if (!preferred.length) {
    return {
      tone: 'info',
      text: `עדיין לא בחרתם ערים מועדפות, ולכן מוצגים נכסים מ${DEFAULT_AREA}.`,
      action: 'profile',
    }
  }
  return count
    ? { tone: 'help', text: withNotes(`${shown(count)} מ${DEFAULT_AREA}, בלי סינון לפי עיר.`) }
    : null
}

/**
 * The list's empty box, when nothing is shown: { title, text, action }.
 * action: 'profile', 'all' (show all properties) or none.
 */
export function describeEmpty({
  query = '',
  filter = 'preferred',
  preferred = [],
  budget = null,
  equity = null,
  criteria = null,
  failed = false,
  searchedIn = null,
}) {
  if (criteria?.positive && equity == null) {
    return { title: 'חסר הון עצמי בפרופיל', text: 'לסינון לפי תזרים יש להשלים הון עצמי.', action: 'profile' }
  }
  if ((criteria?.myBudget || (!query && filter === 'budget')) && budget == null) {
    return { title: 'עדיין אין תקציב בפרופיל', text: 'כדי לסנן לפי תקציב, יש להשלים תקציב השקעה.', action: 'profile' }
  }
  if (query) {
    return {
      title: `לא נמצאו נכסים לחיפוש ״${query}״`,
      text: [searchedNote(searchedIn), 'נסו עיר אחרת, מחיר גבוה יותר או פחות תנאים.'].filter(Boolean).join(' '),
    }
  }
  if (failed) return { title: 'אין נכסים להצגה', text: 'חלק מהנתונים לא נטענו.' }
  if (filter === 'favorites') {
    return { title: 'עדיין לא שמרתם נכסים', text: 'לחצו על סימן השמירה בכרטיס נכס, והוא יופיע כאן.' }
  }
  if (filter === 'preferred' && !preferred.length) {
    return { title: 'עדיין לא נבחרו ערים מועדפות', text: 'אפשר לבחור ערים בפרופיל, או לחפש בשורה למעלה.', action: 'profile' }
  }
  if (filter === 'preferred') {
    return { title: 'בערים המועדפות אין כרגע נכסים למכירה', text: `אפשר להציג נכסים מ${DEFAULT_AREA}.`, action: 'all' }
  }
  if (filter === 'budget') {
    return { title: 'אין נכסים עד התקציב שלכם', text: 'נסו את "כל הנכסים" או חיפוש.' }
  }
  return { title: 'אין נכסים להצגה', text: 'נסו לשונית אחרת או חיפוש.' }
}
