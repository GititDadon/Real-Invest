import { financialSummary } from './profileDraft'
import {
  Wallet,
  Landmark,
  ChartPie,
} from 'lucide-react'

const currencyFormatter = new Intl.NumberFormat('he-IL', {
  style: 'currency',
  currency: 'ILS',
  maximumFractionDigits: 0,
})

const financialFields = [
  {
    name: 'budget',
    label: 'תקציב השקעה',
    placeholder: '1500000',
  },
  {
    name: 'equity',
    label: 'הון עצמי זמין (חובה להשלמה)',
    placeholder: '450000',
  },
  {
    name: 'monthlyIncome',
    label: 'הכנסה חודשית נטו',
    placeholder: '18000',
  },
  {
    name: 'monthlyExpenses',
    label: 'הוצאות חודשיות',
    placeholder: '8500',
  },
]

export default function FinancialDetails({
  profile,
  onChange,
}) {
  const { equity, budget } = profile
  const { funding, equityPercentage, disposableIncome } = financialSummary(profile)

  const chartPercentage = Math.min(
    100,
    Math.max(0, equityPercentage)
  )

  const circumference = 2 * Math.PI * 40

  const offset =
    circumference * (1 - chartPercentage / 100)

  const hasBudget = equityPercentage !== null

  return (
    <article className="profile-card financial-card">

      {/* Card heading */}

      <div className="profile-card-heading">

        <div className="profile-card-icon">
          <Wallet size={22} />
        </div>

        <div>
          <h2>הנתונים הפיננסיים שלי</h2>
          <p>
            הגדירו את מסגרת התקציב ויכולת המימון שלכם
          </p>
        </div>

      </div>

      {/* Financial fields */}

      <div className="financial-fields">

        {financialFields.map(field => (
          <div className="form-group" key={field.name}>

            <label
              className="form-label"
              htmlFor={field.name}
            >
              {field.label}
            </label>

            <div className="currency-field">

              <input
                id={field.name}
                aria-required="true"
                name={field.name}
                className="form-input"
                type="number"
                min="0"
                max="1000000000"
                step="any"
                dir="ltr"
                placeholder={field.placeholder}
                value={Number.isFinite(profile[field.name]) ? profile[field.name] : ''}
                onChange={(event) =>
                  onChange(
                    field.name,
                    event.target.validity.badInput ? NaN : event.target.value === '' ? null : event.target.valueAsNumber
                  )
                }
              />

              <span className="currency-symbol">
                ₪
              </span>

            </div>
          </div>
        ))}

      </div>

      {/* Live financial overview */}

      <div className="financial-overview">

        <h3>תמונת מצב פיננסית</h3>

        <div className="financial-stats">

          <div className="financial-stat">

            <Landmark size={21} />

            <span>מימון נדרש</span>

            <strong dir="ltr">
              {funding === null ? '—' : currencyFormatter.format(funding)}
            </strong>

          </div>

          <div className="financial-stat">

            <ChartPie size={21} />

            <span>שיעור הון עצמי</span>

            <strong dir="ltr">
              {equityPercentage === null ? '—' : equityPercentage.toFixed(1) + '%'}
            </strong>

          </div>

          <div className="financial-stat income-stat">

            <Wallet size={21} />

            <span>הכנסה חודשית פנויה</span>

            <strong
              dir="ltr"
              className={
                disposableIncome < 0
                  ? 'negative-income'
                  : ''
              }
            >
              {disposableIncome === null ? '—' : currencyFormatter.format(disposableIncome)}
            </strong>

            <small>
              לאחר ניכוי ההוצאות החודשיות
            </small>

          </div>

        </div>

      </div>

      {/* Funding chart */}

      {hasBudget && (
        <div className="funding-chart">

          <div className="funding-chart-ring">

            <svg
              viewBox="0 0 100 100"
              aria-hidden="true"
            >

              <circle
                className="funding-track"
                cx="50"
                cy="50"
                r="40"
              />

              <circle
                className="funding-progress"
                cx="50"
                cy="50"
                r="40"
                strokeDasharray={circumference}
                strokeDashoffset={offset}
                transform="rotate(-90 50 50)"
              />

            </svg>

            <strong>{chartPercentage.toFixed(0)}%</strong>

          </div>

          <div className="funding-legend">

            <h3>תמהיל מימון משוער</h3>

            <div className="funding-legend-item">

              <span className="legend-dot equity-dot" />

              <span>הון עצמי מתוך התקציב</span>

              <strong dir="ltr">
                {currencyFormatter.format(
                  Math.min(equity, budget)
                )}
              </strong>

            </div>

            <div className="funding-legend-item">

              <span className="legend-dot mortgage-dot" />

              <span>מימון חיצוני נדרש</span>

              <strong dir="ltr">
                {funding === null ? '—' : currencyFormatter.format(funding)}
              </strong>

            </div>

          </div>

        </div>
      )}

    </article>
  )
}