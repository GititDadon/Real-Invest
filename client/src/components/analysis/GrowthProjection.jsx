import formatCurrency from '../../utils/formatCurrency'
import { projectPropertyValue } from '../../utils/investmentCalculations'

const YEARS = [0, 5, 10]
const ANNUAL_GROWTH_RATE = 3

export default function GrowthProjection({ purchasePrice }) {
  const values = YEARS.map(year => ({
    year,
    value: projectPropertyValue(purchasePrice, ANNUAL_GROWTH_RATE, year),
  }))
  const maxValue = Math.max(...values.map(point => point.value), 1)
  const points = values.map((point, index) => ({
    ...point,
    x: 18 + index * 282,
    y: 130 - (point.value / maxValue) * 112,
  }))
  const line = points.map(point => `${point.x},${point.y}`).join(' ')
  const area = `${points[0].x},140 ${line} ${points.at(-1).x},140`

  return (
    <section className="analysis-card">
      <div className="analysis-card-heading">
        <span className="analysis-card-icon" aria-hidden="true">↗</span>
        <div>
          <h2>תחזית שווי הנכס</h2>
          <p>תרחיש המחשה של עליית ערך שנתית בשיעור {ANNUAL_GROWTH_RATE}%</p>
        </div>
      </div>
      <svg
        className="analysis-growth-chart"
        viewBox="0 0 600 150"
        preserveAspectRatio="none"
        role="img"
        aria-label="תחזית שווי הנכס להיום, בעוד חמש שנים ובעוד עשר שנים"
      >
        {[20, 55, 90, 125].map(y => (
          <line
            key={y}
            x1="10"
            x2="590"
            y1={y}
            y2={y}
            className="analysis-growth-gridline"
          />
        ))}
        <polygon points={area} className="analysis-growth-area" />
        <polyline points={line} className="analysis-growth-line" />
        {points.map(point => (
          <circle
            key={point.year}
            cx={point.x}
            cy={point.y}
            r="4"
            className="analysis-growth-point"
          />
        ))}
      </svg>
      <div className="analysis-growth-legend">
        {points.map(point => (
          <div key={point.year}>
            <span>{point.year === 0 ? 'היום' : `שנה ${point.year}`}</span>
            <strong className="financial-number">
              {formatCurrency(point.value)}
            </strong>
          </div>
        ))}
      </div>
      <p className="analysis-help">
        התחזית אינה כוללת מסים, עלויות רכישה או תנודות בשוק, ואינה הבטחת תשואה.
      </p>
    </section>
  )
}
