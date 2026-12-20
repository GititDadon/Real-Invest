import propertyData from '../../../server/data/properties.json'

export const mockProperties = propertyData.properties
  .filter(property =>
    property.deal_type === 'sale' &&
    !property.price_not_published &&
    Number.isFinite(property.price) &&
    property.price > 0
  )
  .map(property => ({
    _id: property.ad_id,
    title: property.title.trim(),
    city: property.location?.city?.name || 'עיר לא ידועה',
    neighborhood: property.location?.neighborhood?.name || '',
    address: [property.location?.street, property.location?.house_number]
      .filter(Boolean)
      .join(' '),
    propertyType: property.property_type,
    listingType: property.deal_type,
    price: property.price,
    rooms: property.rooms,
    sizeSqm: property.size_m2,
    floor: property.location?.floor,
    imageUrl: property.images?.[0] || '',
    url: property.url,
    dataType: 'mock',
  }))