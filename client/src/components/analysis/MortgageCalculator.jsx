import { Banknote, CalendarClock, Percent } from 'lucide-react'
import formatCurrency from '../../utils/formatCurrency'

export default function MortgageCalculator({
  interestRate,
  mortgageYears,
  loanAmount,
  onChange,
  embedded = false,
}) {
  return (
    <section className={`analysis-card${embedded ? ' analysis-mortgage-embedded' : ''}`}>
      <div className="analysis-card-heading">
        <span className="analysis-card-icon" aria-hidden="true">
          <Banknote size={19} />
        </span>
        <div>
          <h2>חישוב החזר חודשי בשיטת שפיצר</h2>
        </div>
      </div>
      <div className="analysis-mortgage-layout">
        <div className="analysis-mortgage-controls">
          <div className="analysis-range-field">
            <div className="analysis-range-heading">
              <label htmlFor="analysis-interest">
                <Percent size={15} aria-hidden="true" />
                ריבית שנתית
              </label>
              <strong>{interestRate}%</strong>
            </div>
            <input
              id="analysis-interest"
              type="range"
              min="0"
              max="10"
              step="0.1"
              value={interestRate}
              onChange={event => onChange('interestRate', Number(event.target.value))}
            />
            <div className="analysis-range-limits" aria-hidden="true">
              <span>0%</span><span>10%</span>
            </div>
          </div>
          <div className="analysis-range-field">
            <div className="analysis-range-heading">
              <label htmlFor="analysis-years">
                <CalendarClock size={15} aria-hidden="true" />
                תקופת המשכנתה
              </label>
              <strong>{mortgageYears} שנים</strong>
            </div>
            <input
              id="analysis-years"
              type="range"
              min="5"
              max="30"
              step="1"
              value={mortgageYears}
              onChange={event => onChange('mortgageYears', Number(event.target.value))}
            />
            <div className="analysis-range-limits" aria-hidden="true">
              <span>5 שנים</span><span>30 שנים</span>
            </div>
          </div>
        </div>
        <div className="analysis-loan-summary">
          <span>סכום מימון נדרש</span>
          <strong className="financial-number">{formatCurrency(loanAmount)}</strong>
        </div>
      </div>
    </section>
  )
}
