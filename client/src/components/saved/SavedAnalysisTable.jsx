import { SavedRowActions } from './SavedUiControls'

const RISK_LABELS = {
  low: 'סיכון נמוך',
  medium: 'סיכון בינוני',
  high: 'סיכון גבוה',
}

function formatCurrency(amount) {
  if (typeof amount !== 'number' || Number.isNaN(amount)) return '—'
  return `${Math.round(amount).toLocaleString('he-IL')} ₪`
}

function formatYield(grossYield) {
  if (typeof grossYield !== 'number' || Number.isNaN(grossYield)) return '—'
  return `${grossYield.toFixed(2)}%`
}

function getPropertyTitle(item) {
  return (
    item.propertyTitle ||
    item.propertySnapshot?.title ||
    item.title ||
    item.name ||
    item.city ||
    'ניתוח נכס'
  )
}

function SparklinePlaceholder({ isPositive, gradientId }) {
  const strokeColor = isPositive ? '#1b6b4b' : '#2b5946'
  return (
    <div className="saved-card__chart" aria-hidden="true">
      <svg viewBox="0 0 320 96" className="saved-card__sparkline">
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={strokeColor} stopOpacity="0.18" />
            <stop offset="100%" stopColor={strokeColor} stopOpacity="0.01" />
          </linearGradient>
        </defs>
        <path
          d="M 4 82 Q 95 72, 180 56 T 316 28 L 316 92 L 4 92 Z"
          fill={`url(#${gradientId})`}
        />
        <path
          d="M 4 82 Q 95 72, 180 56 T 316 28"
          fill="none"
          stroke={strokeColor}
          strokeWidth="2.5"
          strokeLinecap="round"
        />
      </svg>
    </div>
  )
}

export default function SavedAnalysisTable({
  analyses,
  onViewDetails,
  onOpenFullAnalysis,
  onRequestDelete,
}) {
  return (
    <div className="saved-grid">
      {analyses.map((item, index) => {
        const cashFlow = Number(
          item.monthlyCashFlow ?? item.results?.monthlyCashFlow
        )
        const hasCashFlow = !Number.isNaN(cashFlow)
        const isPositive = hasCashFlow ? cashFlow >= 0 : false

        const badgeClass = isPositive
          ? 'saved-badge saved-badge--positive'
          : 'saved-badge saved-badge--negative'
        const badgeText = isPositive ? 'תזרים חיובי' : 'תזרים שלילי'

        const price =
          item.inputs?.purchasePrice ??
          item.propertyPrice ??
          item.price ??
          item.purchasePrice ??
          null

        const rent =
          item.inputs?.estimatedMonthlyRent ??
          item.inputs?.monthlyRent ??
          item.estimatedMonthlyRent ??
          item.monthlyRent ??
          item.rent ??
          item.expectedRent ??
          null

        const grossYield = item.grossYield ?? item.results?.grossYield ?? null

        const score =
          item.score ?? item.investmentScore ?? item.riskScore ?? '—'

        const cashFlowLabel = isPositive
          ? 'יישאר בכל חודש'
          : 'תוסיפו בכל חודש'
        const cashFlowDisplay = hasCashFlow
          ? `${Math.abs(Math.round(cashFlow)).toLocaleString('he-IL')} ₪`
          : '—'

        const rawId = item._id ?? item.id ?? index
        const gradientId = `savedSparkFill-${String(rawId).replace(/[^a-zA-Z0-9_-]/g, '_')}`

        return (
          <article key={item._id || item.id || index} className="saved-card">
            <div className="saved-card__header">
              <div>
                <h3 className="saved-card__title">{getPropertyTitle(item)}</h3>
                {typeof price === 'number' && !Number.isNaN(price) && (
                  <div className="saved-card__price">
                    <span className="ltr-num">
                      {Math.round(price).toLocaleString('he-IL')} ₪
                    </span>
                  </div>
                )}
              </div>
              <span className={badgeClass}>{badgeText}</span>
            </div>

            <SparklinePlaceholder isPositive={isPositive} gradientId={gradientId} />

            <div className="saved-card__rows">
              <div className="saved-card__row">
                <span>שכירות צפויה</span>
                <span className="ltr-num">
                  {typeof rent === 'number' && !Number.isNaN(rent)
                    ? formatCurrency(rent)
                    : '—'}
                </span>
              </div>
              <div className="saved-card__row">
                <span>תשואה ברוטו</span>
                <span className="ltr-num">{formatYield(grossYield)}</span>
              </div>
              {item.riskLevel && (
                <div className="saved-card__row">
                  <span>רמת סיכון</span>
                  <span>{RISK_LABELS[item.riskLevel] || item.riskLevel}</span>
                </div>
              )}
            </div>

            <div className="saved-card__summary">
              <div className="saved-card__score">
                <strong className="ltr-num">{score}</strong>
                <span>ציון</span>
              </div>
              <div className="saved-card__cashflow">
                <span>{cashFlowLabel}</span>
                <strong className="ltr-num">{cashFlowDisplay}</strong>
              </div>
            </div>

            <div className="saved-card__actions">
              <SavedRowActions
                onView={() => onViewDetails(item)}
                onFullAnalysis={() => onOpenFullAnalysis(item)}
                onDelete={() => onRequestDelete(item)}
              />
            </div>
          </article>
        )
      })}
    </div>
  )
}