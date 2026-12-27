import { useEffect, useMemo, useRef, useState } from 'react'
import { ChevronDown, ChevronUp } from 'lucide-react'
import HelpTooltip from './HelpTooltip'
import formatCurrency from '../../utils/formatCurrency'
import {
  calculateProjectedInvestment,
  projectPropertyValue,
} from '../../utils/investmentCalculations'

// The lines: every 0.5% from a decline of 6% a year to a rise of 10%
const FAN_MIN = -6
const FAN_MAX = 10
const FAN_STEP = 0.5
const FAN_RATES = Array.from(
  { length: Math.round((FAN_MAX - FAN_MIN) / FAN_STEP) + 1 },
  (_, index) => +(FAN_MIN + index * FAN_STEP).toFixed(2),
)
// What may be chosen in the rate box: wider than the lines, against typos.
// A rate beyond the lines is drawn dashed and the chart stretches to it.
const RATE_MIN = -10
const RATE_MAX = 20
const RATE_STEP = 0.5

const YEARS = 20
const YEAR_TICKS = [0, 5, 10, 15, 20]
const DEFAULT_FOCUS_YEAR = 10
// The chart is drawn in these units and stretched to the card
const W = 700
const H = 300
const DOMAIN_ANIMATION_MS = 350

const GOLD = [214, 178, 120]
const GREEN = [36, 75, 67]
const SOFT_RED = [217, 184, 179]
const RED = [185, 64, 64]

function mix(from, to, t) {
  return `rgb(${from.map((value, index) => Math.round(value + (to[index] - value) * t))})`
}

// Rising: gold to green. Falling: a soft red, stronger the steeper the decline
function lineColor(rate) {
  return rate >= 0
    ? mix(GOLD, GREEN, rate / FAN_MAX)
    : mix(SOFT_RED, RED, rate / FAN_MIN)
}

const isOutsideFan = rate => rate < FAN_MIN || rate > FAN_MAX
const clampRate = rate => Math.min(RATE_MAX, Math.max(RATE_MIN, rate))
const sameRate = (a, b) => Math.abs(a - b) < 1e-9

function parseRate(text) {
  const clean = String(text).replace(',', '.').replace('%', '').replace('−', '-').trim()
  const number = Number(clean)
  return clean !== '' && Number.isFinite(number) ? Math.round(number * 10) / 10 : null
}

// One step up or down; from a typed rate like 3.1, up is 3.5 and down is 3
function stepRate(rate, direction) {
  const steps = rate / RATE_STEP
  const next = direction > 0
    ? Math.floor(steps + 1e-9) + 1
    : Math.ceil(steps - 1e-9) - 1
  return clampRate(next * RATE_STEP)
}

// The value range: all the lines, and a chosen rate beyond them
function domainFor(price, rate) {
  const end = projectPropertyValue(price, rate, YEARS)
  return {
    lo: Math.min(projectPropertyValue(price, FAN_MIN, YEARS), end),
    hi: Math.max(projectPropertyValue(price, FAN_MAX, YEARS), end),
  }
}

// The range moves smoothly when a rate beyond the lines stretches the chart
function useAnimatedDomain(target) {
  const [domain, setDomain] = useState(target)
  const domainRef = useRef(target)

  useEffect(() => {
    const from = domainRef.current
    if (from.lo === target.lo && from.hi === target.hi) return undefined

    const apply = next => {
      domainRef.current = next
      setDomain(next)
    }
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      apply(target)
      return undefined
    }

    let frame
    const start = performance.now()
    const tick = now => {
      const t = Math.min((now - start) / DOMAIN_ANIMATION_MS, 1)
      const ease = 1 - (1 - t) ** 3
      apply({
        lo: from.lo + (target.lo - from.lo) * ease,
        hi: from.hi + (target.hi - from.hi) * ease,
      })
      if (t < 1) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [target])

  return domain
}

// Round steps for the value axis, with today's price always marked
function valueTicks(price, { lo, hi }) {
  const range = hi - lo
  if (!(range > 0)) return [price]
  const raw = range / 4
  const power = 10 ** Math.floor(Math.log10(raw))
  const step = [1, 2, 2.5, 5, 10].map(m => m * power).find(m => m >= raw)
  const ticks = []
  for (let value = Math.ceil(lo / step) * step; value <= hi; value += step) {
    if (Math.abs(value - price) / range > 0.08) ticks.push(value)
  }
  return [price, ...ticks]
}

const shortValue = value =>
  `₪${(value / 1e6).toFixed(value >= 1e7 ? 0 : 1)}M`

const percent = rate => <bdi dir="ltr">{rate}%</bdi>

const yearLabel = year =>
  year === 0 ? 'היום' : year === YEARS ? `${year} שנה` : `${year} שנים`

const amountClass = amount =>
  `analysis-metric-tooltip-value${amount < 0 ? ' is-negative' : ''}`

export default function GrowthProjection({ purchasePrice, annualGrowthRate, onAnnualGrowthRateChange, metrics }) {
  const price = Math.max(0, Number(purchasePrice) || 0)
  const rate = Number(annualGrowthRate) || 0
  const [preview, setPreview] = useState(null)
  const [focusYear, setFocusYear] = useState(DEFAULT_FOCUS_YEAR)
  const [draft, setDraft] = useState(null)
  const plotRef = useRef(null)
  const rateBoxRef = useRef(null)

  const target = useMemo(() => domainFor(price, rate), [price, rate])
  const domain = useAnimatedDomain(target)

  const x = year => (year / YEARS) * W
  const y = value => (1 - (value - domain.lo) / (domain.hi - domain.lo || 1)) * H
  const path = lineRate => {
    let d = ''
    for (let i = 0; i <= YEARS * 4; i++) {
      const year = i / 4
      d += `${i ? ' L' : 'M'} ${x(year).toFixed(1)} ${y(projectPropertyValue(price, lineRate, year)).toFixed(1)}`
    }
    return d
  }

  function choose(next) {
    if (!sameRate(next, rate)) onAnnualGrowthRateChange(next)
  }

  // The pointer picks the year (by x) and the nearest line (by y)
  function pick(event) {
    const rect = plotRef.current.getBoundingClientRect()
    const share = Math.min(Math.max((event.clientX - rect.left) / rect.width, 0), 1)
    const year = Math.round(share * YEARS)
    const pointerY = ((event.clientY - rect.top) / rect.height) * H
    let nearest = rate
    let distance = Infinity
    for (const lineRate of [...FAN_RATES, rate]) {
      const gap = Math.abs(y(projectPropertyValue(price, lineRate, Math.max(year, 1))) - pointerY)
      if (gap < distance) {
        distance = gap
        nearest = lineRate
      }
    }
    return { year, lineRate: nearest }
  }

  function handlePointerMove(event) {
    const { year, lineRate } = pick(event)
    setFocusYear(year)
    setPreview(lineRate)
    // A finger dragging on the chart chooses as it goes
    if (event.pointerType !== 'mouse' && event.buttons) choose(lineRate)
  }

  function handlePointerDown(event) {
    const { year, lineRate } = pick(event)
    setFocusYear(year)
    choose(lineRate)
  }

  // On the chart: ↑ ↓ move between the lines, ← → between the years
  function handleChartKeyDown(event) {
    if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
      const up = event.key === 'ArrowUp'
      const next = up
        ? FAN_RATES.find(lineRate => lineRate > rate + 1e-9)
        : [...FAN_RATES].reverse().find(lineRate => lineRate < rate - 1e-9)
      if (next != null) choose(next)
    } else if (event.key === 'ArrowRight') {
      setFocusYear(year => Math.min(YEARS, year + 1))
    } else if (event.key === 'ArrowLeft') {
      setFocusYear(year => Math.max(0, year - 1))
    } else {
      return
    }
    event.preventDefault()
  }

  function stepBy(direction) {
    setDraft(null)
    choose(stepRate(rate, direction))
  }

  // The mouse wheel over the rate box changes the rate, like a form number
  // field (React's wheel handler cannot stop the page from scrolling)
  useEffect(() => {
    const box = rateBoxRef.current
    if (!box) return undefined
    const handleWheel = event => {
      event.preventDefault()
      setDraft(null)
      const next = stepRate(rate, event.deltaY < 0 ? 1 : -1)
      if (!sameRate(next, rate)) onAnnualGrowthRateChange(next)
    }
    box.addEventListener('wheel', handleWheel, { passive: false })
    return () => box.removeEventListener('wheel', handleWheel)
  }, [rate, onAnnualGrowthRateChange])

  function handleRateChange(event) {
    const text = event.target.value
    setDraft(text)
    const typed = parseRate(text)
    if (typed !== null && typed >= RATE_MIN && typed <= RATE_MAX) choose(typed)
  }

  // Leaving the field: out of range becomes the nearest limit, anything else goes back
  function handleRateBlur() {
    if (draft !== null) {
      const typed = parseRate(draft)
      if (typed !== null) choose(clampRate(typed))
    }
    setDraft(null)
  }

  function handleRateKeyDown(event) {
    if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
      event.preventDefault()
      stepBy(event.key === 'ArrowUp' ? 1 : -1)
    } else if (event.key === 'Enter') {
      event.currentTarget.blur()
    }
  }

  const shown = preview ?? rate
  const isPreview = preview !== null && !sameRate(preview, rate)
  const shownValue = projectPropertyValue(price, shown, focusYear)
  const dotLeft = (x(focusYear) / W) * 100
  const dotTop = (y(shownValue) / H) * 100
  const tipSide = focusYear <= 2 ? ' is-start' : focusYear >= YEARS - 2 ? ' is-end' : ''

  const selectedValue = projectPropertyValue(price, rate, focusYear)
  const change = selectedValue - price
  const changePercent = price > 0 ? (change / price) * 100 : 0
  // The profit after holding the property until the year in focus, at the chosen rate
  const projected = metrics ? calculateProjectedInvestment(metrics, rate, focusYear) : null

  return (
    <section className="analysis-card analysis-growth-card">
      <div className="analysis-card-heading analysis-growth-heading">
        <div>
          <div className="analysis-growth-title">
            <h2>תחזית שווי הנכס</h2>
            <HelpTooltip
              label="איך קוראים את הגרף"
              boxClassName="analysis-metric-tooltip-box analysis-metric-tooltip-box--growth"
            >
              <strong className="analysis-metric-tooltip-title">איך קוראים את הגרף?</strong>
              <ul className="analysis-growth-help">
                <li><b>כל קו הוא תרחיש:</b> כמה יהיה שווה הנכס אם ערכו ישתנה באותו אחוז בכל שנה.</li>
                <li>
                  <b>הקו האפור הישר</b> הוא {percent(0)}: הנכס שומר על המחיר של היום.
                  מעליו עליית ערך עד {percent(FAN_MAX)}, ומתחתיו ירידת ערך עד {percent(FAN_MIN)}.
                  אחוז מחוץ לקווים (עד {percent(RATE_MIN)} או עד {percent(RATE_MAX)}) מצויר בקו מקווקו.
                </li>
                <li><b>הציר האופקי:</b> שנים מהיום. <b>הציר האנכי:</b> שווי הנכס בשקלים.</li>
                <li>
                  <b>הקו המודגש</b> הוא התרחיש שבחרתם. רחפו על קו כדי לראות את השווי שלו בכל שנה,
                  ולחצו כדי לבחור אותו. אפשר גם לשנות את האחוז בתיבה &quot;האחוז שנבחר&quot;, בחיצים או בגלגלת.
                </li>
                <li>האחוז שבוחרים כאן משמש גם בחישוב <b>הרווח לאחר החזקה</b>, בבדיקת התרחיש וב־PDF.</li>
              </ul>
            </HelpTooltip>
          </div>
          <p>
            כל קו הוא תרחיש אחר לשינוי בערך הנכס, מ־{percent(FAN_MIN)} עד {percent(FAN_MAX)} בשנה
          </p>
        </div>
      </div>

      <div
        className="analysis-growth-chart"
        tabIndex={0}
        role="group"
        aria-label="מניפת תרחישים לשווי הנכס. חיצים למעלה ולמטה מחליפים אחוז, ימינה ושמאלה מחליפים שנה"
        onKeyDown={handleChartKeyDown}
      >
        <div className={`analysis-growth-plot${preview !== null ? ' is-hovering' : ''}`} ref={plotRef}>
          <svg
            viewBox={`0 0 ${W} ${H}`}
            preserveAspectRatio="none"
            aria-hidden="true"
            onPointerMove={handlePointerMove}
            onPointerDown={handlePointerDown}
            onPointerLeave={() => setPreview(null)}
          >
            {valueTicks(price, domain).slice(1).map(value => (
              <line key={value} className="analysis-growth-gridline" x1="0" x2={W} y1={y(value)} y2={y(value)} />
            ))}
            <line className="analysis-growth-axis" x1="0" x2={W} y1={H} y2={H} />
            <line className="analysis-growth-axis" x1={W} x2={W} y1="0" y2={H} />
            <line className="analysis-growth-guide" x1={x(focusYear)} x2={x(focusYear)} y1="0" y2={H} />
            {FAN_RATES.filter(lineRate => !sameRate(lineRate, rate)).map(lineRate => (
              <path
                key={lineRate}
                d={path(lineRate)}
                className={`${lineRate === 0 ? 'analysis-growth-zero' : 'analysis-growth-fan'}${
                  preview !== null && sameRate(lineRate, preview) ? ' is-preview' : ''}`}
                stroke={lineRate === 0 ? undefined : lineColor(lineRate)}
              />
            ))}
            <path
              d={path(rate)}
              className={`analysis-growth-selected${isOutsideFan(rate) ? ' is-outside' : ''}`}
            />
          </svg>

          <div className="analysis-growth-y-ticks" aria-hidden="true">
            {valueTicks(price, domain).map(value => (
              <span
                key={value}
                className={value === price ? 'is-today' : undefined}
                style={{ top: `${(y(value) / H) * 100}%` }}
              >
                {shortValue(value)}
              </span>
            ))}
          </div>
          <div className="analysis-growth-x-ticks" aria-hidden="true">
            {YEAR_TICKS.map(year => (
              <span key={year} style={{ left: `${(year / YEARS) * 100}%` }}>{yearLabel(year)}</span>
            ))}
          </div>
          <span
            className="analysis-growth-zero-label"
            style={{ top: `${(y(price) / H) * 100}%` }}
            aria-hidden="true"
          >
            {percent(0)} · בלי שינוי
          </span>

          <span
            className={`analysis-growth-dot${isPreview ? ' is-preview' : ''}`}
            style={{ left: `${dotLeft}%`, top: `${dotTop}%` }}
            aria-hidden="true"
          />
          <div
            className={`analysis-growth-tip${tipSide}`}
            style={{ left: `${dotLeft}%`, top: `${dotTop}%` }}
            aria-hidden="true"
          >
            <small>
              {focusYear === 0 ? 'היום' : `בעוד ${focusYear} שנים`} · <em>{percent(shown)} בשנה</em>
            </small>
            <strong className="financial-number">{formatCurrency(shownValue)}</strong>
            {isPreview && <span>לחצו כדי לבחור את התרחיש</span>}
          </div>
        </div>
      </div>

      <div className="analysis-growth-summary">
        <div>
          <span>{focusYear === 0 ? 'שווי היום' : `שווי בעוד ${focusYear} שנים`}</span>
          <strong className="financial-number">{formatCurrency(selectedValue)}</strong>
        </div>
        <div>
          <span className="analysis-growth-summary-label">
            {change < 0 ? 'ירידת ערך מצטברת' : 'עליית ערך מצטברת'}
            <HelpTooltip label="מה זו עליית ערך מצטברת" boxClassName="analysis-metric-tooltip-box">
              <p className="analysis-metric-tooltip-desc">
                בכמה ישתנה שווי הנכס מהמחיר של היום ועד השנה שנבחרה בגרף, לפי האחוז השנתי
                שבחרתם. זה רק השינוי במחיר הנכס, בלי משכנתה, שכירות או הוצאות.
              </p>
            </HelpTooltip>
          </span>
          <strong className="financial-number" dir="ltr">
            {change >= 0 ? '+' : ''}{formatCurrency(change)} ({changePercent.toFixed(0)}%)
          </strong>
        </div>
        {projected && (
          <div className="analysis-growth-profit">
            <span className="analysis-growth-summary-label">
              רווח לאחר החזקה בנכס
              <HelpTooltip
                label="איך מחושב הרווח לאחר החזקה בנכס"
                boxClassName="analysis-metric-tooltip-box analysis-metric-tooltip-box--profit"
              >
                <strong className="analysis-metric-tooltip-title">
                  חישוב הרווח לאחר ההחזקה
                </strong>
                <p className="analysis-metric-tooltip-desc">
                  החישוב כולל עליית ערך שנתית של {percent(rate)}, תזרים שכירות לאחר הוצאות
                  והחזרים, ובניכוי יתרת המשכנתה בסוף התקופה. אותה שנה כמו השווי ועליית הערך.
                  השכירות וההוצאות נחשבות קבועות לאורך התקופה.
                </p>
                <div className="analysis-metric-tooltip-rows">
                  <div>
                    <span>שווי הנכס הצפוי</span>
                    <strong className={amountClass(projected.projectedPropertyValue)}>
                      {formatCurrency(projected.projectedPropertyValue)}
                    </strong>
                  </div>
                  <div>
                    <span>{projected.propertyValueChange >= 0 ? 'עליית ערך הנכס' : 'ירידת ערך הנכס'}</span>
                    <strong className={amountClass(projected.propertyValueChange)}>
                      {formatCurrency(projected.propertyValueChange)}
                    </strong>
                  </div>
                  <div>
                    <span>{projected.cumulativeCashFlow >= 0 ? 'רווח מתזרים השכירות' : 'הפסד מתזרים השכירות'}</span>
                    <strong className={amountClass(projected.cumulativeCashFlow)}>
                      {formatCurrency(projected.cumulativeCashFlow)}
                    </strong>
                  </div>
                  <div>
                    <span>יתרת המשכנתה בסוף התקופה</span>
                    <strong className={amountClass(projected.remainingMortgageBalance)}>
                      {formatCurrency(projected.remainingMortgageBalance)}
                    </strong>
                  </div>
                  <div>
                    <span>הון עצמי שהושקע</span>
                    <strong className={amountClass(projected.equity)}>
                      {formatCurrency(projected.equity)}
                    </strong>
                  </div>
                </div>
              </HelpTooltip>
            </span>
            <strong
              className={`financial-number${projected.netProfit < 0 ? ' is-negative' : ''}`}
              dir="ltr"
            >
              {formatCurrency(projected.netProfit)}
            </strong>
          </div>
        )}
        <div className="analysis-growth-rate-box" ref={rateBoxRef}>
          <label htmlFor="analysis-growth-rate">האחוז שנבחר</label>
          <div className="analysis-growth-rate-field">
            <input
              id="analysis-growth-rate"
              className="financial-number"
              type="text"
              inputMode="decimal"
              autoComplete="off"
              role="spinbutton"
              aria-valuemin={RATE_MIN}
              aria-valuemax={RATE_MAX}
              aria-valuenow={rate}
              value={draft ?? String(rate)}
              onChange={handleRateChange}
              onBlur={handleRateBlur}
              onFocus={event => event.target.select()}
              onKeyDown={handleRateKeyDown}
            />
            <b className="financial-number">%</b>
            <span className="analysis-growth-rate-spin">
              <button type="button" tabIndex={-1} aria-label="העלאת האחוז" onClick={() => stepBy(1)}>
                <ChevronUp size={13} aria-hidden="true" />
              </button>
              <button type="button" tabIndex={-1} aria-label="הורדת האחוז" onClick={() => stepBy(-1)}>
                <ChevronDown size={13} aria-hidden="true" />
              </button>
            </span>
          </div>
        </div>
      </div>

      <p className="analysis-help">
        התחזית אינה כוללת מסים, עלויות רכישה או תנודות בשוק, ואינה הבטחת תשואה.
      </p>
    </section>
  )
}
