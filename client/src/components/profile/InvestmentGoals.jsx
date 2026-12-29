import {
  Target,
  Coins,
  TrendingUp,
  ChartPie,
  Check,
} from 'lucide-react'
import RequiredMark from './RequiredMark'

const goals = [
  {
    id: 'rental_income',
    title: 'הכנסה משכירות',
    description: 'יצירת הכנסה חודשית שוטפת',
    icon: Coins,
  },
  {
    id: 'value_appreciation',
    title: 'עליית ערך',
    description: 'הגדלת שווי הנכס לאורך זמן',
    icon: TrendingUp,
  },
  {
    id: 'both',
    title: 'שילוב מטרות',
    description: 'הכנסה שוטפת לצד עליית ערך',
    icon: ChartPie,
  },
]

export default function InvestmentGoals({
  goal,
  onChange,
  // The save line or error, when the goal was changed last
  message = null,
}) {
  return (
    <section className="pf-section">

      <div className="pf-section-head">
        <div className="pf-section-icon">
          <Target size={18} />
        </div>
        <div>
          <h2>מטרות ההשקעה שלי<RequiredMark /></h2>
          <p>מה תרצו להשיג באמצעות ההשקעה שלכם?</p>
        </div>
      </div>

      <div
        className="pf-tiles"
        role="group"
        aria-label="מטרת השקעה"
      >

        {goals.map(item => {
          const Icon = item.icon
          const isSelected = goal === item.id

          return (
            <button
              key={item.id}
              type="button"
              className="pf-tile"
              aria-pressed={isSelected}
              onClick={() => onChange('investmentGoal', item.id)}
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

      {message}

    </section>
  )
}
