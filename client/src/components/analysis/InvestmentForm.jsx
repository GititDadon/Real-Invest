import { useEffect, useRef, useState } from 'react'
import { Calculator, LockKeyhole } from 'lucide-react'
import { Link } from 'react-router-dom'
import MortgageCalculator from './MortgageCalculator'
import { RentHint, RentSuggestion } from '../common/RentHint'

const fields = [
  { key: 'purchasePrice', label: 'מחיר רכישה', min: 1 },
  { key: 'equity', label: 'הון עצמי', min: 0 },
  { key: 'monthlyRent', label: 'שכירות חודשית צפויה', min: 0 },
  { key: 'monthlyExpenses', label: 'הוצאות חודשיות', min: 0 },
]

export default function InvestmentForm({
  values,
  onChange,
  interestRate,
  mortgageYears,
  loanAmount,
  rent,
  equityLocked = false,
}) {
  const [fieldErrors, setFieldErrors] = useState({})
  const fieldErrorTimers = useRef(new Map())

  function clearFieldErrorTimer(key) {
    const timer = fieldErrorTimers.current.get(key)
    if (timer) {
      clearTimeout(timer)
      fieldErrorTimers.current.delete(key)
    }
  }

  function setFieldError(key, message, clearAfterMs) {
    clearFieldErrorTimer(key)
    setFieldErrors(current => ({ ...current, [key]: message }))
    if (clearAfterMs) {
      const timer = setTimeout(() => {
        fieldErrorTimers.current.delete(key)
        clearFieldError(key)
      }, clearAfterMs)
      fieldErrorTimers.current.set(key, timer)
    }
  }

  function clearFieldError(key) {
    clearFieldErrorTimer(key)
    setFieldErrors(current => {
      if (!current[key]) return current
      const next = { ...current }
      delete next[key]
      return next
    })
  }

  useEffect(() => () => {
    fieldErrorTimers.current.forEach(clearTimeout)
    fieldErrorTimers.current.clear()
  }, [])

  const purchasePriceValid =
    Number.isFinite(Number(values.purchasePrice)) && Number(values.purchasePrice) > 0

  return (
    <section className="analysis-card analysis-deal-card">
      <div className="analysis-card-heading">
        <span className="analysis-card-icon" aria-hidden="true">
          <Calculator size={20} />
        </span>
        <div>
          <h2>נתוני העסקה</h2>
          <p>אפשר לערוך את נתוני העסקה כאן, מלבד ההון העצמי שמתעדכן בפרופיל</p>
        </div>
      </div>
      <div className="analysis-fields">
        {fields.map(({ key, label, min }) => {
          const error = fieldErrors[key] || (
            key === 'purchasePrice' && !purchasePriceValid
              ? 'מחיר הנכס חייב להיות גדול מ-0.'
              : ''
          )
          const allowsZero = key === 'monthlyRent' || key === 'monthlyExpenses'

          return (
          <div className="analysis-field" key={key}>
            {key === 'equity' && equityLocked ? (
              <div className="analysis-readonly-label">
                <label className="analysis-field-label" htmlFor={`analysis-${key}`}>
                  {label}
                </label>
                <span className="analysis-readonly-badge">
                  <LockKeyhole size={14} aria-hidden="true" />
                  לקריאה בלבד
                </span>
              </div>
            ) : key === 'monthlyRent' && rent ? (
              <div className="rent-label">
                <label className="analysis-field-label" htmlFor={`analysis-${key}`}>
                  {label}
                </label>
                <RentHint
                  source={rent.source}
                  amount={values.monthlyRent}
                  estimate={rent.estimate}
                  searching={rent.searching}
                  land={rent.land}
                />
              </div>
            ) : (
              <label className="analysis-field-label" htmlFor={`analysis-${key}`}>
                {label}
              </label>
            )}
            <input
              id={`analysis-${key}`}
              className={`analysis-input${equityLocked && key === 'equity' ? ' is-readonly' : ''}`}
              type="text"
              inputMode="decimal"
              value={values[key]}
              readOnly={equityLocked && key === 'equity'}
              aria-readonly={equityLocked && key === 'equity'}
              aria-invalid={error ? true : undefined}
              aria-describedby={[
                equityLocked && key === 'equity' ? 'analysis-equity-help' : null,
                error ? `analysis-${key}-error` : null,
              ].filter(Boolean).join(' ') || undefined}
              onKeyDown={event => {
                if (['-', '+', 'e', 'E'].includes(event.key)) {
                  event.preventDefault()
                  setFieldError(key, 'יש להזין מספר בלבד, ללא סימני + או -.')
                }
              }}
              onPaste={event => {
                if (!/^\d*\.?\d*$/.test(event.clipboardData.getData('text'))) {
                  event.preventDefault()
                  setFieldError(key, 'יש להזין מספר בלבד, ללא סימני + או -.')
                }
              }}
              onChange={event => {
                const value = event.target.value
                if (value === '') {
                  if (allowsZero) {
                    clearFieldError(key)
                    onChange(key, 0)
                  } else {
                    setFieldError(
                      key,
                      'השדה לא יכול להיות ריק; הערך הקודם נשמר.',
                      key === 'purchasePrice' ? 1500 : undefined,
                    )
                  }
                  return
                }
                const normalizedValue = allowsZero && /^\d+$/.test(value)
                  ? value.replace(/^0+(?=\d)/, '')
                  : value
                if (!/^\d*\.?\d*$/.test(normalizedValue) || !Number.isFinite(Number(normalizedValue))) {
                  setFieldError(key, 'יש להזין מספר בלבד.')
                  return
                }
                if (Number(normalizedValue) === 0 && !(normalizedValue === '0' && allowsZero)) {
                  setFieldError(
                    key,
                    key === 'purchasePrice'
                      ? 'מחיר הנכס חייב להיות גדול מ-0.'
                      : 'הערך חייב להיות גדול מ-0.',
                  )
                  return
                }
                if (normalizedValue.startsWith('0') && !(normalizedValue === '0' && allowsZero)) {
                  setFieldError(key, 'אין להתחיל מספר באפס. 0 מותר רק בשכירות ובהוצאות.')
                  return
                }
                if (Number(normalizedValue) < min) {
                  setFieldError(
                    key,
                    min > 0 ? `${label} חייב להיות גדול מ-0.` : 'הערך לא יכול להיות שלילי.',
                  )
                  return
                }
                clearFieldError(key)
                onChange(key, Number(normalizedValue))
              }}
            />
            {error && (
              <p
                id={`analysis-${key}-error`}
                className="analysis-field-error"
                role="alert"
              >
                {error}
              </p>
            )}
            {equityLocked && key === 'equity' && (
              <p className="analysis-readonly-help" id="analysis-equity-help">
                הנתון נלקח מפרופיל המשקיע.{' '}
                <Link to="/profile">לעדכון ההון העצמי, עברו לפרופיל</Link>
              </p>
            )}
            {key === 'monthlyRent' && rent && (
              <RentSuggestion
                source={rent.source}
                amount={values.monthlyRent}
                estimate={rent.estimate}
                searching={rent.searching}
                showSearching
                showEstimate={false}
              />
            )}
          </div>
          )
        })}
      </div>
      {purchasePriceValid && (
        <MortgageCalculator
          interestRate={interestRate}
          mortgageYears={mortgageYears}
          loanAmount={loanAmount}
          onChange={onChange}
          embedded
        />
      )}
    </section>
  )
}