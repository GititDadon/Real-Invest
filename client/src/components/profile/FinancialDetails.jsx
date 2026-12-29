import { financialSummary } from './profileDraft'
import AmountInput from '../common/AmountInput'
import RequiredMark from './RequiredMark'
import { InfoHint } from '../common/RentHint'
import { Wallet } from 'lucide-react'

const currencyFormatter = new Intl.NumberFormat('he-IL', {
  style: 'currency',
  currency: 'ILS',
  maximumFractionDigits: 0,
})

// No example numbers in the fields: a new user starts with empty fields
const financialFields = [
  {
    name: 'budget',
    label: 'תקציב השקעה',
  },
  {
    name: 'equity',
    label: 'הון עצמי',
    required: true,
  },
  {
    name: 'monthlyIncome',
    label: 'הכנסה חודשית נטו',
  },
  {
    name: 'monthlyExpenses',
    label: 'הוצאות שוטפות',
    hint: {
      label: 'מה הן הוצאות שוטפות?',
      title: 'הוצאות שוטפות',
      lines: [
        'הסכום הממוצע שיורד מכם בכל חודש על ההוצאות הקבועות של הבית.',
        'לדוגמה: קניות, אינטרנט וטלפון, חשמל ומים, ארנונה, דלק ותחבורה, ביטוחים וחוגים.',
      ],
    },
  },
]

export default function FinancialDetails({
  profile,
  onChange,
  // The save line or error of the field changed last, by field name
  messages = {},
  invalidField = null,
}) {
  const { equity, budget } = profile
  const { funding, equityPercentage, disposableIncome } = financialSummary(profile)

  const chartPercentage = Math.min(
    100,
    Math.max(0, equityPercentage)
  )

  const hasBudget = equityPercentage !== null

  return (
    <section className="pf-section">

      <div className="pf-section-head">
        <div className="pf-section-icon">
          <Wallet size={18} />
        </div>
        <div>
          <h2>הנתונים הפיננסיים שלי</h2>
          <p>הגדירו את מסגרת התקציב ויכולת המימון שלכם</p>
        </div>
      </div>

      <div className="pf-fields">

        {financialFields.map(field => (
          <div className="pf-field" key={field.name}>

            <div className="pf-label">
              <label htmlFor={field.name}>
                {field.label}
                {field.required && <RequiredMark />}
              </label>
              {field.hint && <InfoHint {...field.hint} align="label" />}
            </div>

            <div className="pf-money">
              <AmountInput
                id={field.name}
                aria-required={Boolean(field.required)}
                name={field.name}
                dir="ltr"
                value={profile[field.name] ?? null}
                onChange={(value) => onChange(field.name, value)}
                aria-invalid={invalidField === field.name || undefined}
              />
              <span aria-hidden="true">₪</span>
            </div>

            {messages[field.name]}

          </div>
        ))}

      </div>

      {/* Live financial overview */}

      <div className="pf-snapshot">

        <h3>תמונת מצב פיננסית</h3>

        <div className="pf-figures">

          <div className="pf-figure">
            <span>מימון נדרש</span>
            <strong dir="ltr" className={funding === null ? 'is-empty' : ''}>
              {funding === null ? '—' : currencyFormatter.format(funding)}
            </strong>
          </div>

          <div className="pf-figure">
            <span>שיעור הון עצמי</span>
            <strong dir="ltr" className={equityPercentage === null ? 'is-empty' : ''}>
              {equityPercentage === null ? '—' : equityPercentage.toFixed(1) + '%'}
            </strong>
          </div>

          <div className="pf-figure">
            <span>הכנסה חודשית פנויה</span>
            <strong
              dir="ltr"
              className={
                disposableIncome === null
                  ? 'is-empty'
                  : disposableIncome < 0
                    ? 'is-negative'
                    : ''
              }
            >
              {disposableIncome === null ? '—' : currencyFormatter.format(disposableIncome)}
            </strong>
            <small>לאחר ניכוי ההוצאות השוטפות</small>
          </div>

        </div>

        {/* Funding mix: a bar of fine lines */}

        <div className="pf-mix">

          <div
            className="pf-mix-bar"
            role="img"
            aria-label={
              hasBudget
                ? `תמהיל מימון משוער: ${chartPercentage.toFixed(0)}% הון עצמי`
                : 'תמהיל מימון משוער: אין עדיין נתונים'
            }
          >
            {hasBudget ? (
              <>
                <span
                  className="pf-mix-equity"
                  style={{ width: `${chartPercentage}%` }}
                />
                <span className="pf-mix-loan" />
              </>
            ) : (
              <span className="pf-mix-empty" />
            )}
          </div>

          <div className="pf-mix-legend">
            <span>
              <i className="pf-dot-equity" />
              הון עצמי מתוך התקציב{' '}
              <strong dir="ltr">
                {hasBudget
                  ? currencyFormatter.format(Math.min(equity, budget))
                  : '—'}
              </strong>
            </span>
            <span>
              <i className="pf-dot-loan" />
              מימון חיצוני נדרש{' '}
              <strong dir="ltr">
                {funding === null ? '—' : currencyFormatter.format(funding)}
              </strong>
            </span>
          </div>

        </div>

      </div>

    </section>
  )
}
