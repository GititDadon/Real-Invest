import propertyData from '../../../server/data/properties.json'
import { isPricedSale, normalizeYad2Property } from '../utils/yad2Property'

// The Compare page uses `id`; the other pages use `_id`. Both hold the Yad2 ad id.
export const mockProperties = propertyData.properties
  .filter(isPricedSale)
  .map(property => {
    const normalized = normalizeYad2Property(property, 'mock')
    return { ...normalized, _id: normalized.id }
  })
