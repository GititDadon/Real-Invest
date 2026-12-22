import { Link } from 'react-router-dom'
import { Lightbulb, Wallet } from 'lucide-react'
import formatCurrency from '../../utils/formatCurrency'

export default function ComparisonInsights({
  properties,
  investorBudget,
}) {
  const propertiesWithRent = properties.filter(
    property => property.monthlyRent > 0
  )
  const bestYieldProperty = [...propertiesWithRent].sort(
    (first, second) =>
      second.metrics.grossYield - first.metrics.grossYield
  )[0]
  const lowestPriceProperty = [...properties].sort(
    (first, second) => first.price - second.price
  )[0]
  const hasBudget = investorBudget > 0
  const withinBudget = hasBudget
    ? properties.filter(property => property.price <= investorBudget)
    : []

  return (
    <section className="compare-insights">
      <div className="compare-insights-heading">
        <Lightbulb size={21} aria-hidden="true" />
        <h2>תובנות מההשוואה</h2>
      </div>
      <div className="compare-insights-grid">
        <div>
          <span>התשואה ברוטו הגבוהה ביותר</span>
          <strong>
            {bestYieldProperty
              ? `${bestYieldProperty.city} · ${bestYieldProperty.metrics.grossYield.toFixed(2)}%`
              : 'הזינו שכירות כדי להשוות תשואות'}
          </strong>
        </div>
        <div>
          <span>מחיר הרכישה הנמוך ביותר</span>
          <strong>
            {lowestPriceProperty
              ? `${lowestPriceProperty.city} · ${formatCurrency(lowestPriceProperty.price)}`
              : 'אין נכסים להשוואה'}
          </strong>
        </div>
        <div>
          <span>
            <Wallet size={15} aria-hidden="true" />
            {hasBudget
              ? `נכסים במסגרת תקציב הפרופיל (${formatCurrency(investorBudget)})`
              : 'נכסים במסגרת תקציב הפרופיל'}
          </span>
          <strong>
            {!hasBudget ? (
              <Link to="/profile">הגדירו תקציב בפרופיל המשקיע</Link>
            ) : withinBudget.length
              ? withinBudget.map(property => property.city).join(' · ')
              : 'אף אחד מהנכסים שנבחרו'}
          </strong>
        </div>
      </div>
      <p>
        מבוסס על הנתונים הזמינים וההערכות שהוזנו. תשואה גבוהה אינה מעידה לבדה
        על כדאיות השקעה.
      </p>
    </section>
  )
}
