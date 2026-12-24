import { calculateInvestment } from '../../utils/investmentCalculations.js'
import { estimateBaseRent } from '../../utils/rentEstimate.js'

// A dashboard listing in the field names of the rent estimate
export function toRentSubject(item) {
  return {
    city: item.city,
    neighborhood: item.area,
    propertyType: item.type,
    rooms: item.rooms,
    sizeSqm: item.sizeSqm,
    price: item.price,
  }
}

/**
 * The rent of a listing: an amount that came with it is kept ('user');
 * otherwise the estimate is the default ('estimate'). The estimate is kept
 * in both cases, so it can be shown next to the amount.
 */
export function withRent(item, rentEstimate = estimateBaseRent(toRentSubject(item))) {
  if (item.rentSource === 'user') return { ...item, rentEstimate }
  return {
    ...item,
    rent: rentEstimate?.amount ?? 0,
    rentEstimate,
    rentSource: rentEstimate ? 'estimate' : null,
  }
}

/**
 * A listing's photo addresses, the main photo first and without repeats.
 * Yad2 sends each photo as text or as { url } / { src }.
 */
export function imageUrls(row) {
  const photos = [row.imageUrl, ...(Array.isArray(row.images) ? row.images : [])]
    .map((image) =>
      typeof image === 'string' ? image : image?.url || image?.src,
    )
    .filter(Boolean)
  return [...new Set(photos)]
}

export function normalizeListings(rows) {
  return rows
    .filter(
      (row) =>
        row &&
        (!row.deal_type || row.deal_type === 'sale') &&
        !row.price_not_published &&
        Number(row.price) > 0 &&
        (row._id || row.ad_id),
    )
    .map((row) => ({ row, images: imageUrls(row) }))
    .map(({ row, images }) => ({
      id: String(row._id ?? row.ad_id),
      city: row.location?.city?.name ?? row.city ?? '',
      area: row.location?.neighborhood?.name ?? row.neighborhood ?? '',
      address:
        row.address ??
        [row.location?.street, row.location?.house_number]
          .filter(Boolean)
          .join(' '),
      price: Number(row.price),
      rooms: row.rooms,
      type: row.property_type ?? row.propertyType,
      // The area of the card, the map and price per m² (and the rent
      // estimate): built first, like the rest of the app
      sizeSqm: Number(row.built_size_m2) || Number(row.sizeSqm ?? row.size_m2) || null,
      // Whether sizeSqm is the built area (every display says which it is)
      isBuiltSize: Number(row.built_size_m2) > 0 || Boolean(row.isBuiltSize),
      builtSizeSqm: Number(row.built_size_m2 ?? row.builtSizeSqm) || null,
      totalSizeSqm: Number(row.size_m2 ?? row.totalSizeSqm) || null,
      floor: row.location?.floor ?? row.floor,
      title: row.title || row.city || 'נכס למכירה',
      image: images[0],
      // Every photo, for the card's gallery
      images,
      rent: Number(row.monthlyRent ?? row.estimatedMonthlyRent) || 0,
    }))
    .map((item) => withRent({
      ...item,
      rentSource: item.rent > 0 ? 'user' : null,
    }))
}

const normalize = (text) =>
  text.toLowerCase().replace(/[,₪]/g, '').replace(/[-־]/g, ' ').trim()
const regions = {
  דרום: [
    'אשקלון',
    'באר שבע',
    'אשדוד',
    'נתיבות',
    'דימונה',
    'שדרות',
    'אופקים',
    'אילת',
    'ערד',
  ],
  צפון: ['חיפה', 'עכו', 'נהריה', 'טבריה', 'עפולה', 'כרמיאל', 'צפת'],
}

export function searchListings(list, query, filter, profile, favorites, terms) {
  const text = normalize(query)
  const rooms = text.match(/(\d+(?:\.\d+)?)\s*חדר/)
  const amount = text.match(
    /עד(?=\s|\d)\s*(\d+(?:\.\d+)?)?\s*(מיליון|מליון|אלף)?/,
  )
  const limit =
    amount && (amount[1] || amount[2])
      ? Number(amount[1] || 1) *
        (amount[2] === 'אלף' ? 1000 : amount[2] ? 1e6 : 1)
      : Infinity
  const region = Object.keys(regions).find((key) =>
    text.split(' ').some((word) => word === key || word === 'ב' + key),
  )
  const positive = /תזרים חיובי/.test(text)
  // Preserve unknown locations as constraints even if the API page lacks that city.
  const place = text
    .replace(/עד(?=\s|\d)\s*(?:\d+(?:\.\d+)?)?\s*(?:מיליון|מליון|אלף)?/, ' ')
    .replace(/\d+(?:\.\d+)?\s*חדר(?:ים)?/, ' ')
    .replace(/\d+(?:\.\d+)?\s*(?:אלף|מיליון)?\s*הון עצמי/, ' ')
    .replace(
      /(?:^|\s)(?:יש|לי|ואני|אני|עם|מחפש(?:ת)?|מצא|תמצא|תמצאי|חפש|דירה|דירות|נכס|נכסים|להשקעה|בתקציב שלי|תזרים חיובי|בדרום|בצפון|דרום|צפון|שקל|ש״ח)(?=\s|$)/g,
      ' ',
    )
    .trim()
    .replace(/\s+/g, ' ')
  const places = place.split(/\s+או\s+/)
  return list.filter((item) => {
    if (
      (filter === 'budget' || text.includes('בתקציב שלי')) &&
      !(item.price <= profile.budget)
    )
      return false
    if (filter === 'preferred' && !profile.preferredCities?.includes(item.city))
      return false
    if (filter === 'favorites' && !favorites.includes(item.id)) return false
    if (rooms && Number(item.rooms) !== Number(rooms[1])) return false
    if (item.price > limit || (region && !regions[region].includes(item.city)))
      return false

    if (
      positive &&
      (!item.rent ||
        terms.equity > item.price ||
        calculateInvestment({
          ...terms,
          purchasePrice: item.price,
          monthlyRent: item.rent,
        }).monthlyCashFlow <= 0)
    )
      return false
    const description = normalize(
      [item.city, item.area, item.address, item.title].join(' '),
    )
    return places.some(
      (value) =>
        description.includes(value) ||
        (value.startsWith('ב') &&
          value.length > 2 &&
          description.includes(value.slice(1))),
    )
  })
}

// The model extracts criteria only. All matching and arithmetic stay local.
export function matchCriteria(item, f, terms, budget) {
  if (f.myBudget && !(item.price <= budget)) return false
  if (item.price < (f.minPrice ?? 0) || item.price > (f.maxPrice ?? Infinity))
    return false
  if (f.minRooms !== null || f.maxRooms !== null) {
    if (
      !Number(item.rooms) ||
      item.rooms < (f.minRooms ?? 0) ||
      item.rooms > (f.maxRooms ?? Infinity)
    )
      return false
  }
  if (f.region && !regions[f.region]?.includes(item.city)) return false
  if (
    f.places.length &&
    !f.places.some((place) =>
      [item.city, item.area, item.address].some((value) =>
        normalize(String(value || '')).includes(normalize(place)),
      ),
    )
  )
    return false
  if (f.positive || f.minYield !== null) {
    if (!(item.rent > 0)) return false
    const metrics = calculateInvestment({
      ...terms,
      purchasePrice: item.price,
      monthlyRent: item.rent,
    })
    if (
      f.positive &&
      (terms.equity > item.price || metrics.monthlyCashFlow <= 0)
    )
      return false
    if (f.minYield !== null && metrics.grossYield < f.minYield) return false
  }
  return true
}
