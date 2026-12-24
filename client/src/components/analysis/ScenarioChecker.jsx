import { useState } from 'react'
import { ArrowLeft, SlidersHorizontal } from 'lucide-react'
import {
  applyDepreciation,
  calculateInvestment,
  calculateInvestmentScore,
} from '../../utils/investmentCalculations'
import formatCurrency from '../../utils/formatCurrency'
import { InvestmentScoreCard } from './InvestmentScore'

export default function ScenarioChecker({ inputs, disabled, annualGrowthRate }) {
  const [isOpen, setIsOpen] = useState(false)
  const [showScenarioScore, setShowScenarioScore] = useState(false)
  const [rateChange, setRateChange] = useState(0)
  const [additionalEquity, setAdditionalEquity] = useState(0)
  const [vacantMonths, setVacantMonths] = useState(0)
  const [depreciationPercent, setDepreciationPercent] = useState(0)

  const baseline = calculateInvestment(inputs)
  const remainingEquityCapacity = Math.max(
    0,
    Number(inputs.purchasePrice) - Number(inputs.equity)
  )
  const additionalEquityMax = Math.min(500000, remainingEquityCapacity)
  const cappedAdditionalEquity = Math.min(additionalEquity, additionalEquityMax)
  const scenarioInterestRate = Math.max(
    0,
    Number(inputs.interestRate) + rateChange
  )
  const scenario = applyDepreciation(
    calculateInvestment({
      ...inputs,
      interestRate: scenarioInterestRate,
      equity: Number(inputs.equity) + cappedAdditionalEquity,
      monthlyRent: (Number(inputs.monthlyRent) * (12 - vacantMonths)) / 12,
    }),
    depreciationPercent
  )
  const cashFlowDifference = scenario.monthlyCashFlow - baseline.monthlyCashFlow

  return (
    <section className="analysis-card analysis-scenario">
      <div className="analysis-scenario-heading">
        <div className="analysis-card-heading">
          <span className="analysis-card-icon" aria-hidden="true">
            <SlidersHorizontal size={21} />
          </span>
          <div>
            <h2>בדיקת תרחיש</h2>
            <p>בדקו את השפעת הריבית, ההון העצמי ותקופות ללא שוכר על העסקה</p>
          </div>
        </div>
        <button
          className="analysis-scenario-toggle"
          type="button"
          aria-expanded={isOpen}
          onClick={() => setIsOpen(open => !open)}
        >
          {isOpen ? 'סגירת התרחיש' : 'הוספת תרחיש'}
        </button>
      </div>

      {isOpen && (
        <div className="analysis-scenario-content">
          <div className="analysis-scenario-controls">
            <label className="analysis-range-field">
              <span className="analysis-scenario-label">
                <span>
                  שינוי בריבית שנתית
                  <strong>{rateChange > 0 ? '+' : ''}{rateChange}%</strong>
                </span>
                <small>ריבית סופית: {scenarioInterestRate}%</small>
              </span>
              <input
                type="range"
                min="-5"
                max="5"
                step="0.25"
                value={rateChange}
                disabled={disabled}
                onChange={event => setRateChange(Number(event.target.value))}
              />
              <span className="analysis-range-limits" aria-hidden="true">
                <span>-5%</span><span>+5%</span>
              </span>
            </label>
            <label className="analysis-range-field">
              <span className="analysis-scenario-label">
                <span>
                  סכום נוסף כהון עצמי
                  <strong>{formatCurrency(cappedAdditionalEquity)}</strong>
                </span>
                <small>הון עצמי סופי: {formatCurrency(Number(inputs.equity) + cappedAdditionalEquity)}</small>
              </span>
              <input
                type="range"
                min="0"
                max={additionalEquityMax}
                step={additionalEquityMax >= 10000 ? 10000 : 1000}
                value={cappedAdditionalEquity}
                disabled={disabled || additionalEquityMax === 0}
                onChange={event => setAdditionalEquity(Number(event.target.value))}
              />
              <span className="analysis-range-limits" aria-hidden="true">
                <span>0 ₪</span><span>{formatCurrency(additionalEquityMax)}</span>
              </span>
            </label>
            <label className="analysis-range-field">
              <span className="analysis-scenario-label">
                חודשים ללא שוכר בשנה <strong>{vacantMonths}</strong>
              </span>
              <input
                type="range"
                min="0"
                max="12"
                step="1"
                value={vacantMonths}
                disabled={disabled}
                onChange={event => setVacantMonths(Number(event.target.value))}
              />
              <span className="analysis-range-limits" aria-hidden="true">
                <span>0</span><span>12</span>
              </span>
            </label>
            <label className="analysis-range-field">
              <span className="analysis-scenario-label">
                ירידת ערך הנכס
                <strong>{depreciationPercent}%</strong>
              </span>
              <input
              type="range"
              min="0"
              max="30"
              step="1"
              value={depreciationPercent}
              disabled={disabled}
              onChange={event => setDepreciationPercent(Number(event.target.value))}
              />
              <span className="analysis-range-limits" aria-hidden="true">
              <span>0%</span><span>30%</span>
              </span>
            </label>
          </div>

          {disabled ? (
            <p className="analysis-scenario-empty">
              השלימו נתוני עסקה תקינים כדי לחשב את התרחיש.
            </p>
          ) : (
            <div className="analysis-scenario-results" role="status" aria-live="polite">
              <div>
                <span>תזרים חודשי · בסיס</span>
                <strong className={`financial-number ${baseline.monthlyCashFlow < 0 ? 'is-negative' : 'is-positive'}`}>
                  {formatCurrency(baseline.monthlyCashFlow)}
                </strong>
              </div>
              <div className="analysis-scenario-change" aria-label="השינוי בתזרים החודשי">
                <span>
                  <ArrowLeft size={18} aria-hidden="true" />
                  שינוי
                </span>
                <strong className={cashFlowDifference < 0 ? 'is-negative' : 'is-positive'}>
                  {cashFlowDifference > 0 ? '+' : ''}{formatCurrency(cashFlowDifference)}
                </strong>
              </div>
              <div>
                <span>תזרים חודשי · תרחיש</span>
                <strong className={`financial-number ${scenario.monthlyCashFlow < 0 ? 'is-negative' : 'is-positive'}`}>
                  {formatCurrency(scenario.monthlyCashFlow)}
                </strong>
              </div>
              <div
                className="analysis-scenario-score-wrap"
                onMouseEnter={() => setShowScenarioScore(true)}
                onMouseLeave={() => setShowScenarioScore(false)}
              >
                <button
                  className="analysis-scenario-score"
                  type="button"
                  aria-expanded={showScenarioScore}
                  onClick={() => setShowScenarioScore(open => !open)}
                >
                  ציון בתרחיש · {calculateInvestmentScore(scenario)}/100
                </button>
                {showScenarioScore && (
                  <div
                    className="analysis-scenario-score-popover"
                    role="dialog"
                    aria-label="פרטי ציון כדאיות בתרחיש"
                  >
                    <InvestmentScoreCard
                      metrics={scenario}
                      annualGrowthRate={annualGrowthRate}
                      title="ציון כדאיות בתרחיש"
                      subtitle="חישוב מעודכן לפי הפרמטרים שבחרתם"
                    />
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  )
}
