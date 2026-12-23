import { Calculator } from 'lucide-react'
import MortgageCalculator from './MortgageCalculator'

const fields = [
  { key: 'purchasePrice', label: 'מחיר רכישה', step: 10000 },
  { key: 'equity', label: 'הון עצמי', step: 10000 },
  { key: 'monthlyRent', label: 'שכירות חודשית צפויה', step: 100 },
  { key: 'monthlyExpenses', label: 'הוצאות חודשיות', step: 100 },
]

export default function InvestmentForm({
  values,
  onChange,
  interestRate,
  mortgageYears,
  loanAmount,
  equityLocked = false,
}) {
  return (
    <section className="analysis-card analysis-deal-card">
      <div className="analysis-card-heading">
        <span className="analysis-card-icon" aria-hidden="true">
          <Calculator size={20} />
        </span>
        <div>
          <h2>נתוני העסקה</h2>
          <p>אפשר לעדכן את ההערכות בכל שלב</p>
        </div>
      </div>
      <div className="analysis-fields">
        {fields.map(({ key, label, step }) => (
          <div className="analysis-field" key={key}>
            <label className="analysis-field-label" htmlFor={`analysis-${key}`}>
              {label}
            </label>
            <input
              id={`analysis-${key}`}
              className="analysis-input"
              type="number"
              min="0"
              step={step}
              inputMode="decimal"
              value={values[key]}
              readOnly={equityLocked && key === 'equity'}
              onChange={event => onChange(key, event.target.value)}
            />
          </div>
        ))}
      </div>
      <p className="analysis-help">
        ההון העצמי נלקח מהפרופיל האישי. שכירות והוצאות הן הערכות הניתנות לעריכה ונשמרות בנתוני הניתוח.
      </p>
      <MortgageCalculator
        interestRate={interestRate}
        mortgageYears={mortgageYears}
        loanAmount={loanAmount}
        onChange={onChange}
        embedded
      />
    </section>
  )
}
