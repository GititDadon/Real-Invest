/**
 * A plot of land (Yad2 type "מגרשים"): it has no rent, and its area is land,
 * not built area, so neither is compared with an apartment's.
 */
export function isLand(property) {
  return /מגרש|קרקע/.test(property?.propertyType || '')
}

const AREA_WORDS = { built: 'בנוי', total: 'כולל', land: 'קרקע' }

/**
 * Which area sizeSqm is: 'land' (a plot), 'built', or 'total' (no built
 * area is known; it may include a yard or balconies). Every page says
 * which one it shows. Dashboard listings name the type `type`.
 */
export function areaBasis(property) {
  if (isLand({ propertyType: property?.propertyType ?? property?.type })) return 'land'
  return property?.isBuiltSize ? 'built' : 'total'
}

/** The word after "מ״ר": בנוי, כולל or קרקע. */
export function areaWord(property) {
  return AREA_WORDS[areaBasis(property)]
}
