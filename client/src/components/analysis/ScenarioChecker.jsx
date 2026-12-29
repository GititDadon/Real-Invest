import { useEffect, useRef, useState } from 'react'
import {
  applyDepreciation,
  calculateInvestment,
  calculateInvestmentScore,
} from '../../utils/investmentCalculations'
import formatCurrency from '../../utils/formatCurrency'
import { InvestmentScoreCard } from './InvestmentScore'
import ScenarioKnob from './ScenarioKnob'
import { scenarioEquityRange, scenarioEquityValue } from '../../utils/scenarioEquityRange'

const RATE_MAX = 10
const EQUITY_STEP = 10000
const COUNT_MS = 650
const DELTA_VISIBLE_MS = 2800

const reducedMotion = () =>
  typeof window !== 'undefined' &&
  Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)

function paintFlow(element, amount) {
  if (!element) return
  element.textContent = formatCurrency(Math.round(amount))
  element.classList.toggle('is-negative', amount < 0)
  element.classList.toggle('is-positive', amount >= 0)
}

const TRIANGLE_UP = '5,1 9.5,9 0.5,9'
const TRIANGLE_DOWN = '0.5,1 9.5,1 5,9'

// One cash-flow figure: the base until a knob moves, then the scenario.
// The number counts to its new value and a short chip shows how much it moved.
function ScenarioCashFlow({ value, scenarioKey, active }) {
  const boxRef = useRef(null)
  const valueRef = useRef(null)
  const chipRef = useRef(null)
  const tagRef = useRef(null)
  const flow = useRef({
    shown: null,
    key: null,
    settled: null,
    deltaFrom: null,
    visible: false,
    frame: 0,
    timer: 0,
  })

  // The count, the chip and the burst run on the DOM, outside React's renders
  useEffect(() => {
    const state = flow.current
    const calm = reducedMotion()
    const target = Math.round(value)

    if (state.shown === null) {
      state.shown = target
      state.settled = target
      state.key = scenarioKey
      paintFlow(valueRef.current, target)
      return
    }

    const keyChanged = scenarioKey !== state.key
    state.key = scenarioKey

    if (target !== state.shown || state.frame) {
      cancelAnimationFrame(state.frame)
      const from = state.shown
      const start = performance.now()
      const duration = calm ? 0 : COUNT_MS
      state.shown = target
      const step = now => {
        const progress = duration ? Math.min(1, (now - start) / duration) : 1
        const eased = 1 - (1 - progress) ** 3
        paintFlow(valueRef.current, from + (target - from) * eased)
        state.frame = progress < 1 ? requestAnimationFrame(step) : 0
      }
      state.frame = requestAnimationFrame(step)
    }

    if (!keyChanged) {
      if (!state.visible) state.settled = target
      return
    }

    const chip = chipRef.current
    if (!chip) return
    if (!state.visible) state.deltaFrom = state.settled ?? target
    const delta = target - state.deltaFrom
    const kind = delta > 0 ? 'up' : delta < 0 ? 'down' : 'flat'
    chip.className = `analysis-flow-delta is-${kind}`
    if (kind === 'flat') {
      chip.textContent = 'התזרים לא השתנה'
    } else {
      chip.innerHTML = `<svg viewBox="0 0 10 10" aria-hidden="true"><polygon points="${
        delta > 0 ? TRIANGLE_UP : TRIANGLE_DOWN}"/></svg>`
      chip.append(`${delta > 0 ? '+' : ''}${formatCurrency(delta)}`)
    }

    if (!state.visible) {
      state.visible = true
      if (calm) {
        chip.style.opacity = '1'
      } else {
        chip.animate(
          [
            { opacity: 0, transform: 'translateY(10px) scale(.6)' },
            { opacity: 1, transform: 'none' },
          ],
          { duration: 450, easing: 'cubic-bezier(.34,1.56,.64,1)', fill: 'forwards' },
        )
        if (kind !== 'flat') burst(chip, kind)
        boxRef.current?.animate(
          [
            { background: kind === 'down' ? 'rgba(185,64,64,.10)' : 'rgba(8,107,80,.10)' },
            { background: 'rgba(0,0,0,0)' },
          ],
          { duration: 1100, easing: 'ease-out' },
        )
      }
    } else if (!calm) {
      chip.animate([{ transform: 'scale(1.08)' }, { transform: 'none' }], {
        duration: 180,
        easing: 'ease-out',
      })
    }

    clearTimeout(state.timer)
    state.timer = setTimeout(() => {
      state.visible = false
      state.settled = state.shown
      if (calm) {
        chip.style.opacity = '0'
        return
      }
      chip.animate(
        [
          { opacity: 1, transform: 'none' },
          { opacity: 0, transform: 'translateY(-14px) scale(.9)' },
        ],
        { duration: 500, easing: 'ease-in', fill: 'forwards' },
      )
    }, DELTA_VISIBLE_MS)
  }, [value, scenarioKey])

  // The tag rises in when it turns from base to scenario and back
  const firstTag = useRef(true)
  useEffect(() => {
    if (firstTag.current) {
      firstTag.current = false
      return
    }
    if (!reducedMotion()) {
      tagRef.current?.animate(
        [{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }],
        { duration: 260, easing: 'ease-out' },
      )
    }
  }, [active])

  useEffect(() => {
    const state = flow.current
    return () => {
      cancelAnimationFrame(state.frame)
      clearTimeout(state.timer)
    }
  }, [])

  return (
    <div className="analysis-flow" ref={boxRef}>
      <span className="analysis-flow-label">
        תזרים חודשי
        <span ref={tagRef} className={`analysis-flow-tag${active ? ' is-scenario' : ''}`}>
          {active ? 'תרחיש' : 'בסיס'}
        </span>
      </span>
      <div className="analysis-flow-row">
        <strong ref={valueRef} className="financial-number" dir="ltr" />
        <span ref={chipRef} className="analysis-flow-delta" aria-hidden="true" />
      </div>
    </div>
  )
}

// Fine lines that fly out of the chip when it appears
function burst(chip, kind) {
  const row = chip.parentNode
  if (!row) return
  const sparks = document.createElement('span')
  sparks.className = 'analysis-flow-burst'
  sparks.style.left = `${chip.offsetLeft + chip.offsetWidth / 2}px`
  sparks.style.color = kind === 'down' ? 'var(--danger)' : 'var(--primary)'
  for (let index = 0; index < 10; index++) {
    const angle = index * 36 + 18
    const line = document.createElement('i')
    sparks.appendChild(line)
    line.animate(
      [
        { opacity: 1, transform: `rotate(${angle}deg) translateY(-14px) scaleY(.4)` },
        { opacity: 0, transform: `rotate(${angle}deg) translateY(-30px) scaleY(1)` },
      ],
      { duration: 600, easing: 'ease-out', delay: 60 },
    )
  }
  row.appendChild(sparks)
  setTimeout(() => sparks.remove(), 800)
}

export default function ScenarioChecker({
  inputs,
  disabled,
  rateChange,
  onRateChange,
  additionalEquity,
  onAdditionalEquity,
  vacantMonths,
  onVacantMonths,
  depreciationPercent,
  onDepreciationPercent,
}) {
  const [showScenarioScore, setShowScenarioScore] = useState(false)

  const price = Math.max(0, Number(inputs.purchasePrice) || 0)
  const baseRate = Number(inputs.interestRate) || 0
  const baseEquity = Number(inputs.equity) || 0
  const rateMax = Math.max(RATE_MAX, baseRate)
  // The knobs show absolute values: the rate from the deal, the equity from the profile
  const scenarioInterestRate = Math.min(rateMax, Math.max(0, baseRate + rateChange))
  // The profile's equity in the middle of the knob, the same distance down and up
  const equityRange = scenarioEquityRange(baseEquity, price)
  const scenarioEquity = scenarioEquityValue(baseEquity, additionalEquity, price)
  const cappedAdditionalEquity = scenarioEquity - baseEquity

  const baseline = disabled ? null : calculateInvestment(inputs)
  const scenario = disabled ? null : applyDepreciation(
    calculateInvestment({
      ...inputs,
      interestRate: scenarioInterestRate,
      equity: scenarioEquity,
      monthlyRent: (Number(inputs.monthlyRent) * (12 - vacantMonths)) / 12,
    }),
    depreciationPercent
  )
  const active = rateChange !== 0 || cappedAdditionalEquity !== 0 ||
    vacantMonths !== 0 || depreciationPercent !== 0
  const scenarioKey = [rateChange, cappedAdditionalEquity, vacantMonths, depreciationPercent].join('|')
  const scenarioScore = scenario ? calculateInvestmentScore(scenario) : null

  return (
    <section className="analysis-card analysis-scenario">
      <div className="analysis-section-heading">
        <h2>בדיקת תרחיש</h2>
        <p>בדקו את השפעת הריבית, ההון העצמי וחודשים ללא שוכר על ההשקעה</p>
      </div>

      <div className="analysis-knobs">
        <ScenarioKnob
          id="analysis-scenario-rate"
          label="ריבית שנתית"
          value={+scenarioInterestRate.toFixed(2)}
          base={baseRate}
          min={0}
          max={rateMax}
          step={0.1}
          text={`${+scenarioInterestRate.toFixed(2)}%`}
          lowLabel="0%"
          highLabel={`${rateMax}%`}
          disabled={disabled}
          onChange={next => onRateChange(+(next - baseRate).toFixed(2))}
        />
        <ScenarioKnob
          id="analysis-scenario-equity"
          label="הון עצמי"
          value={scenarioEquity}
          base={baseEquity}
          min={equityRange.min}
          max={equityRange.max}
          step={EQUITY_STEP}
          text={formatCurrency(scenarioEquity)}
          lowLabel={formatCurrency(equityRange.min)}
          highLabel={formatCurrency(equityRange.max)}
          disabled={disabled || equityRange.max === equityRange.min}
          onChange={next => onAdditionalEquity(next - baseEquity)}
        />
        <ScenarioKnob
          id="analysis-scenario-vacancy"
          label="חודשים ללא שוכר בשנה"
          value={vacantMonths}
          min={0}
          max={12}
          step={1}
          text={String(vacantMonths)}
          lowLabel="0"
          highLabel="12"
          disabled={disabled}
          onChange={onVacantMonths}
        />
        <ScenarioKnob
          id="analysis-scenario-depreciation"
          label="ירידת ערך הנכס"
          value={depreciationPercent}
          min={0}
          max={30}
          step={1}
          text={`${depreciationPercent}%`}
          lowLabel="0%"
          highLabel="30%"
          disabled={disabled}
          onChange={onDepreciationPercent}
        />
      </div>

      {disabled ? (
        <p className="analysis-scenario-empty">
          השלימו נתוני השקעה תקינים כדי לחשב את התרחיש.
        </p>
      ) : (
        <div className="analysis-scenario-results" role="status" aria-live="polite">
          <ScenarioCashFlow
            value={active ? scenario.monthlyCashFlow : baseline.monthlyCashFlow}
            scenarioKey={scenarioKey}
            active={active}
          />
          <div
            className="analysis-scenario-score-wrap"
            onMouseEnter={() => setShowScenarioScore(true)}
            onMouseLeave={() => setShowScenarioScore(false)}
          >
            <button
              className="btn btn-secondary analysis-scenario-score"
              type="button"
              aria-expanded={showScenarioScore}
              onClick={() => setShowScenarioScore(open => !open)}
            >
              ציון כדאיות בתרחיש · <span className="financial-number">{scenarioScore}/100</span>
            </button>
            {showScenarioScore && (
              <div
                className="analysis-scenario-score-popover"
                role="dialog"
                aria-label="פרטי ציון כדאיות בתרחיש"
              >
                <InvestmentScoreCard
                  metrics={scenario}
                  title="ציון כדאיות בתרחיש"
                  subtitle="חישוב מעודכן לפי הפרמטרים שבחרתם"
                />
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  )
}
