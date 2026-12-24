import {
  ArrowDownUp,
  Banknote,
  CircleDollarSign,
  Percent,
} from 'lucide-react'
import formatCurrency from '../../utils/formatCurrency'
import HelpTooltip from './HelpTooltip'

export default function InvestmentMetrics({ metrics }) {
  const cards = [
    {
      label: 'תשואה שנתית ברוטו',
      value: `${metrics.grossYield.toFixed(2)}%`,
      icon: Percent,
      featured: true,
      negative: metrics.grossYield < 0,
      tooltip: 'grossYield',
    },
    {
      label: 'תזרים חודשי',
      value: formatCurrency(metrics.monthlyCashFlow),
      icon: CircleDollarSign,
      negative: metrics.monthlyCashFlow < 0,
      tooltip: true,
    },
    {
      label: 'מימון נדרש',
      value: formatCurrency(metrics.loanAmount),
      icon: Banknote,
      negative: metrics.loanAmount < 0,
    },
    {
      label: 'החזר חודשי משוער',
      value: formatCurrency(metrics.monthlyMortgagePayment),
      icon: ArrowDownUp,
      negative: metrics.monthlyMortgagePayment < 0,
    },
  ]

  return (
    <section className="analysis-metrics" aria-label="מדדי השקעה">
      {cards.map(({ label, value, icon: Icon, featured, negative, tooltip }) => (
        <article
          className={`analysis-metric${featured ? ' is-featured' : ''}`}
          key={label}
        >
          <div className="analysis-metric-header">
            <Icon size={24} aria-hidden="true" />
            <span>{label}</span>
            {tooltip === 'grossYield' && (
              <HelpTooltip label="איך מחושבת התשואה השנתית ברוטו">
                  <strong className="analysis-metric-tooltip-title">
                    הנכס מייצר הכנסה שנתית של {metrics.grossYield.toFixed(2)}%
                    {' '}ממחיר הרכישה שלו, לפני הוצאות.
                  </strong>
                  <p className="analysis-metric-tooltip-formula" dir="ltr">
                    שכירות חודשית × 12 ÷ מחיר הרכישה × 100
                  </p>
              </HelpTooltip>
            )}
            {tooltip === true && (
              <HelpTooltip
                label="הכנסות מול הוצאות חודשיות"
                className="analysis-metric-tooltip analysis-metric-tooltip--cash-flow"
                boxClassName="analysis-metric-tooltip-box analysis-metric-tooltip-box--cash-flow"
              >
                  <strong className="analysis-metric-tooltip-title">
                    הסכום נטו שנשאר כל חודש מהשכירות אחרי הוצאות.
                  </strong>
                  <p className="analysis-metric-tooltip-formula" dir="rtl">
                    שכירות חודשית − החזר משכנתה − הוצאות שוטפות
                  </p>
              </HelpTooltip>
            )}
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
