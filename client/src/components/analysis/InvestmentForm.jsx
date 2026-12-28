import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import MortgageCalculator from './MortgageCalculator'
import { ExpensesHint, RentHint, RentSuggestion } from '../common/RentHint'
import { NoticeLine } from '../common/Notice'

const fields = [
  { key: 'purchasePrice', label: 'מחיר רכישה', min: 1 },
  { key: 'equity', label: 'הון עצמי', min: 0 },
  { key: 'monthlyRent', label: 'שכירות חודשית', min: 0 },
  { key: 'monthlyExpenses', label: 'הוצאות חודשיות', min: 0 },
]

export default function InvestmentForm({
  values,
  onChange,
  interestRate,
  mortgageYears,
  rent,
  equityLocked = false,
  // A save line to show under the field or slider that changed, by its key
  saveMessage = {},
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
        <div>
          <h2>נתוני העסקה</h2>
          <p>
            אפשר לערוך את נתוני העסקה כאן, מלבד ההון העצמי שמתעדכן בפרופיל. הניתוח נשמר
            אוטומטית וכל שינוי נשמר לבד, ואפשר לצפות בו ב<Link to="/saved">היסטוריית ניתוחים</Link>.
          </p>
        </div>
      </div>
      <div className="analysis-fields">
        {fields.map(({ key, label, min }) => {
          const error = fieldErrors[key] || (
            key === 'purchasePrice' && !purchasePriceValid
              ? 'מחיר רכישה חייב להיות גדול מ־0.'
              : ''
          )
          const allowsZero = key === 'monthlyRent' || key === 'monthlyExpenses'

          return (
          <div className="analysis-field" key={key}>
            {key === 'monthlyRent' && rent ? (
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
            ) : key === 'monthlyExpenses' ? (
              <div className="rent-label">
                <label className="analysis-field-label" htmlFor={`analysis-${key}`}>
                  {label}
                </label>
                <ExpensesHint amount={values.monthlyExpenses} showDefault />
              </div>
            ) : (
              <label className="analysis-field-label" htmlFor={`analysis-${key}`}>
                {label}
              </label>
            )}
            <input
              id={`analysis-${key}`}
              className={`analysis-input${equityLocked && key === 'equity' ? ' is-readonly' : ''}${error ? ' is-invalid' : ''}`}
              type="text"
              inputMode="decimal"
              value={values[key]}
              readOnly={equityLocked && key === 'equity'}
              aria-readonly={equityLocked && key === 'equity'}
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? `analysis-${key}-error` : undefined}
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
                      'השדה לא יכול להיות ריק, ולכן הערך הקודם נשמר.',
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
                      ? 'מחיר רכישה חייב להיות גדול מ־0.'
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
            {/* A field error has the place of the save line */}
            {error ? (
              <NoticeLine tone="error" id={`analysis-${key}-error`} role="alert">
                {error}
              </NoticeLine>
            ) : saveMessage[key]}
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
          onChange={onChange}
          saveMessage={saveMessage}
          embedded
        />
      )}
    </section>
  )
}