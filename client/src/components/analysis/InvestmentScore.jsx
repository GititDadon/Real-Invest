import { Fragment, useState } from 'react'
import { BadgeCheck } from 'lucide-react'
import HelpTooltip from './HelpTooltip'
import {
  calculateDebtCoverageScore,
  calculateInvestmentScore,
  calculateProjectedInvestment,
} from '../../utils/investmentCalculations'
import formatCurrency from '../../utils/formatCurrency'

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
        description: 'בודק פי כמה ההכנסה הנקייה משכירות (אחרי הוצאות שוטפות) מכסה את החזר המשכנתא החודשי.',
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
      sectionTitle: 'מדדי עסקה נוספים',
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

export function InvestmentScoreCard({
  metrics,
  annualGrowthRate = 3,
  title = 'ציון כדאיות ראשוני',
  subtitle = 'מדד המחשה המבוסס על הנתונים שהוזנו',
  holdingYears,
  onHoldingYearsChange,
}) {
  const [internalHoldingYears, setInternalHoldingYears] = useState(10)
  const selectedHoldingYears = holdingYears ?? internalHoldingYears
  const setHoldingYears = onHoldingYearsChange ?? setInternalHoldingYears
  const score = calculateInvestmentScore(metrics)
  const criteria = getScoreCriteria(metrics)
  const projectedInvestment = calculateProjectedInvestment(
    metrics,
    annualGrowthRate,
    selectedHoldingYears
  )
  const projectedProfit = projectedInvestment.netProfit
  const investedEquity = Number(metrics.equity) || 0
  const profitPercent = investedEquity > 0
    ? (projectedProfit / investedEquity) * 100
    : null
  const projectedAmountClass = amount => (
    `analysis-metric-tooltip-value${amount < 0 ? ' is-negative' : ''}`
  )

  return (
    <section className="analysis-score-card">
      <div className="analysis-score-header">
        <span className="analysis-score-icon" aria-hidden="true">
          <BadgeCheck size={22} />
        </span>
        <div>
          <div className="analysis-score-title-row">
            <h2>{title}</h2>
          </div>
          <p>{subtitle}</p>
        </div>
        <strong className="analysis-score-value financial-number">
          {score}<small>/100</small>
        </strong>
      </div>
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
              <div className="analysis-score-track">
                <span style={{ width: `${value}%` }} />
              </div>
            </div>
          </Fragment>
        ))}
      </div>
      <div className="analysis-score-profit">
        <div className="analysis-score-profit-heading">
          <div className="analysis-score-profit-title">
            <span>רווח לאחר החזקה בנכס</span>
            <HelpTooltip
              label="איך מחושב הרווח לאחר החזקה בנכס"
              boxClassName="analysis-metric-tooltip-box analysis-metric-tooltip-box--profit"
            >
                <strong className="analysis-metric-tooltip-title">
                  חישוב הרווח לאחר ההחזקה
                </strong>
                <p className="analysis-metric-tooltip-desc">
                  החישוב כולל עליית ערך שנתית של {annualGrowthRate}%,
                  תזרים שכירות לאחר הוצאות והחזרים, ובניכוי יתרת המשכנתה
                  בסוף התקופה. השכירות וההוצאות נחשבות קבועות לאורך התקופה.
                </p>
                <div className="analysis-metric-tooltip-rows">
                  <div>
                    <span>שווי הנכס הצפוי</span>
                    <strong className={projectedAmountClass(projectedInvestment.projectedPropertyValue)}>
                      {formatCurrency(projectedInvestment.projectedPropertyValue)}
                    </strong>
                  </div>
                  <div>
                    <span>
                      {projectedInvestment.propertyValueChange >= 0
                        ? 'עליית ערך הנכס'
                        : 'ירידת ערך הנכס'}
                    </span>
                    <strong className={projectedAmountClass(projectedInvestment.propertyValueChange)}>
                      {formatCurrency(projectedInvestment.propertyValueChange)}
                    </strong>
                  </div>
                  <div>
                    <span>
                      {projectedInvestment.cumulativeCashFlow >= 0
                        ? 'רווח מתזרים השכירות'
                        : 'הפסד מתזרים השכירות'}
                    </span>
                    <strong className={projectedAmountClass(projectedInvestment.cumulativeCashFlow)}>
                      {formatCurrency(projectedInvestment.cumulativeCashFlow)}
                    </strong>
                  </div>
                  <div>
                    <span>יתרת המשכנתה בסוף התקופה</span>
                    <strong className={projectedAmountClass(projectedInvestment.remainingMortgageBalance)}>
                      {formatCurrency(projectedInvestment.remainingMortgageBalance)}
                    </strong>
                  </div>
                  <div>
                    <span>הון עצמי שהושקע</span>
                    <strong className={projectedAmountClass(projectedInvestment.equity)}>
                      {formatCurrency(projectedInvestment.equity)}
                    </strong>
                  </div>
                </div>
            </HelpTooltip>
          </div>
          <label>
            <span>מספר שנים</span>
            <select
              value={selectedHoldingYears}
              onChange={event => setHoldingYears(Number(event.target.value))}
              aria-label="מספר שנים לחישוב רווח"
            >
              <option value={5}>5</option>
              <option value={10}>10</option>
              <option value={20}>20</option>
              <option value={25}>25</option>
              <option value={30}>30</option>
            </select>
          </label>
        </div>
        <strong className="financial-number" dir="ltr">
          {formatCurrency(projectedProfit)}
        </strong>
        <p>
          <span dir="ltr">
            {profitPercent === null ? '—' : `${profitPercent.toFixed(1)}%`}
          </span>
          {' '}תשואה על ההון המושקע
        </p>
      </div>
      <p className="analysis-score-disclaimer">
        ציון זה אינו ייעוץ השקעות ואינו מחליף בדיקה מקצועית.
      </p>
    </section>
  )
}

export default function InvestmentScore({
  metrics,
  annualGrowthRate,
  holdingYears,
  onHoldingYearsChange,
}) {
  return (
    <InvestmentScoreCard
      metrics={metrics}
      annualGrowthRate={annualGrowthRate}
      holdingYears={holdingYears}
      onHoldingYearsChange={onHoldingYearsChange}
    />
  )
}