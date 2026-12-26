// Texts the Compare page shows about its properties

// The city a Yad2 listing without one gets (see normalizeYad2Property)
const UNKNOWN_CITY = 'עיר לא ידועה'

// "הנכס בחיפה", or null when the city is not known
function placeName(property) {
  const city = property?.city?.trim()
  return city && city !== UNKNOWN_CITY ? `הנכס ב${city}` : null
}

/**
 * The message after a property joins the comparison: "הנכס בחיפה נוסף
 * להשוואה.", or with `replaced` "הנכס בחיפה נוסף במקום הנכס בירושלים.".
 * Without a known city the property is "הנכס".
 */
export function addedMessage(property, replaced = null) {
  const added = placeName(property) ?? 'הנכס'
  if (!replaced) return `${added} נוסף להשוואה.`
  return `${added} נוסף במקום ${placeName(replaced) ?? 'הנכס שהוחלף'}.`
}

// The question mark next to "לא רלוונטי למגרש" in the table and the chart
export const PLOT_RENT_HINT = {
  label: 'למה אין שכירות למגרש?',
  title: 'אין הערכת שכירות למגרש',
  lines: [
    'התשואה מחושבת מהשכירות. ההערכה האוטומטית מבוססת על שכירות של דירות, ולכן מגרש לא מקבל הערכה.',
  ],
  note: 'אם ידועה שכירות, אפשר להזין אותה בכרטיס הנכס, והתשואה תחושב לפיה.',
}
