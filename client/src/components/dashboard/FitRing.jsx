// The personal fit score on a ring of fine ticks, as the score of the
// analysis page (InvestmentScore's ScoreDial), smaller: lit clockwise from
// the top, the number in the middle and one short caption under it.
const TICKS = 60

/**
 * fit: { score, coverage } from listingFit, or null when there is no score
 * (a plot, or not enough data); plot says which of the two. caption: false
 * leaves out the words under the ring (the advisor says them above it);
 * total adds "/100" under the number.
 */
export default function FitRing({ fit, plot, caption: withCaption = true, total = false }) {
  const score = fit ? fit.score : null
  const lit = score == null ? 0 : Math.round((score / 100) * TICKS)
  const partial = fit && fit.coverage < 100
  const caption = score == null
    ? plot ? 'מגרש · ללא דירוג' : 'אין מספיק נתונים'
    : partial ? 'ציון חלקי' : 'התאמה אישית'
  const label = score == null
    ? 'התאמה אישית: ' + (plot ? 'מגרש, ללא דירוג מגורים' : 'אין מספיק נתונים לציון התאמה')
    : `התאמה אישית ${score} מתוך 100` + (partial ? ` · ציון חלקי, כיסוי ${fit.coverage}% מהנתונים` : '')

  return (
    <div className="rd-fit-ring" role="img" aria-label={label} title={label}>
      <span className="rd-fit-ring-dial">
        <svg viewBox="0 0 200 200" aria-hidden="true">
          {Array.from({ length: TICKS }, (_, index) => {
            const angle = (index / TICKS) * Math.PI * 2 - Math.PI / 2
            const inner = index % 5 === 0 ? 72 : 78
            return (
              <line
                key={index}
                className={index < lit ? 'is-on' : undefined}
                x1={100 + Math.cos(angle) * inner}
                y1={100 + Math.sin(angle) * inner}
                x2={100 + Math.cos(angle) * 94}
                y2={100 + Math.sin(angle) * 94}
              />
            )
          })}
        </svg>
        <b className="financial-number" aria-hidden="true">
          {score ?? '—'}
          {total && score != null && <small dir="ltr">/100</small>}
        </b>
      </span>
      {withCaption && <small aria-hidden="true">{caption}</small>}
    </div>
  )
}
