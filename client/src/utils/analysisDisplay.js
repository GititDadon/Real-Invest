// Display text for a saved analysis. The analysis itself keeps the server's
// structure ({ propertySnapshot, inputs, results }); these only build labels.

export function analysisTitle(analysis) {
  const property = analysis?.propertySnapshot || {}

  if (property.rooms && property.city) {
    return `דירת ${property.rooms} חדרים — ${property.city}${
      property.neighborhood ? `, ${property.neighborhood}` : ''
    }`
  }

  return property.title || property.city || 'נכס'
}

export function analysisLocation(analysis) {
  const property = analysis?.propertySnapshot || {}
  const place = [property.city, property.neighborhood].filter(Boolean).join(', ')

  if (!place) return '—'
  return property.address ? `${place} · ${property.address}` : place
}
