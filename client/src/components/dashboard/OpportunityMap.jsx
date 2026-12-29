import { useLayoutEffect, useRef } from 'react'
import '../../styles/property-skeleton.css'
import { InfoHint } from '../common/RentHint'
import './OpportunityMap.css'

// Apartment sizes the thin diagonal lines mark, in m²
const SIZES = Array.from({ length: 33 }, (_, index) => 40 + index * 5)

const nis = (value) => Math.round(value).toLocaleString('en-US') + ' ₪'
const short = (value, unit, size) => +(value / size).toFixed(1) + unit
const nameOf = (item) =>
  item.rooms && item.city ? item.rooms + ' חדרים ב' + item.city : item.title

// The usual limit for unusually high values: upper quartile + 1.5 × IQR
function upperFence(values) {
  const sorted = [...values].sort((a, b) => a - b)
  const quartile = (fraction) => {
    const index = (sorted.length - 1) * fraction
    const low = Math.floor(index)
    const high = Math.ceil(index)
    return sorted[low] + (sorted[high] - sorted[low]) * (index - low)
  }
  const q1 = quartile(0.25)
  const q3 = quartile(0.75)
  return q3 + 1.5 * (q3 - q1)
}

/**
 * The range of the values with 8% room on each side, rounded to the step.
 * With trim (and 8 values or more, enough for quartiles), the top ends at
 * the upper fence, so a few very expensive properties do not stretch the
 * axis. The bottom always starts at the lowest value: the cheap ones keep
 * their real place.
 */
function range(values, step, trim = false) {
  const limit = trim && values.length >= 8 ? upperFence(values) : Infinity
  const min = Math.min(...values)
  const max = Math.max(...values.filter((v) => v <= limit))
  const room = (max - min) * 0.08 || step
  return [
    Math.max(0, Math.floor((min - room) / step) * step),
    Math.ceil((max + room) / step) * step,
  ]
}

// About `count` round values inside the range, for the grid and the labels
function ticks(min, max, count) {
  const raw = (max - min) / count
  const magnitude = 10 ** Math.floor(Math.log10(raw))
  const step = [1, 2, 2.5, 5, 10]
    .map((m) => m * magnitude)
    .find((s) => s >= raw)
  const values = []
  for (let v = Math.ceil(min / step) * step; v < max; v += step)
    if (v > min) values.push(v)
  return values
}

// From brass (t = 1, small sizes) to green (t = 0, large sizes)
function mix(t) {
  const [r, g, b] = [
    [198, 31],
    [139, 107],
    [51, 82],
  ].map(([from, to]) => Math.round(from * t + to * (1 - t)))
  return `rgb(${r},${g},${b})`
}

// The map's colours, written out: the panel is drawn in document.body,
// outside the map and its colour variables
const HELP_GREEN = '#86b9a2'
const HELP_BRASS = '#d6a24a'

/**
 * "How to read the map": the question mark next to the title opens the
 * app's question-mark panel (InfoHint), each line with a small sample of what
 * it explains. The budget line and the hollow ring are explained only when
 * the map shows them.
 */
function helpItems(budget, outside) {
  return [
    {
      icon: (
        <svg viewBox="0 0 30 18">
          <circle cx={budget ? 9 : 15} cy="9" r="4.5" fill={HELP_GREEN} stroke="none" />
          {budget && <circle cx="21" cy="9" r="4.5" fill={HELP_BRASS} stroke="none" />}
        </svg>
      ),
      text: budget
        ? 'כל נקודה היא דירה. נקודה בצבע פליז היא דירה בתקציב שלכם.'
        : 'כל נקודה היא דירה.',
    },
    {
      icon: (
        <svg viewBox="0 0 30 18">
          <path d="M3 9h22m-4-4 4 4-4 4" />
        </svg>
      ),
      text: 'ציר אופקי: מחיר הדירה. ימינה יקר יותר.',
    },
    {
      icon: (
        <svg viewBox="0 0 30 18">
          <path d="M15 16V2m-4 4 4-4 4 4" />
        </svg>
      ),
      text: 'ציר אנכי: מחיר למ״ר. נקודה נמוכה יותר זולה יותר ביחס לגודל שלה.',
    },
    {
      icon: (
        <svg viewBox="0 0 30 18">
          <path d="M3 13 21 3" strokeOpacity=".5" />
          <path d="M9 16 27 6" stroke={HELP_GREEN} strokeWidth="3" />
        </svg>
      ),
      text: 'כל קו אלכסוני הוא גודל דירה: דירות באותו גודל יושבות על אותו קו. הקו הירוק הוא הגודל של הדירה שבחרתם.',
    },
    budget && {
      icon: (
        <svg viewBox="0 0 30 18">
          <rect x="3" y="1" width="16" height="16" fill="rgba(214,162,74,.3)" stroke="none" />
          <path d="M19 1v16" stroke={HELP_BRASS} />
        </svg>
      ),
      text: 'הקו בצבע פליז הוא התקציב שלכם. הדירות משמאלו בתקציב.',
    },
    outside && {
      icon: (
        <svg viewBox="0 0 30 18">
          <circle cx="15" cy="9" r="4.5" fill="none" stroke={HELP_GREEN} strokeWidth="2.5" />
        </svg>
      ),
      text: 'עיגול ריק בקצה הימני: דירה יקרה מחוץ לטווח המפה.',
    },
  ].filter(Boolean)
}

/**
 * "Opportunity map": every point is an apartment, by its price (x) and its
 * price per m² (y). Thin diagonal lines mark apartment sizes and the shaded
 * area is the user's budget. Over an axis's numbers, a short label says what
 * the axis is. Built from positioned divs and one SVG, without a chart
 * library.
 */
export default function OpportunityMap({
  properties,
  budget,
  loading,
  plotsHidden = 0,
  selectedId,
  onSelect,
  pickedId,
  onPick,
}) {
  // The drawing area, for distances in pixels as they are seen
  const plotRef = useRef(null)
  // The tooltip, moved inwards when it would cross the side of the map or
  // of the screen (set on the element: no render of its own)
  const tipRef = useRef(null)
  useLayoutEffect(() => {
    function fit() {
      const tip = tipRef.current
      if (!tip) return
      tip.style.translate = ''
      const frame = tip.closest('.om-chart')?.getBoundingClientRect()
      if (!frame) return
      const rect = tip.getBoundingClientRect()
      const left = Math.max(frame.left, 0) + 4
      const right = Math.min(frame.right, document.documentElement.clientWidth) - 4
      const shift = rect.left < left ? left - rect.left : rect.right > right ? right - rect.right : 0
      if (shift) tip.style.translate = shift + 'px 0'
    }
    fit()
    window.addEventListener('resize', fit)
    return () => window.removeEventListener('resize', fit)
  })

  // Price per m² is calculated here, never stored
  const points = properties
    .filter((item) => item.price > 0 && item.sizeSqm > 0)
    .map((item) => ({ ...item, pricePerSqm: item.price / item.sizeSqm }))
  // The tooltip and the green size line show only for the apartment under
  // the mouse or picked on the map
  const selected = points.find((item) => item.adId === selectedId) ?? null

  const waiting = loading
  // Listed, but without a price or size to place them by
  const missing = properties.length - points.length

  let plot
  // Whether an expensive property is drawn as a hollow ring (for the help)
  let outside = false
  if (waiting) {
    plot = (
      <div className="om-plot om-plot-empty" aria-busy="true">
        <div className="om-skeleton property-skeleton-shimmer" />
      </div>
    )
  } else if (!points.length) {
    plot = (
      <div className="om-plot om-plot-empty">
        {/* No properties: the list under the map says why, once. Properties
            without a price or size cannot be placed */}
        {properties.length > 0 && <p>אין מספיק נתונים להצגת המפה</p>}
      </div>
    )
  } else {
    // Only the price axis is trimmed; price per m² keeps every point in place
    const [xMin, xMax] = range(points.map((item) => item.price), 100000, true)
    const [yMin, yMax] = range(points.map((item) => item.pricePerSqm), 1000)
    const xp = (v) => ((v - xMin) / (xMax - xMin)) * 100
    const yp = (v) => 100 - ((v - yMin) / (yMax - yMin)) * 100
    // A property past the range: at the right edge, as a hollow ring
    const isOut = (item) => item.price > xMax
    const px = (item) => Math.min(100, xp(item.price))
    outside = points.some(isOut)
    const line = (size) => ({
      x1: xp(xMin),
      y1: yp(xMin / size),
      x2: xp(xMax),
      y2: yp(xMax / size),
    })
    const x = selected && px(selected)
    const y = selected && yp(selected.pricePerSqm)
    // Above the point; below it near the top, moved inwards near the sides
    // (and by fit() when it still crosses them)
    const tipX = x < 15 ? '-10%' : x > 85 ? '-90%' : '-50%'
    const tipY = y < 20 ? '16px' : 'calc(-100% - 16px)'
    /**
     * A click: the apartment, then the others nearest to it on the map, by
     * the distance between the points as they are drawn (in pixels, so the
     * width and the height of the map count the same).
     */
    function pick(item) {
      onSelect(item.adId)
      const width = (plotRef.current?.clientWidth || 100) / 100
      const height = (plotRef.current?.clientHeight || 100) / 100
      const distance = (other) =>
        Math.hypot(
          (px(other) - px(item)) * width,
          (yp(other.pricePerSqm) - yp(item.pricePerSqm)) * height,
        )
      const order = points
        .filter((other) => other.adId !== item.adId)
        .map((other) => ({ id: other.adId, d: distance(other) }))
        .sort((a, b) => a.d - b.d)
        .map((other) => other.id)
      onPick?.(item.adId, [item.adId, ...order])
    }
    plot = (
      <div
        className="om-plot"
        dir="ltr"
        ref={plotRef}
        // Back to the apartment picked by a click once the mouse leaves
        onMouseLeave={() => onSelect(pickedId ?? null)}
      >
        {ticks(yMin, yMax, 4).map((v) => (
          <div key={v} className="om-grid" style={{ top: yp(v) + '%' }}>
            <span>{short(v, 'K', 1000)}</span>
          </div>
        ))}
        {budget != null && (
          <div
            className="om-budget"
            style={{ width: Math.min(100, Math.max(0, xp(budget))) + '%' }}
          />
        )}
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          {SIZES.map((size, j) => (
            <line
              key={size}
              {...line(size)}
              stroke={mix(1 - j / (SIZES.length - 1))}
              strokeWidth="1.2"
              strokeOpacity=".42"
              vectorEffect="non-scaling-stroke"
            />
          ))}
          {selected && (
            <line
              {...line(selected.sizeSqm)}
              stroke="var(--p)"
              strokeWidth="3"
              vectorEffect="non-scaling-stroke"
            />
          )}
        </svg>
        {points.map((item) => (
          <button
            key={item.adId}
            type="button"
            className={
              'om-dot' +
              (budget != null && item.price <= budget ? ' is-budget' : '') +
              (isOut(item) ? ' is-out' : '')
            }
            style={{ left: px(item) + '%', top: yp(item.pricePerSqm) + '%' }}
            aria-pressed={item.adId === selected?.adId}
            aria-label={
              nameOf(item) +
              ', ' +
              item.price.toLocaleString('en-US') +
              ' שקלים' +
              (isOut(item) ? ', מחוץ לטווח המפה' : '')
            }
            onMouseEnter={() => onSelect(item.adId)}
            onFocus={() => onSelect(item.adId)}
            onClick={() => pick(item)}
          >
            <i />
          </button>
        ))}
        {selected && (
        <div
          ref={tipRef}
          className="om-tip"
          dir="rtl"
          aria-live="polite"
          style={{
            left: x + '%',
            top: y + '%',
            transform: `translate(${tipX}, ${tipY})`,
          }}
        >
          <small>
            {nameOf(selected)}
            {selected.neighborhood ? ', ' + selected.neighborhood : ''}
          </small>
          <b>{nis(selected.price)}</b>
          <small>
            {nis(selected.pricePerSqm)} למ״ר {selected.areaWord},{' '}
            {selected.sizeSqm} מ״ר {selected.areaWord}
          </small>
          {isOut(selected) && <em>מחוץ לטווח המפה</em>}
        </div>
        )}
        {ticks(xMin, xMax, 4).map((v) => (
          <span key={v} className="om-x" style={{ left: xp(v) + '%' }}>
            {short(v, 'M', 1e6)}
          </span>
        ))}
        {/* Over an axis's numbers (or a tap, or Tab): what the axis is. The
            vertical one shows left of its numbers, the horizontal one under
            its numbers, both at the middle of the map */}
        {[
          ['om-axis-y', 'ציר אנכי: המחיר למ״ר'],
          ['om-axis-x', 'ציר אופקי: מחיר הנכס'],
        ].map(([axis, text]) => (
          <div key={axis} className={'om-axis ' + axis} tabIndex={0} aria-label={text}>
            <span className="om-axis-tip" dir="rtl" aria-hidden="true">
              {text}
            </span>
          </div>
        ))}
      </div>
    )
  }

  return (
    <section className="om-frame" aria-label="מפת ההזדמנויות">
      <div className="om-in">
        <div className="om-chart">
          <div className="om-head">
            {/* The explanation is under the question mark, not under the
                title */}
            <div className="om-title">
              <h2>מפת ההזדמנויות</h2>
              <InfoHint
                label="איך קוראים את המפה"
                title="איך קוראים את המפה"
                items={helpItems(budget != null, !waiting && outside)}
              />
            </div>
            <div className="om-meta">
              {/* The map's legend: every dot is an apartment, a brass one is
                  within the budget (only when the profile has a budget) */}
              <span className="om-pill">
                <i className="is-flat" aria-hidden="true" />
                דירה
              </span>
              {budget != null && (
                <span className="om-pill">
                  <i aria-hidden="true" />
                  בתקציב שלך
                </span>
              )}
            </div>
          </div>
          {plot}
          {!waiting && ((points.length > 0 && missing > 0) || plotsHidden > 0) && (
            <p className="om-note">
              {[
                points.length > 0 && missing > 0 && (missing === 1
                  ? 'נכס אחד לא מוצג במפה כי חסר לו מחיר או שטח.'
                  : `${missing} נכסים לא מוצגים במפה כי חסר להם מחיר או שטח.`),
                // The price per m² of a plot is of land, not of an apartment
                plotsHidden > 0 && (plotsHidden === 1
                  ? 'מגרש אחד לא מוצג במפה, כי המחיר למ״ר שלו הוא של קרקע.'
                  : `${plotsHidden} מגרשים לא מוצגים במפה, כי המחיר למ״ר שלהם הוא של קרקע.`),
              ].filter(Boolean).join(' ')}
            </p>
          )}
          {!waiting && points.length > 0 && (
            // Hidden in a div: a table does not shrink to 1px by itself
            <div className="om-sr">
              <table>
                <caption>הדירות במפת ההזדמנויות</caption>
                <thead>
                  <tr>
                    <th scope="col">דירה</th>
                    <th scope="col">מחיר</th>
                    <th scope="col">שטח</th>
                    <th scope="col">מחיר למ״ר</th>
                    <th scope="col">בתקציב</th>
                  </tr>
                </thead>
                <tbody>
                  {points.map((item) => (
                    <tr key={item.adId}>
                      <th scope="row">{nameOf(item)}</th>
                      <td>{nis(item.price)}</td>
                      <td>{item.sizeSqm} מ״ר {item.areaWord}</td>
                      <td>{nis(item.pricePerSqm)}</td>
                      <td>{budget != null && item.price <= budget ? 'כן' : 'לא'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </section>
  )
}
