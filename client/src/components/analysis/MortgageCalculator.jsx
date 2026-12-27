import { CalendarClock, Percent } from 'lucide-react'

export default function MortgageCalculator({
  interestRate,
  mortgageYears,
  onChange,
  embedded = false,
  saveMessage = {},
}) {
  return (
    <section className={`analysis-card${embedded ? ' analysis-mortgage-embedded' : ''}`}>
      <div className="analysis-card-heading">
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
              style={{ '--fill': `${(interestRate / 10) * 100}%` }}
              onChange={event => onChange('interestRate', Number(event.target.value))}
            />
            <div className="analysis-range-limits" aria-hidden="true">
              <span>0%</span><span>10%</span>
            </div>
            {saveMessage.interestRate}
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
              style={{ '--fill': `${((mortgageYears - 5) / 25) * 100}%` }}
              onChange={event => onChange('mortgageYears', Number(event.target.value))}
            />
            <div className="analysis-range-limits" aria-hidden="true">
              <span>5 שנים</span><span>30 שנים</span>
            </div>
            {saveMessage.mortgageYears}
          </div>
        </div>
      </div>
    </section>
  )
}
