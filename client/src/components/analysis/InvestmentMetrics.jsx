import {
  ArrowDownUp,
  Banknote,
  CircleDollarSign,
  Percent,
} from 'lucide-react'
import formatCurrency from '../../utils/formatCurrency'

export default function InvestmentMetrics({ metrics }) {
  const cards = [
    {
      label: 'תשואה שנתית ברוטו',
      value: `${metrics.grossYield.toFixed(2)}%`,
      icon: Percent,
      featured: true,
    },
    {
      label: 'תזרים חודשי',
      value: formatCurrency(metrics.monthlyCashFlow),
      icon: CircleDollarSign,
      negative: metrics.monthlyCashFlow < 0,
    },
    {
      label: 'מימון נדרש',
      value: formatCurrency(metrics.loanAmount),
      icon: Banknote,
    },
    {
      label: 'החזר חודשי משוער',
      value: formatCurrency(metrics.monthlyMortgagePayment),
      icon: ArrowDownUp,
    },
  ]

  return (
    <section className="analysis-metrics" aria-label="מדדי השקעה">
      {cards.map(({ label, value, icon: Icon, featured, negative }) => (
        <article
          className={`analysis-metric${featured ? ' is-featured' : ''}`}
          key={label}
        >
          <div className="analysis-metric-header">
            <Icon size={24} aria-hidden="true" />
            <span>{label}</span>
          </div>
          <strong
            className={`financial-number${negative ? ' text-danger' : ''}`}
            dir="ltr"
          >
            {value}
          </strong>
        </article>
      ))}
    </section>
  )
}
