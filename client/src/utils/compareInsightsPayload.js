// What the AI insights get from each property in the comparison (the objects
// built in Compare.jsx). The server checks the same fields and limits.

// Insights appear from two properties up
export const MIN_INSIGHT_PROPERTIES = 2

function text(value, max) {
  return typeof value === 'string' && value.trim()
    ? value.trim().slice(0, max)
    : null
}

function positive(value, max) {
  const number = Number(value)
  return Number.isFinite(number) && number > 0 && number <= max ? number : null
}

function amount(value) {
  const number = Number(value)
  return Number.isFinite(number) && number > 0 ? Math.min(number, 1e7) : 0
}

export function toInsightsProperty(property) {
  // A typed amount (0 included) is the user's; an emptied field is the estimate
  const typedRent =
    property.rentSource === 'user' && property.monthlyRentInput !== ''

  return {
    id: String(property.id).slice(0, 64),
    city: text(property.city, 70) || 'עיר לא ידועה',
    neighborhood: text(property.neighborhood, 70),
    propertyType: text(property.propertyType, 40),
    rooms: positive(property.rooms, 100),
    area: positive(property.sizeSqm, 1e6),
    price: positive(property.price, 1e10),
    isLand: Boolean(property.isLand),
    // No amount and no estimate (a plot, for example): no rent at all
    monthlyRent: property.rentMissing ? null : amount(property.monthlyRent),
    rentSource: typedRent ? 'user' : 'estimate',
    monthlyExpenses: amount(property.monthlyExpenses),
  }
}

export function insightsPayload(properties) {
  return properties.map(toInsightsProperty)
}
