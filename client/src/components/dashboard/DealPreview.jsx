import { useState } from 'react'
import { ArrowLeft, X } from 'lucide-react'
import {
  calculateInvestment,
  calculateInvestmentScore,
} from '../../utils/investmentCalculations'
import money from '../../utils/formatCurrency'
import { RentHint, RentSuggestion } from '../common/RentHint'

const fields = [
  ['purchasePrice', 'מחיר רכישה (₪)', 1],
  ['equity', 'הון עצמי לעסקה (₪)', 0],
  ['monthlyRent', 'שכירות חודשית (₪)', 0],
  ['monthlyExpenses', 'הוצאות בחודש (₪)', 0],
  ['interestRate', 'ריבית שנתית (%)', 0, 100],
  ['mortgageYears', 'תקופה בשנים', 1, 50],
]

export default function DealPreview({
  inputs,
  setInputs,
  item,
  scenario,
  title,
  onClose,
  onKeep,
  onAnalyze,
}) {
  const [focused, setFocused] = useState(null)

  const [increase, setRise] = useState(1)
  const rise = scenario ? increase : 0
  const [vacancy, setMonths] = useState(0)
  const months = scenario ? vacancy : 0
  const valid =
    fields.every(
      ([key, , min, max]) =>
        inputs[key] !== '' &&
        Number.isFinite(+inputs[key]) &&
        +inputs[key] >= min &&
        +inputs[key] <= (max ?? Infinity),
    ) &&
    +inputs.equity <= +inputs.purchasePrice &&
    Number.isInteger(+inputs.mortgageYears)
  const base = calculateInvestment(inputs)
  const result = calculateInvestment({
    ...inputs,
    interestRate: +inputs.interestRate + rise,
    monthlyRent: (inputs.monthlyRent * (12 - months)) / 12,
  })
  return (
    <section className="rd-panel">
      <div className="rd-row">
        <div className="rd-deal-title">
          {item?.image && (
            <img
              src={item.image}
              alt=""
              onError={(event) => (event.target.style.display = 'none')}
            />
          )}
          <div>
            <h2>
              {item?.rooms && item.city
                ? item.rooms + ' חדרים ב' + item.city
                : title}
            </h2>
            {item?.area && (
              <small>
                {[item.area, item.address].filter(Boolean).join(' · ')}
              </small>
            )}
          </div>
        </div>
        <button onClick={onClose} aria-label="סגירה">
          <X />
        </button>
      </div>
      <p>
        {inputs.monthlyRent === ''
          ? 'מה שכר הדירה הצפוי? הסכום דרוש לחישוב התזרים והתשואה.'
          : 'ניתן לעדכן את הנחות המימון לפי העסקה.'}
      </p>
      <div className="rd-fields">
        {fields.map(([key, label]) => {
          const raw = inputs[key]
          const format = focused !== key && raw !== '' && Number.isFinite(+raw)
          const isRent = key === 'monthlyRent'
          return (
            <label key={key}>
              {isRent ? (
                <span className="rent-label">
                  {label}
                  <RentHint
                    source={inputs.rentSource}
                    amount={inputs.monthlyRent}
                    estimate={inputs.rentEstimate}
                  />
                </span>
              ) : label}
              <input
                aria-label={isRent ? label : undefined}
                dir="ltr"
                type="text"
                inputMode="decimal"
                placeholder={key === 'monthlyRent' ? 'שכירות צפויה' : ''}
                onFocus={() => setFocused(key)}
                onBlur={() => setFocused(null)}
                value={
                  format
                    ? Number(raw).toLocaleString('en-US', {
                        maximumFractionDigits: 6,
                      })
                    : raw
                }
                onChange={(event) => {
                  const value = event.target.value.replaceAll(',', '')
                  if (/^\d*\.?\d*$/.test(value))
                    setInputs({
                      ...inputs,
                      [key]: value,
                      // A typed rent is the user's and is kept
                      ...(isRent && { rentSource: 'user' }),
                    })
                }}
              />
              {isRent && (
                <RentSuggestion
                  source={inputs.rentSource}
                  amount={inputs.monthlyRent}
                  estimate={inputs.rentEstimate}
                  onUse={() => setInputs({ ...inputs, rentSource: 'estimate' })}
                />
              )}
            </label>
          )
        })}
      </div>
      {scenario && (
        <div className="rd-fields rd-sliders">
          <label>
            עליית ריבית בנקודות אחוז · {rise}
            <input
              type="range"
              min="0"
              max="5"
              step="0.25"
              value={rise}
              onChange={(e) => setRise(+e.target.value)}
            />
          </label>
          <label>
            חודשים ללא שוכר בשנה · {months}
            <input
              type="range"
              min="0"
              max="12"
              value={months}
              onChange={(e) => setMonths(+e.target.value)}
            />
          </label>
        </div>
      )}
      <div role="status" className="rd-summary">
        {valid ? (
          <>
            <strong>תזרים חודשי ממוצע</strong>
            <b>{money(base.monthlyCashFlow)}</b>
            {scenario && (
              <>
                <ArrowLeft size={18} />
                <b>{money(result.monthlyCashFlow)}</b>
              </>
            )}
            <span>ציון להמחשה · {calculateInvestmentScore(result)}/100</span>
          </>
        ) : +inputs.equity > +inputs.purchasePrice &&
          +inputs.purchasePrice > 0 ? (
          'ההון העצמי לעסקה גבוה ממחיר הנכס.'
        ) : inputs.monthlyRent === '' && +inputs.purchasePrice > 0 ? (
          'סכום המימון המשוער · ' + money(base.loanAmount)
        ) : (
          'בדקו את נתוני העסקה. נדרש מחיר חיובי ותקופה של שנה עד 50 שנים שלמות.'
        )}
      </div>
      {!scenario && (
        <p>בחרו ״בדיקת תרחיש״ כדי לבדוק שינוי בריבית או חודשים ללא שוכר.</p>
      )}
      <small>
        ללא מסים ועלויות רכישה. השינוי חל על מלוא ההלוואה. שמירת נתוני הבסיס
        בדשבורד תקפה ללשונית הזו בלבד.
      </small>
      <div>
        <button
          className="rd-primary"
          disabled={!valid}
          onClick={() => onKeep(inputs)}
        >
          שמירת נתוני הבסיס בדשבורד
        </button>
        <button onClick={() => onAnalyze(inputs)}>
          לניתוח המלא עם נתוני הבסיס <ArrowLeft size={16} />
        </button>
      </div>
    </section>
  )
}
