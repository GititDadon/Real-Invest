import { SavedRowActions } from './SavedUiControls'
import { analysisTitle } from '../../utils/analysisDisplay'

const RISK_LABELS = {
  low: 'סיכון נמוך',
  medium: 'סיכון בינוני',
  high: 'סיכון גבוה',
}

function formatDate(isoDate) {
  if (!isoDate) return '—'
  const date = new Date(isoDate)
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleDateString('he-IL')
}

function formatCurrency(amount) {
  if (typeof amount !== 'number' || Number.isNaN(amount)) return '—'
  return `${amount.toLocaleString('he-IL')} ₪`
}

function formatYield(grossYield) {
  if (typeof grossYield !== 'number' || Number.isNaN(grossYield)) return '—'
  return `${grossYield.toFixed(2)}%`
}

function SavedGrowthChart() {
  return (
    <svg
      className="saved-growth-chart"
      viewBox="0 0 320 112"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="savedChartFade" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#1e7a57" stopOpacity="0.16" />
          <stop offset="100%" stopColor="#1e7a57" stopOpacity="0" />
        </linearGradient>
      </defs>
      <g className="saved-growth-chart__grid">
        <line x1="0" y1="28" x2="320" y2="28" />
        <line x1="0" y1="56" x2="320" y2="56" />
        <line x1="0" y1="84" x2="320" y2="84" />
      </g>
      <path
        className="saved-growth-chart__area"
        d="M0 94 C55 88 92 82 132 74 C175 65 215 54 320 28 L320 112 L0 112 Z"
      />
      <g className="saved-growth-chart__fan">
        <path d="M0 94 C70 84 155 66 320 30" />
        <path d="M0 94 C70 86 155 70 320 38" />
        <path d="M0 94 C70 88 155 74 320 46" />
        <path d="M0 94 C70 90 155 78 320 54" />
        <path d="M0 94 C70 92 155 82 320 62" />
        <path d="M0 94 C70 94 155 86 320 70" />
      </g>
      <path
        className="saved-growth-chart__line"
        d="M0 94 C55 88 92 82 132 74 C175 65 215 54 320 28"
      />
    </svg>
  )
}

export default function SavedAnalysisTable({
  analyses,
  onViewDetails,
  onOpenFullAnalysis,
  onRequestDelete,
}) {
  return (
    <div className="saved-table-wrap">
      <table className="saved-table">
        <thead>
          <tr>
            <th scope="col">שם נכס</th>
            <th scope="col">עודכן</th>
            <th scope="col">תשואה ברוטו</th>
            <th scope="col">תזרים חודשי</th>
            <th scope="col">רמת סיכון</th>
            <th scope="col">פעולות</th>
          </tr>
        </thead>
        <tbody>
          {analyses.map((item) => {
            const purchasePrice =
              typeof item.inputs?.purchasePrice === 'number'
                ? item.inputs.purchasePrice
                : item.propertySnapshot?.price
            const purchasePriceDisplay =
              typeof purchasePrice === 'number'
                ? `${purchasePrice.toLocaleString('he-IL')} ₪`
                : '—'
            const score =
              typeof item.results?.score === 'number'
                ? item.results.score
                : null
            const monthlyCashFlow = item.results?.monthlyCashFlow
            const cashFlowText =
              typeof monthlyCashFlow === 'number'
                ? `${monthlyCashFlow.toLocaleString('he-IL')} ₪`
                : '—'
            const monthlyRent =
              typeof item.inputs?.estimatedMonthlyRent === 'number'
                ? `${item.inputs.estimatedMonthlyRent.toLocaleString('he-IL')} ₪`
                : '—'
            const isPositiveCashFlow =
              typeof monthlyCashFlow === 'number' && monthlyCashFlow >= 0
            const statusText = isPositiveCashFlow ? 'תזרים חיובי' : 'תזרים שלילי'
            const statusClass = isPositiveCashFlow
              ? 'saved-status saved-status--positive'
              : 'saved-status saved-status--negative'
            const cashFlowClass =
              item.results?.monthlyCashFlow >= 0
                ? 'saved-cashflow--positive'
                : 'saved-cashflow--negative'

            const riskClass = `saved-badge saved-badge--${item.results?.riskLevel || 'low'}`

            return (
              <tr key={item._id}>
                <td>
                  <div className="saved-card-heading">
                    <div className="saved-card-heading__text">
                      <strong>{analysisTitle(item)}</strong>
                      <span className="saved-card-price saved-num">{purchasePriceDisplay}</span>
                    </div>
                    <span className={statusClass}>{statusText}</span>
                  </div>
                </td>
                <td className="saved-growth-chart-cell">
                  <SavedGrowthChart />
                </td>
                <td className="saved-num">{monthlyRent}</td>
                <td className="saved-num">
                  {formatYield(item.results?.grossYield)}
                </td>
                <td>
                  <span className={riskClass}>
                    {RISK_LABELS[item.results?.riskLevel] || item.results?.riskLevel || '—'}
                  </span>
                </td>
                <td>
                  <div className="saved-card-footer">
                    <div className="saved-card-footer__summary">
                      <div className="saved-card-footer__metric">
                        <strong className="saved-card-footer__amount">
                          {score !== null ? score : '—'}
                        </strong>
                        <span>ציון</span>
                      </div>
                      <div className="saved-card-footer__metric saved-card-footer__metric--cashflow">
                        <strong className="saved-card-footer__amount saved-num">
                          {cashFlowText}
                        </strong>
                        <span>{monthlyCashFlow >= 0 ? 'תוסיפו בכל חודש' : 'יישאר בכל חודש'}</span>
                      </div>
                    </div>
                    <SavedRowActions
                      onView={() => onViewDetails(item)}
                      onFullAnalysis={() => onOpenFullAnalysis(item)}
                      onDelete={() => onRequestDelete(item)}
                    />
                  </div>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
