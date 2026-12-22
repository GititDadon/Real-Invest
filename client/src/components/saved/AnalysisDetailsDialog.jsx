import { useEffect } from 'react'
import { analysisLocation, analysisTitle } from '../../utils/analysisDisplay'
import { RentHint } from '../common/RentHint'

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

export default function AnalysisDetailsDialog({
  analysis,
  onClose,
  onOpenFullAnalysis,
}) {
  useEffect(() => {
    if (!analysis) return undefined

    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        onClose()
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [analysis, onClose])

  if (!analysis) return null

  return (
    <div
      className="saved-dialog-backdrop"
      role="presentation"
      onClick={onClose}
    >
      <div
        className="saved-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="analysis-details-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="saved-dialog__header">
          <h2 id="analysis-details-title" className="saved-dialog__title">
            פרטי ניתוח — {analysisTitle(analysis)}
          </h2>
          <button
            type="button"
            className="saved-btn btn"
            onClick={onClose}
            aria-label="סגירת חלון פרטים"
          >
            סגירה
          </button>
        </div>

        <div className="saved-dialog__grid">
          <div className="saved-dialog__cell">
            <div className="saved-dialog__label">עיר וכתובת</div>
            <div className="saved-dialog__value">
              {analysisLocation(analysis)}
            </div>
          </div>

          <div className="saved-dialog__cell">
            <div className="saved-dialog__label">עודכן לאחרונה</div>
            <div className="saved-dialog__value saved-num">
              {formatDate(analysis.updatedAt || analysis.createdAt)}
            </div>
          </div>

          <div className="saved-dialog__cell">
            <div className="saved-dialog__label">מחיר רכישה</div>
            <div className="saved-dialog__value saved-num">
              {formatCurrency(analysis.inputs?.purchasePrice)}
            </div>
          </div>

          <div className="saved-dialog__cell">
            <div className="saved-dialog__label rent-label">
              שכירות חודשית
              <RentHint
                source={analysis.inputs?.rentSource ?? 'saved'}
                amount={analysis.inputs?.estimatedMonthlyRent ?? ''}
                estimate={analysis.inputs?.rentEstimate ?? null}
              />
            </div>
            <div className="saved-dialog__value saved-num">
              {formatCurrency(analysis.inputs?.estimatedMonthlyRent)}
            </div>
          </div>

          <div className="saved-dialog__cell">
            <div className="saved-dialog__label">הון עצמי / משכנתא</div>
            <div className="saved-dialog__value saved-num">
              {formatCurrency(analysis.inputs?.equity)} / {formatCurrency(analysis.inputs?.mortgageAmount)}
            </div>
          </div>

          <div className="saved-dialog__cell">
            <div className="saved-dialog__label">תשואה ברוטו</div>
            <div className="saved-dialog__value saved-num">
              {formatYield(analysis.results?.grossYield)}
            </div>
          </div>

          <div className="saved-dialog__cell">
            <div className="saved-dialog__label">תזרים חודשי</div>
            <div
              className={`saved-dialog__value saved-num ${
                analysis.results?.monthlyCashFlow >= 0
                  ? 'saved-cashflow--positive'
                  : 'saved-cashflow--negative'
              }`}
            >
              {formatCurrency(analysis.results?.monthlyCashFlow)}
            </div>
          </div>

          <div className="saved-dialog__cell">
            <div className="saved-dialog__label">ציון ורמת סיכון</div>
            <div className="saved-dialog__value saved-num">
              {typeof analysis.results?.score === 'number' ? `${analysis.results.score}/100 · ` : ''}
              {RISK_LABELS[analysis.results?.riskLevel] || analysis.results?.riskLevel || '—'}
            </div>
          </div>
        </div>

        <div className="saved-dialog__footer">
          <button
            type="button"
            className="saved-btn btn"
            onClick={onClose}
          >
            סגירה
          </button>
          <button
            type="button"
            className="saved-btn saved-btn--primary btn"
            onClick={() => onOpenFullAnalysis(analysis)}
          >
            פתיחת ניתוח מלא
          </button>
        </div>
      </div>
    </div>
  )
}