import {
  Target,
  Coins,
  TrendingUp,
  ChartPie,
  CheckCircle2,
} from 'lucide-react'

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
}) {
  return (
    <article className="profile-card investment-goals">

      <div className="profile-card-heading">

        <div className="profile-card-icon">
          <Target size={22} />
        </div>

        <div>
          <h2>מטרות ההשקעה שלי</h2>
          <p>מה תרצו להשיג באמצעות ההשקעה שלכם?</p>
        </div>

      </div>

      <div
        className="goals-grid"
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
              className={`goal-option ${
                isSelected ? 'goal-selected' : ''
              }`}
              aria-pressed={isSelected}
              onClick={() => onChange('investmentGoal', item.id)}
            >

              <div className="goal-check">
                {isSelected && (
                  <CheckCircle2 size={20} />
                )}
              </div>

              <div className="goal-icon">
                <Icon size={26} />
              </div>

              <h3>{item.title}</h3>

              <p>{item.description}</p>

            </button>
          )
        })}

      </div>

      {goal && (
        <div className="goal-selection-message">
          <CheckCircle2 size={18} />

          <span>
            מטרת ההשקעה שנבחרה:{' '}
            {goals.find(item => item.id === goal)?.title}
          </span>
        </div>
      )}

    </article>
  )
}