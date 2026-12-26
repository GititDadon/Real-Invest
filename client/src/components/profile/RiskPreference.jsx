import {
  ShieldCheck,
  Scale,
  TrendingUp,
  CheckCircle2,
  CalendarClock,
} from 'lucide-react'

const riskOptions = [
  {
    id: 'low',
    title: 'סולידי',
    label: 'נמוכה',
    description: 'דגש על יציבות ושמירה על ההון',
    icon: ShieldCheck,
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

export default function RiskPreference({
  risk,
  investmentYears,
  onChange,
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

  return (
    <article className="profile-card risk-card">

      <div className="profile-card-heading">

        <div className="profile-card-icon">
          <ShieldCheck size={22} />
        </div>

        <div>
          <h2>פרופיל הסיכון שלי</h2>
          <p>
            התאימו את אסטרטגיית ההשקעה
            להעדפות שלכם
          </p>
        </div>

      </div>

      {/* Risk options */}

      <div
        className="risk-options"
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
              className={`risk-option ${
                isSelected ? 'risk-selected' : ''
              }`}
              aria-pressed={isSelected}
              onClick={() => onChange('riskTolerance', item.id)}
            >

              <div className="risk-check">
                {isSelected && (
                  <CheckCircle2 size={18} />
                )}
              </div>

              <div className="risk-option-icon">
                <Icon size={24} />
              </div>

              <h3>{item.title}</h3>

              <p>{item.description}</p>

            </button>
          )
        })}

      </div>

      {/* Dynamic risk meter */}

      <div className="risk-meter">

        <div className="risk-meter-heading">
          <span>רמת סיכון מועדפת</span>

          <strong className={`risk-label risk-${risk}`}>
            {selectedRisk?.label || 'טרם נבחרה'}
          </strong>
        </div>

        <div className="risk-meter-bars">

          {[1, 2, 3, 4, 5].map(level => (
            <span
              key={level}
              className={`risk-bar risk-bar-${level} ${
                level <= riskLevel ? 'risk-active' : ''
              }`}
            />
          ))}

        </div>

        <div className="risk-meter-labels">
          <span>סולידי</span>
          <span>דינמי</span>
        </div>

      </div>

      {/* Investment period */}

      <div className="investment-period">

        <div className="investment-period-heading">
          <CalendarClock size={22} />
          <h3>טווח ההשקעה שלי</h3>
        </div>

        <div className="years-display">

          <span>תקופת השקעה מתוכננת</span>

          <strong>{years ?? '—'}</strong>

          <span>שנים</span>

          <small>{investmentPeriod}</small>

        </div>

        <div className="investment-slider-wrapper">

          <input
            type="range"
            className="investment-slider"
            min="1"
            max="50"
            step="1"
            value={years ?? 1}
            aria-valuetext={years == null ? 'טרם נבחר טווח' : years + ' שנים'}
            aria-label="טווח השקעה בשנים"
            style={{
              '--slider-progress': `${sliderProgress}%`,
            }}
            onChange={(event) =>
              onChange(
                'investmentYears',
                Number(event.target.value)
              )
            }
          />

          <div className="slider-labels">
            <span>שנה אחת</span>
            <span>10</span>
            <span>20</span>
            <span>50 שנים</span>
          </div>

        </div>

        {/* Quick selection */}

        <div className="year-options">

          {yearOptions.map(year => (
            <button
              key={year}
              type="button"
              className={`year-option ${
                years === year ? 'year-selected' : ''
              }`}
              aria-pressed={years === year}
              onClick={() =>
                onChange('investmentYears', year)
              }
            >
              {year} שנים
            </button>
          ))}

        </div>

      </div>

    </article>
  )
}