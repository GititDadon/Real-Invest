import { useState } from 'react'
import formatCurrency from '../../utils/formatCurrency'
import { projectPropertyValue } from '../../utils/investmentCalculations'

const YEARS = [0, 5, 10, 15]

export default function GrowthProjection({ purchasePrice }) {
  const [annualGrowthRate, setAnnualGrowthRate] = useState(3)
  const values = YEARS.map(year => ({
    year,
    value: projectPropertyValue(purchasePrice, annualGrowthRate, year),
  }))
  const minValue = Math.min(...values.map(point => point.value))
  const maxValue = Math.max(...values.map(point => point.value), 1)
  const valueRange = Math.max(maxValue - minValue, 1)
  const points = values.map((point, index) => ({
    ...point,
    x: 600 - index * (600 / (YEARS.length - 1)),
    y: 130 - ((point.value - minValue) / valueRange) * 106,
  }))
  const line = points.reduce((path, point, index) => {
    if (index === 0) return `M ${point.x} ${point.y}`

    const previous = points[index - 1]
    const controlOffset = (point.x - previous.x) / 3

    return `${path} C ${previous.x + controlOffset} ${previous.y}, ${point.x - controlOffset} ${point.y}, ${point.x} ${point.y}`
  }, '')

  return (
    <section className="analysis-card">
      <div className="analysis-card-heading analysis-growth-heading">
        <div className="analysis-growth-title">
          <span className="analysis-card-icon" aria-hidden="true">↗</span>
          <div>
            <h2>תחזית שווי הנכס</h2>
            <p>תרחיש המחשה של עליית ערך שנתית בשיעור {annualGrowthRate}%</p>
          </div>
        </div>
        <aside className="analysis-growth-rate">
          <label htmlFor="analysis-growth-rate">בחרו אחוז תשואה שנתי</label>
          <strong className="financial-number" dir="ltr">
            {annualGrowthRate}%
          </strong>
          <input
            id="analysis-growth-rate"
            className="analysis-growth-rate-slider"
            type="range"
            min="0"
            max="10"
            step="0.5"
            value={annualGrowthRate}
            onChange={event => setAnnualGrowthRate(Number(event.target.value))}
          />
          <div className="analysis-growth-rate-limits" aria-hidden="true">
            <span>0%</span>
            <span>10%</span>
          </div>
        </aside>
      </div>
      <div className="analysis-growth-visual">
        <svg
          className="analysis-growth-chart"
          viewBox="0 0 600 150"
          preserveAspectRatio="none"
          role="img"
          aria-label="תחזית שווי הנכס להיום, בעוד חמש, עשר וחמש עשרה שנים"
        >
          {[20, 55, 90, 125].map(y => (
            <line
              key={y}
              x1="0"
              x2="600"
              y1={y}
              y2={y}
              className="analysis-growth-gridline"
            />
          ))}
          <path d={line} className="analysis-growth-line" />
        </svg>
        <div className="analysis-growth-legend">
          {points.map((point, index) => (
            <div
              key={point.year}
              className={index === 0
                ? 'is-start'
                : index === points.length - 1
                  ? 'is-end'
                  : ''}
              style={{ left: `${(point.x / 600) * 100}%` }}
            >
              <span>{point.year === 0 ? 'היום' : `שנה ${point.year}`}</span>
              <strong className="financial-number" dir="ltr">
                {formatCurrency(point.value)}
              </strong>
            </div>
          ))}
        </div>
      </div>
      <p className="analysis-help">
        התחזית אינה כוללת מסים, עלויות רכישה או תנודות בשוק, ואינה הבטחת תשואה.
      </p>
    </section>
  )
}
