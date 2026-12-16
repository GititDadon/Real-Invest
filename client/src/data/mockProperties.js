import propertyData from '../../../server/data/properties.json'
import { isPricedSale, normalizeYad2Property } from '../utils/yad2Property'

export const mockProperties = propertyData.properties
  .filter(isPricedSale)
  .map(property => normalizeYad2Property(property, 'mock'))
