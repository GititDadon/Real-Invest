import { cityRegions } from '../../data/cities.js'
import rentData from '../../data/cbsRent.json' with { type: 'json' }
import { normalizeCityName } from '../../utils/rentEstimate.js'

export const regions = Object.fromEntries(cityRegions.map(({ name, cities }) =>
  [name, [...new Set([...cities, ...(rentData.cityDistricts[name] ?? [])])]],
))
const names = [...new Set([
  ...cityRegions.flatMap(group => group.cities),
  ...Object.values(rentData.cityDistricts).flat(),
  ...Object.keys(rentData.averageRent),
])].sort((a, b) => b.length - a.length)

function amount(value, unit) {
  return Number(value || 1) * (unit === 'אלף' ? 1000 : unit ? 1e6 : 1)
}

const fragment = /^(?:או|של|עד|עם|בלי|בין|וגם|גם|ללא|מעל|מתחת|לפחות|יותר|פחות|רק|כמו|אזורי|הון|עצמי|תקציב|מחיר|יקר|זול|זולה|תשואה|תזרים|מיליון|מליון|מיליונים|אלף|חצי|וחצי|שקל|שקלים|קומה|קומת|מעלית|חניה|מרפסת|גינה|גג|בריכה|ממ״ד|קרבת|מרכזית|חדר(?:ים)?|נכס|נכסים|דירה|דירות|עיר|יישוב|מיקום|חיפוש|מחפש|רחוב|שכונה|שכונת|אזור|במחיר|בתקציב|בסכום|בשווי|בגובה|בגודל|בשטח|בטווח)$/

export function validLocation(value) {
  const normalized = normalizeCityName(value)
  if (names.includes(normalized)) return true
  const words = normalized.split(' ')
  return words.length <= 5 && words.every(word =>
    /^[א-ת]{2,}(?:[׳״'"][א-ת]*)?$/.test(word) && !fragment.test(word) &&
    !fragment.test(word.replace(/^ו/, '')))
}

function parsePlace(f, part) {
  const explicit = /^(?:בעיר|ביישוב|בישוב|באזור) /.test(part)
  const text = normalizeCityName(part.replace(/^(?:בעיר|ביישוב|בישוב|באזור) /, ''))
    .replace(/^בקרית /, 'בקריית ')
  const region = Object.keys(regions).find(r => text === r || text === 'ב' + r)
  if (region) {
    if (f.region || f.places.length) f.unclear = true
    f.region = region
    return
  }
  if (f.region) f.unclear = true
  const padded = ' ' + text + ' '
  const city = names.find(name => padded.includes(' ' + name + ' ') ||
    padded.includes(' ב' + name + ' '))
  const extra = city ? padded.replace(' ב' + city + ' ', ' ').replace(' ' + city + ' ', ' ').trim() : text
  if (city) {
    f.places.push(city)
    f.cities.push(city)
  }
  if (!extra) return
  if (/^ב?(?:רחוב|שכונת|שכונה) .+/.test(extra)) {
    f.keywords.push(extra)
    return
  }
  // Unknown names require a location cue. Never guess from leftover filter text.
  const candidate = explicit ? text : text.slice(1)
  if (!city && (explicit || /^ב[א-ת]/.test(text)) &&
      validLocation(candidate) && !fragment.test(text) &&
      (explicit || !candidate.includes(' ') || /^(?:בית|באר|כפר|גבעת|עין|נוף|שדה|קריית|רמת|בני|תל|נווה|נחל) /.test(candidate))) {
    f.places.push(candidate)
    f.cities.push(candidate)
  } else f.unclear = true
}

export function parseLocalQuery(query) {
  const f = {
    places: [], region: null, minRooms: null, maxRooms: null,
    minPrice: null, maxPrice: null, equity: null, minYield: null,
    myBudget: query.includes('בתקציב שלי'), positive: query.includes('תזרים חיובי'),
    keywords: [], cities: [],
  }
  function setBound(key, value) {
    if (f[key] !== null && f[key] !== value) f.unclear = true
    f[key] = value
  }
  // Consume units before price bounds so "עד 3 חדרים" never means ₪3.
  const rest = query.replace(/(\d),(?=\d{3}(?:\D|$))/g, '$1')
    .replace(/[,₪]/g, ' ').replace(/[־–—‑]/g, '-').replace(/\s+/g, ' ').trim()
    .replace(/(^| )ו-?\s*(?=\d|עד |לפחות |בין |הון עצמי|עם |תשואה |תזרים |בתקציב )/g, ' ')
    .replace(/שנ(?:י|יים) מיליון/g, '2 מיליון')
    .replace(/שנ(?:י|יים) מיליונים/g, '2 מיליון')
    .replace(/(?:מיליון|מליון) וחצי/g, '1.5 מיליון')
    .replace(/(^|\s)ב-(?=[א-ת])/g, '$1ב')
    .replace(/בין (\d+(?:\.\d+)?) (?:ל-?|עד )\s*(?=\d)/g, '$1-')
    .replace(/(?:^|\s)(?:מ-?)?(\d+(?:\.\d+)?)\s*(מיליון|מליון|אלף)?\s*-\s*(\d+(?:\.\d+)?)\s*(מיליון|מליון|אלף)(?=\s|$)/g,
      (_, a, u, b, v) => { setBound('minPrice', amount(a, u || v)); setBound('maxPrice', amount(b, v)); return ' ' })
    .replace(/(?:^|\s)(\d{4,})\s*-\s*(\d{4,})(?=\s|$)/g,
      (_, a, b) => { setBound('minPrice', +a); setBound('maxPrice', +b); return ' ' })
    .replace(/הון עצמי(?: של)?\s*(\d+(?:\.\d+)?)\s*(אלף|מיליון|מליון)?|(\d+(?:\.\d+)?)\s*(אלף|מיליון|מליון)?\s*הון עצמי/g,
      (_, a, u, b, v) => { setBound('equity', amount(a || b, u || v)); return ' ' })
    .replace(/תשואה(?: של)?(?: לפחות)?\s*(\d+(?:\.\d+)?)\s*(?:%|אחוז(?:ים)?)/g,
      (_, n) => { setBound('minYield', +n); return ' ' })
    .replace(/(\d+(?:\.\d+)?)\s*(?:[-–]|עד)\s*(\d+(?:\.\d+)?)\s*חדר(?:ים)?/g,
      (_, a, b) => { setBound('minRooms', +a); setBound('maxRooms', +b); return ' ' })
    .replace(/(?:(עד|לפחות)\s*)?(\d+(?:\.\d+)?)\s*חדר(?:ים)?/g,
      (_, bound, n) => {
        if (bound !== 'עד') setBound('minRooms', +n)
        if (bound !== 'לפחות') setBound('maxRooms', +n)
        return ' '
      })
    .replace(/(?:^|\s)ו?(עד|לפחות|מ[-־]?)\s*(?=\d|מיליון|מליון)(\d+(?:\.\d+)?)?\s*(מיליון|מליון|אלף)?/g,
      (_, bound, n, unit) => {
        setBound(bound === 'עד' ? 'maxPrice' : 'minPrice', amount(n, unit))
        return ' '
      })
    .replace(/(?:^|\s)(?:יש|לי|ואני|אני|עם|מחפש(?:ת)?|מצא|תמצא|תמצאי|חפש|דירה|דירות|נכס|נכסים|להשקעה|למכירה|ו?בתקציב שלי|ו?תזרים חיובי|שקלים|שקל|ש״ח|ש"ח|ו)(?=\s|$)/g, ' ')
    .trim().replace(/\s+/g, ' ')
  if (!rest && !f.positive && !f.myBudget && ![f.minPrice, f.maxPrice, f.minRooms, f.maxRooms, f.equity, f.minYield].some(n => n != null) &&
      !/^(?:דירות|דירה|נכס|נכסים)(?: למכירה| להשקעה)?$/.test(query.trim())) f.unclear = true
  if (rest) {
    for (const part of rest.split(/\s+או\s+/)) parsePlace(f, part)
  }
  if ((f.maxPrice != null && f.minPrice > f.maxPrice) ||
      (f.maxRooms != null && f.minRooms > f.maxRooms) ||
      f.minRooms === 0 || f.maxRooms === 0) f.unclear = true
  f.places = [...new Set(f.places)]
  return f
}

export function marketPlaces(criteria, preferred) {
  if (criteria?.places.length) return [...new Set(criteria.places)]
  return regions[criteria?.region] ?? preferred
}
