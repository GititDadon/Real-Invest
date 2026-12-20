import { ArrowDownLeft, ArrowUpLeft } from 'lucide-react'
import formatCurrency from '../../utils/formatCurrency'

export default function CashFlowChart({ metrics }) {
  const rows = [
    { label: 'הכנסה משכירות', value: metrics.monthlyRent, color: 'rent' },
    {
      label: 'החזר משכנתה',
      value: metrics.monthlyMortgagePayment,
      color: 'mortgage',
    },
    {
      label: 'הוצאות שוטפות',
      value: metrics.monthlyExpenses,
      color: 'expenses',
    },
  ]
  const maxValue = Math.max(...rows.map(row => row.value), 1)
  const isNegative = metrics.monthlyCashFlow < 0

  return (
    <section className="analysis-card">
      <div className="analysis-card-heading">
        <span className="analysis-card-icon" aria-hidden="true">
          <ArrowDownLeft size={19} />
        </span>
        <div>
          <h2>הכנסות מול הוצאות חודשיות</h2>
          <p>השוואה בין שכירות, משכנתה והוצאות שוטפות</p>
        </div>
      </div>

      <div className="analysis-cashflow-rows">
        {rows.map(row => (
          <div className="analysis-cashflow-row" key={row.label}>
            <div className="analysis-cashflow-label">
              <span className="analysis-cashflow-name">
                <i
                  className={`analysis-cashflow-dot ${row.color}`}
                  aria-hidden="true"
                />
                {row.label}
              </span>
              <strong className="financial-number" dir="ltr">
                {formatCurrency(row.value)}
              </strong>
            </div>
            <div
              className="analysis-bar-track"
              role="img"
              aria-label={`${row.label}: ${formatCurrency(row.value)}`}
            >
              <span
                className={`analysis-bar-fill ${row.color}`}
                style={{ width: `${(row.value / maxValue) * 100}%` }}
              />
            </div>
          </div>
        ))}
      </div>

      <div
        className={`analysis-cashflow-total${isNegative ? ' is-negative' : ' is-positive'}`}
      >
        <span>
          <span className="analysis-cashflow-badge" aria-hidden="true">
            {isNegative
              ? <ArrowDownLeft size={17} />
              : <ArrowUpLeft size={17} />}
          </span>
          תזרים חודשי משוער
        </span>
        <strong
          className={`financial-number${isNegative ? ' text-danger' : ' text-success'}`}
          dir="ltr"
        >
          {formatCurrency(metrics.monthlyCashFlow)}
        </strong>
      </div>
    </section>
  )
}
