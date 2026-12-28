import { Trash2 } from 'lucide-react'
import Skeleton from '../common/Skeleton'
import { analysisCardTitle, analysisWhen } from '../../utils/analysisDisplay'

// The score chart's drawing area (the SVG stretches to the card's width)
const WIDTH = 320
const HEIGHT = 100
const BOTTOM = 98
// A rising line, 0 on the left and 100 on the right
const LINE = [
  [0, 86], [30, 83], [60, 80], [95, 78], [125, 74], [150, 71], [175, 70],
  [185, 67], [215, 66], [250, 66], [270, 65], [285, 63], [295, 52],
  [305, 49], [312, 34], [320, 31],
]
// Lines under it, from green to gold
const FAN_LINES = 11
const FAN_FROM = [0x1e, 0x7a, 0x57]
const FAN_TO = [0xd9, 0xa8, 0x4e]

const toPath = (points) =>
  `M${points.map(([x, y]) => `${x} ${y.toFixed(1)}`).join(' L')}`

const fanColor = (t) =>
  `rgb(${FAN_FROM.map((from, i) => Math.round(from + (FAN_TO[i] - from) * t)).join(',')})`

const FAN_PATHS = Array.from({ length: FAN_LINES }, (_, index) => {
  const k = index + 1
  const t = k / (FAN_LINES + 1)
  return {
    d: toPath(LINE.map(([x, y]) => [x, y + (BOTTOM - y) * t])),
    color: fanColor(k / FAN_LINES),
  }
})
const LINE_PATH = toPath(LINE)

// The line's height at x
function lineY(x) {
  for (let i = 1; i < LINE.length; i += 1) {
    const [x0, y0] = LINE[i - 1]
    const [x1, y1] = LINE[i]
    if (x <= x1) return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0)
  }
  return LINE[LINE.length - 1][1]
}

/**
 * The line with a dot at the analysis's score; "ציון X" shows above the dot
 * while pointing anywhere on the chart (or on keyboard focus on the dot).
 * Near an edge the bubble opens inward, so the card does not cut it.
 */
function ScoreChart({ score }) {
  const hasScore = typeof score === 'number' && !Number.isNaN(score)
  const position = hasScore ? Math.max(0, Math.min(100, score)) : 0
  const x = (WIDTH * position) / 100
  const edge = position < 12 ? ' is-start' : position > 88 ? ' is-end' : ''

  return (
    <div className="saved-score-chart">
      <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} preserveAspectRatio="none" aria-hidden="true">
        <g className="saved-score-chart__fan">
          {FAN_PATHS.map((path) => (
            <path key={path.d} d={path.d} stroke={path.color} />
          ))}
        </g>
        {hasScore && (
          <line className="saved-score-chart__mark" x1={x} y1="0" x2={x} y2={HEIGHT} />
        )}
        <path className="saved-score-chart__line" d={LINE_PATH} />
      </svg>
      {hasScore && (
        <span
          className={`saved-score-dot${edge}`}
          style={{ left: `${position}%`, top: `${(lineY(x) / HEIGHT) * 100}%` }}
          tabIndex={0}
          aria-label={`ציון ${score}`}
        >
          <span className="saved-tip" role="tooltip">
            ציון <b className="saved-num">{score}</b>
          </span>
        </span>
      )}
    </div>
  )
}

const shekels = (amount) =>
  typeof amount === 'number' && !Number.isNaN(amount)
    ? `${amount.toLocaleString('he-IL')} ₪`
    : '—'

/**
 * One saved analysis: title, price and date, the cash-flow badge, the score
 * chart, rent and gross yield, then the monthly cash flow (its sentence
 * only while pointing at it), "ניתוח מלא" and delete.
 */
export default function SavedAnalysisCard({
  analysis,
  revealIndex = 0,
  onOpenFullAnalysis,
  onRequestDelete,
}) {
  const { inputs = {}, results = {} } = analysis
  const price = inputs.purchasePrice ?? analysis.propertySnapshot?.price
  const cashFlow = results.monthlyCashFlow
  const hasCashFlow = typeof cashFlow === 'number' && !Number.isNaN(cashFlow)
  const isPositive = hasCashFlow && cashFlow >= 0
  const cashFlowSentence = isPositive ? 'יישאר בכל חודש' : 'תוסיפו בכל חודש'
  const grossYield = results.grossYield
  const title = analysisCardTitle(analysis)
  const when = analysisWhen(analysis)

  return (
    <article
      className="saved-card"
      data-reveal
      // One after another, then all together after the first row or two
      style={{ '--reveal-delay': `${Math.min(revealIndex, 8) * 60}ms` }}
    >
      <div className="saved-card__head">
        <div className="saved-card__heading">
          <h2>{title}</h2>
          <p>
            <span className="saved-num">{shekels(price)}</span>
            {when && ` • ${when}`}
          </p>
        </div>
        {hasCashFlow && (
          <span className={`saved-status ${isPositive ? 'is-positive' : 'is-negative'}`}>
            {isPositive ? 'תזרים חיובי' : 'תזרים שלילי'}
          </span>
        )}
      </div>

      <ScoreChart score={results.score} />

      <dl className="saved-card__rows">
        <div>
          <dt>שכירות חודשית</dt>
          <dd className="saved-num">{shekels(inputs.estimatedMonthlyRent)}</dd>
        </div>
        <div>
          <dt>תשואה ברוטו</dt>
          <dd className="saved-num">
            {typeof grossYield === 'number' ? `${grossYield.toFixed(2)}%` : '—'}
          </dd>
        </div>
      </dl>

      <div className="saved-card__foot">
        {hasCashFlow && (
          <div
            className={`saved-cashflow ${isPositive ? 'is-positive' : 'is-negative'}`}
            tabIndex={0}
            aria-label={`${shekels(cashFlow)}, ${cashFlowSentence}`}
          >
            <strong className="saved-num">{shekels(cashFlow)}</strong>
            <span className="saved-tip" role="tooltip">{cashFlowSentence}</span>
          </div>
        )}
        <button
          type="button"
          className="saved-card__open"
          onClick={() => onOpenFullAnalysis(analysis)}
        >
          ניתוח מלא
        </button>
        <button
          type="button"
          className="saved-card__delete"
          onClick={() => onRequestDelete(analysis)}
          aria-label={`מחיקת הניתוח של ${title}`}
          title="מחיקה"
        >
          <Trash2 size={18} aria-hidden="true" />
        </button>
      </div>
    </article>
  )
}

/**
 * The card while the analyses load: the same frame and places, grey bars in
 * place of the data, and the line's place lightly shaded.
 */
export function SavedAnalysisCardSkeleton() {
  return (
    <div className="saved-card saved-card--skeleton" aria-hidden="true">
      <div className="saved-card__head">
        <div className="saved-card__heading">
          <Skeleton width={150} height={18} />
          <Skeleton width={170} height={13} style={{ marginTop: 8 }} />
        </div>
        <Skeleton width={78} height={26} radius={999} />
      </div>
      <div className="saved-score-chart saved-score-chart--skeleton skeleton-shimmer" />
      <div className="saved-card__rows">
        <div>
          <Skeleton width={84} height={13} />
          <Skeleton width={64} height={16} />
        </div>
        <div>
          <Skeleton width={72} height={13} />
          <Skeleton width={48} height={16} />
        </div>
      </div>
      <div className="saved-card__foot">
        <Skeleton width={96} height={44} radius={12} />
        <Skeleton height={44} radius={12} />
        <Skeleton width={44} height={44} radius={12} />
      </div>
    </div>
  )
}
