import formatCurrency from '../../utils/formatCurrency';


const CHART_COLORS = ['#244B43', '#8AA99D', '#C9AA88']

function formatValue(value, metric) {
  if (metric === 'grossYield') return `${value.toFixed(2)}%`
  return formatCurrency(value)
}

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
  const hasData = metric === 'price' || values.some(property => property.value > 0)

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
      {values.map((property, index) => (
        <div
          className={`compare-bar-column${
            activeId === property.id ? ' is-linked' : ''
          }`}
          key={property.id}
          onMouseEnter={() => onActivate(property.id)}
          role="listitem"
          aria-label={`${property.city}: ${formatValue(property.value, metric)}`}
        >
          <strong className="compare-bar-value financial-number">
            {metric !== 'price' && metric !== 'monthlyRent' &&
            property.monthlyRent <= 0
              ? '—'
              : formatValue(property.value, metric)}
          </strong>
          <div className="compare-bar-track">
            <span
              className="compare-bar-fill"
              style={{
                height: maxValue
                  ? `${property.value / maxValue * 82}%`
                  : '0%',
                background: CHART_COLORS[index % CHART_COLORS.length],
              }}
            />
          </div>
          <span className="compare-bar-city">{property.city}</span>
        </div>
      ))}
    </div>
  )
}