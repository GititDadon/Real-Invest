import {
  Shield,
  ShieldCheck,
  Scale,
  TrendingUp,
  Check,
  CalendarClock,
} from 'lucide-react'
import RequiredMark from './RequiredMark'

const riskOptions = [
  {
    id: 'low',
    title: 'סולידי',
    label: 'נמוכה',
    description: 'דגש על יציבות ושמירה על ההון',
    icon: Shield,
  },
  {
    id: 'medium',
    title: 'מאוזן',
    label: 'בינונית',
    description: 'איזון בין סיכון לפוטנציאל תשואה',
    icon: Scale,
  },
  {
    id: 'high',
    title: 'דינמי',
    label: 'גבוהה',
    description: 'נכונות לסיכון גבוה יותר',
    icon: TrendingUp,
  },
]

const yearOptions = [1, 5, 10, 15, 20, 30]

// The numbers under the years line (1 to 50)
const scaleMarks = [1, 10, 20, 30, 40, 50]

// The risk meter: 50 fine ticks, rising a little from סולידי to דינמי
const TICKS = Array.from({ length: 50 }, (_, i) => 8 + i * 0.28)

export default function RiskPreference({
  risk,
  investmentYears,
  onChange,
  // The save line or error of the field changed last, by field name
  messages = {},
}) {
  const selectedRisk = riskOptions.find(
    item => item.id === risk
  )

  const years = investmentYears ?? null

  const riskLevel =
    risk === 'low' ? 1 :
    risk === 'medium' ? 3 :
    risk === 'high' ? 5 : 0

  const investmentPeriod =
    years === null ? 'טרם נבחר טווח' : years <= 5
      ? 'השקעה לטווח קצר'
      : years <= 15
        ? 'השקעה לטווח בינוני'
        : 'השקעה לטווח ארוך'

  const sliderProgress = (((years ?? 1) - 1) / 49) * 100

  // The number under the line closest to the chosen years (within 2)
  const closest = years === null ? null : scaleMarks.reduce((a, b) =>
    Math.abs(b - years) < Math.abs(a - years) ? b : a
  )
  const nearMark = closest !== null && Math.abs(closest - years) <= 2 ? closest : null

  return (
    <>
      <section className="pf-section">

        <div className="pf-section-head">
          <div className="pf-section-icon">
            <ShieldCheck size={18} />
          </div>
          <div>
            <h2>פרופיל הסיכון שלי<RequiredMark /></h2>
            <p>התאימו את אסטרטגיית ההשקעה להעדפות שלכם</p>
          </div>
        </div>

        {/* Risk options */}

        <div
          className="pf-tiles"
          role="group"
          aria-label="רמת סיכון"
        >

          {riskOptions.map(item => {
            const Icon = item.icon
            const isSelected = risk === item.id

            return (
              <button
                key={item.id}
                type="button"
                className="pf-tile"
                aria-pressed={isSelected}
                onClick={() => onChange('riskTolerance', item.id)}
              >
                <span className="pf-tile-check" aria-hidden="true">
                  <Check size={12} strokeWidth={3} />
                </span>

                <span className="pf-tile-icon" aria-hidden="true">
                  <Icon size={18} />
                </span>

                <strong>{item.title}</strong>

                <small>{item.description}</small>
              </button>
            )
          })}

        </div>

        {messages.riskTolerance}

        {/* Risk meter */}

        <div className="pf-meter">

          <div className="pf-meter-head">
            <span>רמת סיכון מועדפת</span>
            <strong className={selectedRisk ? '' : 'is-empty'}>
              {selectedRisk?.label || 'טרם נבחרה'}
            </strong>
          </div>

          <div className="pf-ticks" aria-hidden="true">
            {TICKS.map((height, i) => (
              <i
                key={i}
                style={{ height }}
                className={i < riskLevel * 10 ? 'is-on' : undefined}
              />
            ))}
          </div>

          <div className="pf-scale">
            <span>סולידי</span>
            <span>דינמי</span>
          </div>

        </div>

      </section>

      {/* Investment period */}

      <section className="pf-section">

        <div className="pf-section-head">
          <div className="pf-section-icon">
            <CalendarClock size={18} />
          </div>
          <div>
            <h2>טווח ההשקעה שלי<RequiredMark /></h2>
            <p>תקופת השקעה מתוכננת</p>
          </div>
        </div>

        <div className="pf-years">
          <strong>{years ?? '—'}</strong>
          <span>{years === 1 ? 'שנה' : 'שנים'}</span>
          <small className={years === null ? 'is-empty' : ''}>
            {investmentPeriod}
          </small>
        </div>

        <input
          type="range"
          className={`pf-slider ${years === null ? 'is-unset' : ''}`}
          min="1"
          max="50"
          step="1"
          value={years ?? 1}
          aria-valuetext={years == null ? 'טרם נבחר טווח' : years === 1 ? 'שנה אחת' : years + ' שנים'}
          aria-label="טווח השקעה בשנים"
          style={{
            '--slider-progress': `${years === null ? 0 : sliderProgress}%`,
          }}
          onChange={(event) =>
            onChange(
              'investmentYears',
              Number(event.target.value)
            )
          }
        />

        {/* Each number stands under its own place on the line */}
        <div className="pf-year-scale" aria-hidden="true">
          {scaleMarks.map(mark => (
            <span
              key={mark}
              className={mark === nearMark ? 'is-near' : undefined}
              style={{ '--at': (mark - 1) / 49 }}
            >
              {mark === 1 ? 'שנה אחת' : mark === 50 ? '50 שנים' : mark}
            </span>
          ))}
        </div>

        {/* Quick selection */}

        <div className="pf-chips">

          {yearOptions.map(year => (
            <button
              key={year}
              type="button"
              className="pf-chip"
              aria-pressed={years === year}
              onClick={() =>
                onChange('investmentYears', year)
              }
            >
              {year === 1 ? 'שנה אחת' : `${year} שנים`}
            </button>
          ))}

        </div>

        {messages.investmentYears}

      </section>
    </>
  )
}
