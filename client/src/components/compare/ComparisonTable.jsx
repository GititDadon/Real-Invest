import formatCurrency from '../../utils/formatCurrency'
import { propertyColor } from '../charts/chartColors'
import { InfoHint } from '../common/RentHint'
import { areaBasis, areaWord } from '../../utils/propertyType'
import propertyTitle from '../../utils/propertyTitle'

// Shown in grey: there is no value to compare
const MISSING_TEXTS = new Set(['לא הוזנה', 'לא צוין', 'לא רלוונטי למגרש'])

// The question mark next to "תשואה תפעולית": the netYield formula
const NET_YIELD_HINT = {
  label: 'איך מחושבת התשואה התפעולית?',
  title: 'תשואה תפעולית',
  lines: [
    'ההכנסה השנתית משכירות אחרי הוצאות שוטפות, כאחוז ממחיר הנכס.',
    'החישוב: (שכירות חודשית − הוצאות חודשיות) × 12 ÷ מחיר הנכס.',
  ],
  note: 'לפני החזרי משכנתה ומסים. בלי הוצאות היא שווה לתשואה ברוטו.',
}

function findBestPropertyIds(properties, valueFor, direction) {
  const values = properties
    .map(property => ({ id: property.id, value: valueFor(property) }))
    .filter(item => Number.isFinite(item.value))

  if (!values.length) return new Set()

  const bestValue = values.reduce(
    (best, item) => direction === 'min'
      ? Math.min(best, item.value)
      : Math.max(best, item.value),
    values[0].value
  )

  return new Set(
    values
      .filter(item => item.value === bestValue)
      .map(item => item.id)
  )
}

// The text for a property with no rent, or null when it has one
function missingRentText(property) {
  if (!property.rentMissing) return null
  return property.isLand ? 'לא רלוונטי למגרש' : 'לא הוזנה'
}

export default function ComparisonTable({
  properties,
  activeId = null,
  onActivate = () => {},
}) {
  // Built and total areas are not compared with each other
  const areaBases = new Set(
    properties
      .filter(property => !property.isLand && property.sizeSqm > 0)
      .map(property => areaBasis(property))
  )
  const comparableArea = property =>
    !property.isLand && property.sizeSqm > 0 && areaBases.size === 1

  const rows = [
    {
      label: 'מחיר רכישה',
      value: property => property.price,
      format: property => formatCurrency(property.price),
      direction: 'min',
    },
    // Rent and yields: "לא הוזנה" only when there is no rent and no estimate
    // (a typed 0 is shown), "לא רלוונטי למגרש" for a plot with no typed rent
    {
      label: 'שכירות חודשית',
      value: property => property.rentMissing
        ? null
        : property.monthlyRent,
      format: property => missingRentText(property) ??
        formatCurrency(property.monthlyRent),
      direction: 'max',
    },
    {
      label: 'תשואה ברוטו',
      value: property => property.rentMissing
        ? null
        : property.metrics.grossYield,
      format: property => missingRentText(property) ??
        `${property.metrics.grossYield.toFixed(2)}%`,
      direction: 'max',
    },
    {
      label: 'תשואה תפעולית',
      hint: NET_YIELD_HINT,
      value: property => property.rentMissing
        ? null
        : property.metrics.netYield,
      format: property => missingRentText(property) ??
        `${property.metrics.netYield.toFixed(2)}%`,
      direction: 'max',
    },
    // Each area with its word (בנוי / כולל / קרקע). A plot is never the best,
    // and there is no best when built and total areas are mixed
    {
      label: 'מחיר למ״ר',
      value: property => comparableArea(property)
        ? property.price / property.sizeSqm
        : null,
      format: property => property.sizeSqm > 0
        ? `${formatCurrency(property.price / property.sizeSqm)} (${
          areaWord(property)
        })`
        : 'לא צוין',
      direction: 'min',
    },
    {
      label: 'שטח',
      value: property => comparableArea(property)
        ? property.sizeSqm
        : null,
      format: property => property.sizeSqm > 0
        ? `${property.sizeSqm} מ״ר ${areaWord(property)}`
        : 'לא צוין',
      direction: 'max',
    },
    {
      label: 'חדרים',
      value: property => Number.isFinite(property.rooms)
        ? property.rooms
        : null,
      format: property => Number.isFinite(property.rooms)
        ? `${property.rooms} חדרים`
        : 'לא צוין',
      direction: 'max',
    },
  ]

  return (
    <div className="compare-table-wrap">
      <table
        className="compare-table"
        onMouseLeave={() => onActivate(null)}
      >
        <thead>
          <tr>
            <th scope="col">מדד</th>
            {/* Each property with its color in the chart, its title and address */}
            {properties.map((property, index) => {
              const place = property.address || property.neighborhood

              return (
                <th
                  scope="col"
                  key={property.id}
                  className={activeId === property.id ? 'is-linked' : ''}
                  style={{ '--property-color': propertyColor(index) }}
                  onMouseEnter={() => onActivate(property.id)}
                >
                  <span className="compare-table-property">
                    <strong>{propertyTitle(property)}</strong>
                    {place && <small>{place}</small>}
                  </span>
                </th>
              )
            })}
          </tr>
        </thead>
        <tbody>
          {rows.map(row => {
            const bestIds = findBestPropertyIds(
              properties,
              row.value,
              row.direction
            )

            return (
              <tr key={row.label}>
                <th scope="row">
                  {row.hint ? (
                    <span className="compare-table-label">
                      {row.label}
                      <InfoHint {...row.hint} />
                    </span>
                  ) : row.label}
                </th>
                {properties.map(property => {
                  const text = row.format(property)

                  return (
                    <td
                      className={[
                        bestIds.has(property.id) && 'is-best',
                        MISSING_TEXTS.has(text) && 'is-missing',
                        activeId === property.id && 'is-linked',
                      ].filter(Boolean).join(' ')}
                      key={property.id}
                      onMouseEnter={() => onActivate(property.id)}
                    >
                      {/* The best value gets a green pill around it */}
                      <span className="compare-table-value">{text}</span>
                    </td>
                  )
                })}
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
