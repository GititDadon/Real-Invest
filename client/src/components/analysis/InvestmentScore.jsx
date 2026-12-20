import { BadgeCheck } from 'lucide-react'
import { calculateInvestmentScore } from '../../utils/investmentCalculations'

export default function InvestmentScore({ metrics }) {
  const score = calculateInvestmentScore(metrics)
  const criteria = [
    {
      label: 'תשואה ברוטו',
      value: Math.min(metrics.grossYield / 6 * 100, 100),
    },
    {
      label: 'תזרים חודשי',
      value: Math.min(Math.max((metrics.monthlyCashFlow + 2000) / 40, 0), 100),
    },
    {
      label: 'שיעור מימון',
      value: Math.min(Math.max((85 - metrics.loanToValue) / 55 * 100, 0), 100),
    },
  ]

  return (
    <section className="analysis-score-card">
      <div className="analysis-score-header">
        <span className="analysis-score-icon" aria-hidden="true">
          <BadgeCheck size={22} />
        </span>
        <div>
          <h2>ציון כדאיות ראשוני</h2>
          <p>מדד המחשה המבוסס על הנתונים שהוזנו</p>
        </div>
        <strong className="analysis-score-value financial-number">
          {score}<small>/100</small>
        </strong>
      </div>
      <div className="analysis-score-criteria">
        {criteria.map(({ label, value }) => (
          <div className="analysis-score-criterion" key={label}>
            <div>
              <span>{label}</span>
              <strong>{Math.round(value)}%</strong>
            </div>
            <div className="analysis-score-track">
              <span style={{ width: `${value}%` }} />
            </div>
          </div>
        ))}
      </div>
      <p className="analysis-score-disclaimer">
        ציון זה אינו ייעוץ השקעות ואינו מחליף בדיקה מקצועית.
      </p>
    </section>
  )
}