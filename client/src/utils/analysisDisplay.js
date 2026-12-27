// Display text for a saved analysis. The analysis itself keeps the server's
// structure ({ propertySnapshot, inputs, results }); these only build labels.

// The card's title: "3 חדרים בבני ברק"; without rooms the property type
// ("מגרש בחריש"), else what is known
export function analysisCardTitle(analysis) {
  const property = analysis?.propertySnapshot || {}
  const city = String(property.city || '').trim()
  const what = property.rooms ? `${property.rooms} חדרים` : property.propertyType

  if (what && city) return `${what} ב${city}`
  return city || property.title || what || 'נכס'
}

// The history's order: when the analysis was last opened or changed. An
// analysis saved before lastOpenedAt existed has its last change. NaN when
// unknown.
export function analysisTime(analysis) {
  const when = analysis?.lastOpenedAt || analysis?.updatedAt || analysis?.createdAt
  return when ? new Date(when).getTime() : NaN
}

// When the analysis was last opened or changed: "היום, 14:52",
// "אתמול, 20:53", else the date ("23.12.2026"). now: for tests.
export function analysisWhen(analysis, now = new Date()) {
  const date = new Date(analysisTime(analysis))
  if (Number.isNaN(date.getTime())) return ''

  const dayStart = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate())
  const days = Math.round((dayStart(now) - dayStart(date)) / 86400000)
  const time = date.toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit' })

  if (days === 0) return `היום, ${time}`
  if (days === 1) return `אתמול, ${time}`
  return date.toLocaleDateString('he-IL')
}

// The analysis's city as Yad2 wrote it ('' when unknown)
export function analysisCity(analysis) {
  return String(analysis?.propertySnapshot?.city || '').trim()
}

// Yad2 and the CBS list write some names differently ("תל אביב יפו" /
// "תל אביב - יפו", "קריית"/"קרית" quotes): compared without spaces,
// hyphens and quote marks
const cityKey = (name) => String(name).replace(/[\s\-–־'"״׳`]/g, '')

const OTHER_CITIES = 'ערים נוספות'

/**
 * The city menu of the analyses page: "כל הערים", then only the cities that
 * have analyses, each with its count, under its district (from the CBS
 * list, as on the property pool). A city the list does not know goes under
 * "ערים נוספות" at the end.
 */
export function analysisCityMenu(analyses, regions) {
  const counts = new Map()
  for (const analysis of analyses) {
    const city = analysisCity(analysis)
    if (city) counts.set(city, (counts.get(city) || 0) + 1)
  }

  const districtOf = new Map()
  for (const region of regions) {
    for (const city of region.cities) districtOf.set(cityKey(city), region.name)
  }

  const groups = new Map(regions.map((region) => [region.name, []]))
  groups.set(OTHER_CITIES, [])
  for (const [city, count] of counts) {
    const district = districtOf.get(cityKey(city)) ?? OTHER_CITIES
    groups.get(district).push({ value: city, label: city, count })
  }

  return [
    { value: '', label: 'כל הערים', count: analyses.length },
    ...[...groups]
      .filter(([, options]) => options.length)
      .map(([group, options]) => ({
        group,
        options: options.sort((a, b) => a.label.localeCompare(b.label, 'he')),
      })),
  ]
}
