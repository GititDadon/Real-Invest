import { useState } from 'react'
import { ArrowLeft, X } from 'lucide-react'
import {
  calculateInvestment,
  calculateInvestmentScore,
} from '../../utils/investmentCalculations'
import money from '../../utils/formatCurrency'

const fields = [
  ['purchasePrice', 'מחיר רכישה (₪)', 1],
  ['equity', 'הון עצמי לעסקה (₪)', 0],
  ['monthlyRent', 'שכירות חודשית (₪)', 0],
  ['monthlyExpenses', 'הוצאות בחודש (₪)', 0],
  ['interestRate', 'ריבית שנתית (%)', 0, 100],
  ['mortgageYears', 'תקופה בשנים', 1, 50],
]

export default function DealPreview({
  initial,
  scenario,
  title,
  onClose,
  onKeep,
}) {
  const [inputs, setInputs] = useState(initial)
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
        <h2>{title}</h2>
        <button onClick={onClose} aria-label="סגירה">
          <X />
        </button>
      </div>
      <p>בדיקה מהירה בתנאי מימון להמחשה. יש לעדכן את ההנחות לפי העסקה.</p>
      <div className="rd-fields">
        {fields.map(([key, label, min, max]) => (
          <label key={key}>
            {label}
            <input
              type="number"
              min={min}
              max={max}
              step={key === 'mortgageYears' ? 1 : 'any'}
              value={inputs[key]}
              onChange={(e) => setInputs({ ...inputs, [key]: e.target.value })}
            />
          </label>
        ))}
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
        ) : (
          'יש למלא את כל הנתונים ולוודא שההון העצמי לעסקה אינו עולה על המחיר.'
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
      </div>
    </section>
  )
}
