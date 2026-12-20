import { calculateInvestment } from '../../utils/investmentCalculations.js'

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
    .map((row) => ({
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
      title: row.title || row.city || 'נכס למכירה',
      image: row.imageUrl || row.images?.[0],
      rent: Number(row.monthlyRent ?? row.estimatedMonthlyRent) || 0,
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
  const amount = text.match(/עד\s*(\d+(?:\.\d+)?)?\s*(מיליון|מליון|אלף)?/)
  const limit =
    amount && (amount[1] || amount[2])
      ? Number(amount[1] || 1) *
        (amount[2] === 'אלף' ? 1000 : amount[2] ? 1e6 : 1)
      : Infinity
  const region = Object.keys(regions).find((key) => text.includes(key))
  const cities = list
    .map((item) => item.city)
    .filter((city) => city && text.includes(normalize(city)))
  const positive = /תזרים חיובי/.test(text)
  const structured =
    cities.length ||
    region ||
    rooms ||
    limit < Infinity ||
    positive ||
    /בתקציב שלי/.test(text)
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
    if (cities.length && !cities.includes(item.city)) return false
    if (
      positive &&
      (!item.rent ||
        calculateInvestment({
          ...terms,
          purchasePrice: item.price,
          monthlyRent: item.rent,
        }).monthlyCashFlow <= 0)
    )
      return false
    return (
      structured ||
      normalize(
        [item.city, item.area, item.address, item.title].join(' '),
      ).includes(text)
    )
  })
}
