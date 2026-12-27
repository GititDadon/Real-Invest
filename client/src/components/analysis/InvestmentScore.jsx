import { Fragment } from 'react'
import HelpTooltip from './HelpTooltip'
import {
  calculateDebtCoverageScore,
  calculateInvestmentScore,
} from '../../utils/investmentCalculations'

export function getRiskLevel(metrics) {
  const debtCoverageRatio = metrics.monthlyMortgagePayment > 0
    ? (metrics.monthlyRent - metrics.monthlyExpenses) / metrics.monthlyMortgagePayment
    : 2

  if (
    (metrics.monthlyCashFlow < 0 && metrics.loanToValue > 75) ||
    debtCoverageRatio < 0.8
  ) {
    return 'גבוהה'
  }

  if (
    metrics.monthlyCashFlow < 0 ||
    metrics.loanToValue > 60 ||
    debtCoverageRatio < 1.2
  ) {
    return 'בינונית'
  }

  return 'נמוכה'
}

export function getScoreCriteria(metrics) {
  const risk = getRiskLevel(metrics)

  return [
    {
      sectionTitle: 'מדדים המשוקללים בציון',
      label: 'תשואה נטו (Cap Rate) · 45%',
      value: Math.min(100, Math.max(0, (metrics.capRate - 2) / 3.5 * 100)),
      display: `${metrics.capRate.toFixed(2)}%`,
      tooltip: {
        id: 'cap-rate',
        description: 'תשואה שנתית מהשכירות, לאחר הוצאות תפעול ולפני החזר משכנתה.',
        formula: 'הכנסה שנתית נטו ÷ מחיר רכישה × 100',
      },
    },
    {
      label: 'יחס כיסוי חוב (DSCR) · 35%',
      value: calculateDebtCoverageScore(metrics.debtCoverageRatio),
      display: metrics.debtCoverageRatio === Infinity
        ? 'ללא חוב · 100 נק׳'
        : `${metrics.debtCoverageRatio.toFixed(2)}x`,
      tooltip: {
        id: 'debt-coverage',
        title: 'יחס כיסוי חוב (DSCR)',
        description: 'בודק פי כמה ההכנסה הנקייה משכירות (אחרי הוצאות שוטפות) מכסה את החזר המשכנתה החודשי.',
        formula: 'הכנסה תפעולית נטו חודשית ÷ החזר משכנתה חודשי',
        rows: [
          { threshold: 'מעל 1.15', status: 'עודף ומרווח ביטחון', tone: 'positive' },
          { threshold: 'סביב 1.00', status: 'איזון (הנכס מממן את עצמו)', tone: 'neutral' },
          { threshold: 'מתחת ל־1.00', status: 'נדרשת השלמה מהכיס', tone: 'negative' },
        ],
      },
    },
    {
      label: 'תשואה על ההון המושקע · 20%',
      value: Math.min(100, Math.max(0, (metrics.cashOnCash + 3) / 7 * 100)),
      display: `${metrics.cashOnCash.toFixed(2)}%`,
      tooltip: {
        id: 'cash-on-cash',
        description: `תשואה שנתית נטו של ${metrics.cashOnCash.toFixed(2)}% על ההון העצמי, לאחר הוצאות והחזר משכנתה.`,
        formula: 'תזרים חודשי × 12 ÷ הון עצמי × 100',
      },
    },
    {
      sectionTitle: 'מדדים נוספים',
      label: 'אחוז מימון',
      value: Math.min(100, Math.max(0, metrics.loanToValue)),
      display: `${metrics.loanToValue.toFixed(2)}%`,
    },
    {
      label: 'רמת סיכון',
      value: risk === 'גבוהה' ? 100 : risk === 'בינונית' ? 50 : 0,
      display: risk,
    },
  ]
}

// The score on a ring of fine ticks, lit clockwise from the top
const DIAL_TICKS = 60

function ScoreDial({ score }) {
  const lit = Math.round((score / 100) * DIAL_TICKS)

  return (
    <div className="analysis-score-dial" role="img" aria-label={`ציון ${score} מתוך 100`}>
      <svg viewBox="0 0 200 200" aria-hidden="true">
        {Array.from({ length: DIAL_TICKS }, (_, index) => {
          const angle = (index / DIAL_TICKS) * Math.PI * 2 - Math.PI / 2
          const inner = index % 5 === 0 ? 78 : 81
          return (
            <line
              key={index}
              className={index < lit ? 'is-on' : undefined}
              x1={100 + Math.cos(angle) * inner}
              y1={100 + Math.sin(angle) * inner}
              x2={100 + Math.cos(angle) * 92}
              y2={100 + Math.sin(angle) * 92}
            />
          )
        })}
      </svg>
      <div className="analysis-score-dial-value" aria-hidden="true">
        <strong className="financial-number">{score}</strong>
        <small className="financial-number">/100</small>
      </div>
    </div>
  )
}

// A bar of fine vertical lines, filled from the right
function FineBar({ value }) {
  const width = Math.min(100, Math.max(0, value))
  const full = width > 0 ? 100 / (width / 100) : 100

  return (
    <div className="analysis-fine-bar">
      <span style={{ width: `${width}%`, '--full': `${full}%` }} />
    </div>
  )
}

export function InvestmentScoreCard({
  metrics,
  title = 'ציון כדאיות',
  subtitle = 'מדד המחשה המבוסס על הנתונים שהוזנו',
}) {
  const score = calculateInvestmentScore(metrics)
  const criteria = getScoreCriteria(metrics)

  return (
    <section className="analysis-score-card analysis-card">
      <div className="analysis-section-heading">
        <h2>{title}</h2>
        <p>{subtitle}</p>
      </div>
      <ScoreDial score={score} />
      <div className="analysis-score-criteria">
        {criteria.map(({ label, value, display, tooltip, sectionTitle }) => (
          <Fragment key={label}>
            {sectionTitle && (
              <h3 className="analysis-score-section-title">{sectionTitle}</h3>
            )}
            <div className="analysis-score-criterion">
              <div>
                <div className="analysis-score-criterion-label">
                  <span>{label}</span>
                  {tooltip && (
                    <HelpTooltip
                      label={`מידע על ${label}`}
                      boxClassName={`analysis-metric-tooltip-box${tooltip.rows ? ' analysis-metric-tooltip-box--dscr' : ''}`}
                    >
                        {tooltip.title && (
                          <strong className="analysis-metric-tooltip-title">
                            {tooltip.title}
                          </strong>
                        )}
                        {tooltip.title ? (
                          <p className="analysis-metric-tooltip-desc">
                            {tooltip.description}
                          </p>
                        ) : (
                          <strong className="analysis-metric-tooltip-title">
                            {tooltip.description}
                          </strong>
                        )}
                        <p className="analysis-metric-tooltip-formula" dir="ltr">
                          {tooltip.formula}
                        </p>
                        {tooltip.rows && (
                          <div className="analysis-metric-tooltip-rows">
                            {tooltip.rows.map(row => (
                              <div key={row.threshold}>
                                <span dir="ltr">{row.threshold}</span>
                                <strong className={`analysis-metric-tooltip-status--${row.tone}`}>
                                  {row.status}
                                </strong>
                              </div>
                            ))}
                          </div>
                        )}
                    </HelpTooltip>
                  )}
                </div>
                <strong dir="ltr">{display}</strong>
              </div>
              <FineBar value={value} />
            </div>
          </Fragment>
        ))}
      </div>
      <p className="analysis-score-disclaimer">
        ציון זה אינו ייעוץ השקעות ואינו מחליף בדיקה מקצועית.
      </p>
    </section>
  )
}

export default function InvestmentScore({ metrics }) {
  return <InvestmentScoreCard metrics={metrics} />
}
