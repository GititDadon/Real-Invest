import { PROPERTY_TYPES, regions } from './localQuery.js'
import { normalizeCityName } from '../../utils/rentEstimate.js'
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
export function withRent(item, rentEstimate) {
  if (isPlot(item)) return { ...item, rent: 0, rentSource: null, rentEstimate: null }
  if (rentEstimate === undefined) rentEstimate = estimateBaseRent(toRentSubject(item))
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

export function metric(value) {
  if (typeof value !== 'number' && (typeof value !== 'string' || !value.trim())) return null
  const number = Number(value)
  return Number.isFinite(number) ? number : null
}

// Presentation only. Never substitute plot area in the rent or analysis inputs.
function displayArea(row) {
  const land = /מגרש|קרקע|חלקה|^land$|^plot$/i.test(row.property_type ?? row.propertyType)
  const first = (...values) => values.map(metric).find(n => n > 0) ?? null
  const built = first(row.built_size_m2, row.isBuiltSize ? row.sizeSqm : null)
  const general = first(row.size_m2, row.sizeSqm, row.size)
  const plot = first(row.land_size_m2, row.plot_size_m2)
  if (land || (!built && !general && plot))
    return { displaySize: plot ?? general, sizeLabel: 'שטח קרקע' }
  if (built) return { displaySize: built, sizeLabel: 'שטח בנוי' }
  return { displaySize: general, sizeLabel: 'שטח מדווח' }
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
      size: Number(row.sizeSqm ?? row.size_m2 ?? row.built_size_m2) || null,
      // For the rent estimate: built area first, like the rest of the app
      sizeSqm: Number(row.built_size_m2) || Number(row.sizeSqm ?? row.size_m2) || null,
      ...displayArea(row),
      floor: row.location?.floor ?? row.floor,
      title: row.title || row.city || 'נכס למכירה',
      image: images[0],
      // Every photo, for the card's gallery
      images,
      rent: metric(row.monthlyRent ?? row.estimatedMonthlyRent),
    }))
    .map((item) => withRent({
      ...item,
      rentSource: item.rent != null && item.rent >= 0 ? 'user' : null,
    }))
}

const normalize = (text) =>
  text.toLowerCase().replace(/[,₪]/g, '').replace(/[-־]/g, ' ').trim()
export function searchListings(list, criteria, filter, profile, favorites, terms) {
  return list.filter(item => {
    if (filter === 'budget' && !(item.price <= profile.budget)) return false
    if (filter === 'preferred' && !profile.preferredCities?.includes(item.city)) return false
    if (filter === 'favorites' && !favorites.includes(item.id)) return false
    if (!criteria) return true
    if (!matchCriteria(item, criteria, terms, profile.budget)) return false
    const description = normalize([item.city, item.area, item.address, item.title].join(' '))
    return !criteria.keywords?.length || criteria.keywords.some(word =>
      description.includes(normalize(word.replace(/^ב?(?:רחוב|שכונת|שכונה) /, ''))))
  })
}

// The model extracts criteria only. All matching and arithmetic stay local.
export function grossYield(rent, price) {
  return (rent * 12 / price) * 100
}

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
  const city = normalizeCityName(item.city)
  if (f.region && !regions[f.region]?.some(name => normalizeCityName(name) === city))
    return false
  if (f.places.length && !f.places.some(place => {
    const target = normalizeCityName(place)
    // A known city must not match a street named after it in a different city.
    if (f.cities?.includes(place)) return city === target ||
      (target === 'מודיעין' && city === 'מודיעין מכבים רעות')
    return [city, item.area, item.address].some(value =>
      normalize(normalizeCityName(value)).includes(normalize(target)))
  })) return false
  if (f.propertyTypes?.length && !f.propertyTypes.some(label => {
    if (label === 'מגרש') return isPlot(item)
    const key = typeKey(item.type)
    return PROPERTY_TYPES.find(t => t.label === label)?.types.includes(key)
  })) return false
  if (f.positive || f.minYield !== null) {
    if (!(item.rent > 0) && !(item.rent === 0 && item.rentSource != null)) return false
    if (f.minYield !== null && grossYield(item.rent, item.price) < f.minYield) return false
    if (!f.positive) return true
    if (!Number.isFinite(terms.equity) || terms.equity > item.price) return false
    const metrics = calculateInvestment({
      ...terms,
      purchasePrice: item.price,
      monthlyRent: item.rent,
    })
    return metrics.monthlyCashFlow > 0
  }
  return true
}
// The word after "מ״ר", as on every page (utils/propertyType areaWord)
const AREA_WORDS = { 'שטח בנוי': 'בנוי', 'שטח קרקע': 'קרקע', 'שטח מדווח': 'כולל' }
export function areaWordOf(item) {
  return AREA_WORDS[item?.sizeLabel] ?? 'כולל'
}

export function isPlot(item) {
  return item.sizeLabel === 'שטח קרקע' ||
    /מגרש|קרקע|חלקה|\b(?:land|plot)\b/i.test(item.type ?? item.title)
}

const homes = new Set([
  'דירה', 'דירת מגורים', 'דירת גן', 'דירת גג', 'גג/פנטהאוז', 'פנטהאוז',
  'מיני פנטהאוז', 'דופלקס', 'טריפלקס', 'בית פרטי', 'בית פרטי/קוטג',
  'קוטג', 'וילה', 'דו משפחתי', 'בית דו משפחתי', 'יחידת דיור', 'דירת סטודיו',
  'apartment', 'flat', 'garden apartment', 'penthouse', 'duplex', 'triplex',
  'house', 'private house', 'detached house', 'semi detached', 'semi detached house',
  'villa', 'cottage', 'townhouse', 'studio apartment',
])

export function isResidential(row) {
  if (!row || isPlot(row)) return false
  const type = [row?.property_type, row?.propertyType, row?.type]
    .find(value => typeof value === 'string' && value.trim())
  if (!type) return false
  return homes.has(typeKey(type))
}

function typeKey(type) {
  return String(type ?? '').toLowerCase().replace(/['’׳]/g, '').replace(/[-־_–]/g, ' ')
    .replace(/\s*\/\s*/g, '/').replace(/\s+/g, ' ').trim()
}
