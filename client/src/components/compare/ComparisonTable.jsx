import formatCurrency from '../../utils/formatCurrency'
import { propertyColor } from '../charts/chartColors'
import { InfoHint } from '../common/RentHint'
import { areaBasis, areaWord } from '../../utils/propertyType'
import { PLOT_RENT_HINT } from '../../utils/compareMessages'
import propertyTitle from '../../utils/propertyTitle'
import Skeleton from '../common/Skeleton'

const PLOT_TEXT = 'לא רלוונטי למגרש'

// Shown in grey: there is no value to compare
const MISSING_TEXTS = new Set(['לא הוזנה', 'לא צוין', PLOT_TEXT])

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

// The width of a grey value: one per row, each column a little apart
const SKELETON_WIDTHS = [96, 70, 52, 52, 118, 84, 58]
const skeletonWidth = (row, column) => SKELETON_WIDTHS[row] + (column % 3 - 1) * 8

// The text for a property with no rent, or null when it has one
function missingRentText(property) {
  if (!property.rentMissing) return null
  return property.isLand ? PLOT_TEXT : 'לא הוזנה'
}

// The table's rows, top to bottom. comparableArea(property): whether its
// area and price per m² take part in finding the best value. rent: the row
// follows the rent, so it waits while the rent is looked up.
function tableRows(comparableArea) {
  return [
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
      rent: true,
      value: property => property.rentMissing
        ? null
        : property.monthlyRent,
      format: property => missingRentText(property) ??
        formatCurrency(property.monthlyRent),
      direction: 'max',
    },
    {
      label: 'תשואה ברוטו',
      rent: true,
      value: property => property.rentMissing
        ? null
        : property.metrics.grossYield,
      format: property => missingRentText(property) ??
        `${property.metrics.grossYield.toFixed(2)}%`,
      direction: 'max',
    },
    {
      label: 'תשואה תפעולית',
      rent: true,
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

  const rows = tableRows(comparableArea)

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
          {rows.map((row, rowIndex) => {
            // No best value while a rent it depends on is still looked up
            const waiting = row.rent &&
              properties.some(property => property.rentLoading)
            const bestIds = waiting
              ? new Set()
              : findBestPropertyIds(properties, row.value, row.direction)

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
                {properties.map((property, column) => {
                  const loading = row.rent && property.rentLoading
                  const text = loading ? null : row.format(property)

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
                      {/* The best value gets a green pill around it; a plot's
                          missing rent has a question mark that explains it */}
                      {loading ? (
                        <Skeleton width={skeletonWidth(rowIndex, column)} label="טוען…" />
                      ) : text === PLOT_TEXT ? (
                        <span className="compare-table-label">
                          <span className="compare-table-value">{text}</span>
                          <InfoHint {...PLOT_RENT_HINT} />
                        </span>
                      ) : (
                        <span className="compare-table-value">{text}</span>
                      )}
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

/**
 * The table while the page loads: the row names as they are, and grey bars
 * in place of the property titles and the values. count: the columns.
 */
export function ComparisonTableSkeleton({ count = 3 }) {
  const columns = Array.from({ length: count }, (_, index) => index)

  return (
    <div className="compare-table-wrap" aria-hidden="true">
      <table className="compare-table">
        <thead>
          <tr>
            <th scope="col">מדד</th>
            {columns.map(column => (
              <th scope="col" key={column}>
                <span className="compare-table-skeleton-head">
                  <Skeleton width={120} />
                  <Skeleton width={84} height={12} />
                </span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {tableRows(() => false).map((row, rowIndex) => (
            <tr key={row.label}>
              <th scope="row">{row.label}</th>
              {columns.map(column => (
                <td key={column}>
                  <Skeleton width={skeletonWidth(rowIndex, column)} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
