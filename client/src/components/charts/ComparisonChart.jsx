import formatCurrency from '../../utils/formatCurrency'
import propertyTitle from '../../utils/propertyTitle'
import { PLOT_RENT_HINT } from '../../utils/compareMessages'
import { propertyColor } from './chartColors'
import { InfoHint } from '../common/RentHint'
import Skeleton from '../common/Skeleton'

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
  // Rent and yield while similar rentals are looked up: grey bars
  const isLoading = property => metric !== 'price' && property.rentLoading
  // Rent and yield of a property with no rent: the table's text and an
  // empty bar. The chart shows even when no property has a rent.
  const isMissing = property =>
    metric !== 'price' && property.rentMissing && !property.rentLoading
  // The highest value fills the bar; a value still loading takes no part
  const maxValue = Math.max(
    ...values
      .filter(property => !isLoading(property))
      .map(property => property.value),
    0
  )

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
        const loading = isLoading(property)
        const missing = isMissing(property)
        // As in the table: a plot has no rent estimate; an apartment always
        // has one, so "לא הוזנה" is only a fallback
        const missingText = property.isLand ? 'לא רלוונטי למגרש' : 'לא הוזנה'
        const title = propertyTitle(property)
        // The share of the bar that is filled, in percent
        const share = !missing && !loading && maxValue
          ? property.value / maxValue * 100
          : 0

        return (
          <div
            className={`compare-bar-row${
              activeId === property.id ? ' is-linked' : ''
            }`}
            key={property.id}
            onMouseEnter={() => onActivate(property.id)}
            role="listitem"
            aria-label={`${title}: ${
              loading
                ? 'טוען…'
                : missing
                  ? missingText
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
              {loading ? (
                <Skeleton width={52} />
              ) : missing ? (
                <span className="compare-bar-value is-missing">
                  {missingText}
                  {property.isLand && <InfoHint {...PLOT_RENT_HINT} />}
                </span>
              ) : (
                <strong className="compare-bar-value financial-number">
                  {formatValue(property.value, metric)}
                </strong>
              )}
            </div>
            <div
              className={`compare-bar-track${loading ? ' is-loading skeleton-shimmer' : ''}`}
              aria-hidden="true"
            >
              <span className="compare-bar-fill" style={{ '--fill': `${share}%` }} />
            </div>
          </div>
        )
      })}
    </div>
  )
}

/**
 * The chart while the page loads: grey bars in place of the titles and the
 * values, over the bar's ticks in grey. count: the rows.
 */
export function ComparisonChartSkeleton({ count = 3 }) {
  return (
    <div className="compare-bars" aria-hidden="true">
      {Array.from({ length: count }, (_, index) => (
        <div className="compare-bar-row" key={index}>
          <div className="compare-bar-head">
            <span className="compare-bar-label">
              <Skeleton width={130} height={15} />
            </span>
            <Skeleton width={52} />
          </div>
          <div className="compare-bar-track is-loading skeleton-shimmer" />
        </div>
      ))}
    </div>
  )
}
