import { SavedRowActions } from './SavedUiControls'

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
            <th scope="col">תאריך</th>
            <th scope="col">תשואה ברוטו</th>
            <th scope="col">תזרים חודשי</th>
            <th scope="col">רמת סיכון</th>
            <th scope="col">פעולות</th>
          </tr>
        </thead>
        <tbody>
          {analyses.map((item) => {
            const cashFlowClass =
              item.monthlyCashFlow >= 0
                ? 'saved-cashflow--positive'
                : 'saved-cashflow--negative'

            const riskClass = `saved-badge saved-badge--${item.riskLevel || 'low'}`

            return (
              <tr key={item._id}>
                <td>
                  <strong>{item.propertyTitle}</strong>
                </td>
                <td className="saved-num">{formatDate(item.createdAt)}</td>
                <td className="saved-num">{formatYield(item.grossYield)}</td>
                <td className={`saved-num ${cashFlowClass}`}>
                  {formatCurrency(item.monthlyCashFlow)}
                </td>
                <td>
                  <span className={riskClass}>
                    {RISK_LABELS[item.riskLevel] || item.riskLevel || '—'}
                  </span>
                </td>
                <td>
                  <SavedRowActions
                    onView={() => onViewDetails(item)}
                    onFullAnalysis={() => onOpenFullAnalysis(item)}
                    onDelete={() => onRequestDelete(item)}
                  />
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}