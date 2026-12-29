import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import MortgageCalculator from './MortgageCalculator'
import { ExpensesHint, RentHint, RentSuggestion } from '../common/RentHint'
import { NoticeLine } from '../common/Notice'
import AmountInput from '../common/AmountInput'
import LockedEquityInput from '../common/LockedEquityInput'
import { amountValue } from '../common/amountText'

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
          <h2>נתוני ההשקעה</h2>
          <p>
            אפשר לערוך את נתוני ההשקעה כאן, מלבד ההון העצמי שמתעדכן בפרופיל. הניתוח נשמר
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
            {/* The equity comes from the profile: locked, with a line that
                it changes there only */}
            {equityLocked && key === 'equity' ? (
              <LockedEquityInput
                id={`analysis-${key}`}
                value={values[key]}
                className="analysis-input"
                frameClassName="analysis-amount-field"
              >
                <span className="analysis-currency" aria-hidden="true">₪</span>
              </LockedEquityInput>
            ) : (
            /* Thousands separators while typing, ₪ at the side (as in the profile) */
            <div className="analysis-amount-field">
              <AmountInput
                id={`analysis-${key}`}
                className={`analysis-input${error ? ' is-invalid' : ''}`}
                dir="ltr"
                value={amountValue(values[key])}
                aria-invalid={error ? true : undefined}
                aria-describedby={error ? `analysis-${key}-error` : undefined}
                onReject={() => setFieldError(key, 'יש להזין מספר בלבד, ללא סימני + או -.')}
                onChange={value => {
                  if (value === null) {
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
                  if (value === 0 && !allowsZero) {
                    setFieldError(
                      key,
                      key === 'purchasePrice'
                        ? 'מחיר רכישה חייב להיות גדול מ־0.'
                        : 'הערך חייב להיות גדול מ-0.',
                    )
                    return
                  }
                  if (value < min) {
                    setFieldError(
                      key,
                      min > 0 ? `${label} חייב להיות גדול מ-0.` : 'הערך לא יכול להיות שלילי.',
                    )
                    return
                  }
                  clearFieldError(key)
                  onChange(key, value)
                }}
              />
              <span className="analysis-currency" aria-hidden="true">₪</span>
            </div>
            )}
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