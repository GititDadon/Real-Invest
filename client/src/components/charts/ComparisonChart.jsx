import formatCurrency from '../../utils/formatCurrency'
import propertyTitle from '../../utils/propertyTitle'
import { propertyColor } from './chartColors'

function formatValue(value, metric) {
  if (metric === 'grossYield') return `${value.toFixed(2)}%`
  return formatCurrency(value)
}

/**
 * One row per property: its dot (the color of its column in the table),
 * title and value, over a bar of thin ticks filled from the right in
 * proportion to the highest value. The gold-to-green gradient spans the
 * whole bar, so only the highest value reaches the green.
 */
export default function ComparisonChart({
  properties,
  metric,
  activeId = null,
  onActivate = () => {},
}) {
  const values = properties.map(property => ({
    ...property,
    value: metric === 'grossYield'
      ? property.metrics.grossYield
      : metric === 'monthlyRent'
        ? property.monthlyRent
        : property.price,
  }))
  const maxValue = Math.max(...values.map(property => property.value), 0)
  // Rent and yield of a property with no rent and no estimate: "—"
  const isMissing = property => metric !== 'price' && property.rentMissing
  const hasData = metric === 'price' || values.some(property => !isMissing(property))

  if (!hasData) {
    return (
      <p className="compare-chart-empty">
        הזינו שכירות חודשית בכרטיסי הנכסים כדי להציג את ההשוואה.
      </p>
    )
  }

  return (
    <div
      className={`compare-bars${
        values.some(property => property.id === activeId) ? ' has-active' : ''
      }`}
      role="list"
      aria-label="תרשים השוואת נכסים"
      onMouseLeave={() => onActivate(null)}
    >
      {values.map((property, index) => {
        const missing = isMissing(property)
        const title = propertyTitle(property)
        // The share of the bar that is filled, in percent
        const share = !missing && maxValue ? property.value / maxValue * 100 : 0

        return (
          <div
            className={`compare-bar-row${
              activeId === property.id ? ' is-linked' : ''
            }`}
            key={property.id}
            onMouseEnter={() => onActivate(property.id)}
            role="listitem"
            aria-label={`${title}: ${
              missing
                ? property.isLand ? 'לא רלוונטי למגרש' : 'חסרה שכירות'
                : formatValue(property.value, metric)
            }`}
          >
            <div className="compare-bar-head">
              <span className="compare-bar-label">
                <span
                  className="compare-bar-dot"
                  style={{ background: propertyColor(index) }}
                  aria-hidden="true"
                />
                {title}
              </span>
              <strong
                className={`compare-bar-value financial-number${
                  missing ? ' is-missing' : ''
                }`}
              >
                {missing ? '—' : formatValue(property.value, metric)}
              </strong>
            </div>
            <div className="compare-bar-track" aria-hidden="true">
              <span className="compare-bar-fill" style={{ '--fill': `${share}%` }} />
            </div>
          </div>
        )
      })}
    </div>
  )
}
