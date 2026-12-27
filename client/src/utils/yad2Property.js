// Shared helpers for Yad2 real-estate listings (from the local data file
// or fetched live through the server), so every property has the same shape.

const AD_ID_PATTERN = /^[a-z0-9]{5,16}$/i

/**
 * Extracts the listing token from a Yad2 link (or a bare token).
 * e.g. https://www.yad2.co.il/realestate/item/nqepigtx  ->  "nqepigtx"
 * Returns null when the input is not a Yad2 real-estate link.
 */
export function parseYad2AdId(input) {
  const text = String(input || '').trim()
  if (!text) return null
  if (AD_ID_PATTERN.test(text)) return text.toLowerCase()

  let url
  try {
    url = new URL(text.startsWith('http') ? text : `https://${text}`)
  } catch {
    return null
  }

  if (!/(^|\.)yad2\.co\.il$/i.test(url.hostname)) return null

  const fromQuery = url.searchParams.get('item-id') || url.searchParams.get('itemId')
  if (fromQuery && AD_ID_PATTERN.test(fromQuery)) return fromQuery.toLowerCase()

  const segments = url.pathname.split('/').filter(Boolean)
  const itemIndex = segments.indexOf('item')
  if (itemIndex === -1) return null

  // The token is the last segment after "item" (some links add an area slug)
  const token = segments.slice(itemIndex + 1).reverse().find(segment =>
    AD_ID_PATTERN.test(segment)
  )
  return token ? token.toLowerCase() : null
}

function toNumber(value) {
  const number = Number(value)
  return Number.isFinite(number) && number > 0 ? number : null
}

function toNonNegativeNumber(value) {
  if (value === null || value === undefined || value === '') return null
  const number = Number(value)
  return Number.isFinite(number) && number >= 0 ? number : null
}

function imageUrls(images) {
  return (Array.isArray(images) ? images : [])
    .map(image => typeof image === 'string' ? image : image?.url || image?.src)
    .filter(Boolean)
}

export function isPricedSale(listing) {
  return (
    (listing?.deal_type || 'sale') === 'sale' &&
    !listing?.price_not_published &&
    toNumber(listing?.price) !== null
  )
}

/** Maps a raw Yad2 listing to the shape the app uses. */
export function normalizeYad2Property(listing, dataType = 'mock') {
  const location = listing.location || {}
  const city = location.city?.name || location.city || 'עיר לא ידועה'
  const builtSize = toNumber(listing.built_size_m2)
  const images = imageUrls(listing.images)

  return {
    id: listing.ad_id || listing.token,
    title: String(
      listing.title || [listing.property_type, city].filter(Boolean).join(', ')
    ).trim(),
    city,
    neighborhood: location.neighborhood?.name || '',
    address: [location.street, location.house_number]
      .filter(Boolean)
      .join(' '),
    propertyType: listing.property_type,
    listingType: listing.deal_type,
    price: toNumber(listing.price),
    rooms: listing.rooms,
    // Built area is the market standard for price per m²; total area
    // (size_m2) may include yards/balconies, so it is only a fallback.
    sizeSqm: builtSize || toNumber(listing.size_m2 ?? listing.size),
    isBuiltSize: Boolean(builtSize),
    // Both areas as Yad2 gives them, so a page can show each one
    builtSizeSqm: builtSize,
    totalSizeSqm: toNumber(listing.size_m2 ?? listing.size),
    floor: location.floor,
    estimatedMonthlyRent: toNonNegativeNumber(
      listing.estimatedMonthlyRent ??
      listing.estimated_monthly_rent ??
      listing.monthlyRent ??
      listing.monthly_rent
    ),
    monthlyOperatingExpenses: toNonNegativeNumber(
      listing.monthlyOperatingExpenses ??
      listing.monthly_operating_expenses ??
      listing.monthlyExpenses ??
      listing.monthly_expenses
    ),
    imageUrl: images[0] || '',
    images,
    url: listing.url,
    dataType,
  }
}
