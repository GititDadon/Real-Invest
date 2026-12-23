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
    label: 'הון עצמי זמין',
    placeholder: '450000',
    required: true,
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
  const budget = Number(profile.budget) || 0
  const equity = Number(profile.equity) || 0
  const income = Number(profile.monthlyIncome) || 0
  const expenses = Number(profile.monthlyExpenses) || 0

  const funding = Math.max(0, budget - equity)

  const equityPercentage =
    budget > 0 ? (equity / budget) * 100 : 0

  const disposableIncome = income - expenses

  const chartPercentage = Math.min(
    100,
    Math.max(0, equityPercentage)
  )

  const circumference = 2 * Math.PI * 40

  const offset =
    circumference * (1 - chartPercentage / 100)

  const hasBudget = budget > 0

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
                name={field.name}
                className="form-input"
                type="number"
                min="0"
                required={field.required}
                step="1"
                dir="ltr"
                placeholder={field.placeholder}
                value={profile[field.name] ?? ''}
                onChange={(event) =>
                  onChange(
                    field.name,
                    event.target.value === ''
                      ? ''
                      : Number(event.target.value)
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
              {currencyFormatter.format(funding)}
            </strong>

          </div>

          <div className="financial-stat">

            <ChartPie size={21} />

            <span>שיעור הון עצמי</span>

            <strong dir="ltr">
              {equityPercentage.toFixed(1)}%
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
              {currencyFormatter.format(disposableIncome)}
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
                {currencyFormatter.format(funding)}
              </strong>

            </div>

          </div>

        </div>
      )}

    </article>
  )
}