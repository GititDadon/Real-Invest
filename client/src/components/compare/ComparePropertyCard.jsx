import { CircleAlert, X } from 'lucide-react'
import PropertyCard from '../common/PropertyCard'
import { InfoHint, RentHint } from '../common/RentHint'

const EXPENSES_LINES = [
  'עלויות שוטפות החלות על בעל הנכס בתקופת ההשכרה.',
  'לדוגמה: ביטוח מבנה, תחזוקה ותיקונים, דמי ניהול, ועד בית וארנונה כשאינם על השוכר.',
]

const formatNumber = value => Math.round(value).toLocaleString('he-IL')

// The "!" by the yield while the expenses are 0: what the yield is and how
function yieldLines(property) {
  return [
    'ההכנסה השנתית משכירות כאחוז ממחיר הנכס.',
    `${formatNumber(property.monthlyRent)} ₪ × 12 ÷ ${formatNumber(property.price)} ₪ = ${property.metrics.grossYield.toFixed(2)}%`,
    'לנכס לא הוזנו הוצאות חודשיות (0 ₪). הזנתן תאפשר חישוב מדויק יותר של התשואה נטו.',
  ]
}

export default function ComparePropertyCard({
  property,
  revealIndex = 0,
  isActive = false,
  onActivate = () => {},
  onRemove,
  onMonthlyInputChange,
  onUseRentEstimate,
  isSaved = false,
  isSavePending = false,
  onToggleSave,
}) {
  return (
    <PropertyCard
      property={property}
      className={isActive ? 'is-linked' : ''}
      isSaved={isSaved}
      isSavePending={isSavePending}
      onToggleSave={onToggleSave}
      onViewerClose={() => onActivate(null)}
      headerAction={
        <button
          className="compare-remove-button"
          type="button"
          aria-label={`הסרת ${property.city} מההשוואה`}
          onClick={() => onRemove(property.id)}
        >
          <X size={18} aria-hidden="true" />
        </button>
      }
      data-reveal
      style={{ '--reveal-delay': `${revealIndex * 60}ms` }}
      onMouseEnter={() => onActivate(property.id)}
      onMouseLeave={() => onActivate(null)}
      onFocus={() => onActivate(property.id)}
      onBlur={event => {
        if (!event.currentTarget.contains(event.relatedTarget)) {
          onActivate(null)
        }
      }}
    >
      <div className="compare-property-inputs">
        <div>
          <div className="rent-label">
            <label htmlFor={`rent-${property.id}`}>
              שכירות חודשית
            </label>
            <RentHint
              source={property.rentSource}
              amount={property.monthlyRentInput}
              estimate={property.rentEstimate}
              searching={property.rentSearching}
              land={property.isLand}
            />
          </div>
          <input
            id={`rent-${property.id}`}
            type="number"
            min="0"
            step="100"
            inputMode="decimal"
            placeholder="להזנה"
            value={property.monthlyRentInput}
            onChange={event => onMonthlyInputChange(
              property.id,
              'monthlyRent',
              event.target.value
            )}
            // Leaving the field empty: the estimate goes back into it
            onBlur={event => {
              if (event.target.value === '') onUseRentEstimate?.(property.id)
            }}
          />
        </div>
        <div>
          <div className="rent-label">
            <label htmlFor={`expenses-${property.id}`}>
              הוצאות חודשיות
            </label>
            <InfoHint
              label="מה הן הוצאות חודשיות?"
              title="הוצאות חודשיות"
              lines={EXPENSES_LINES}
              note="אינן כוללות החזרי משכנתה ומסים."
              align="label"
            />
          </div>
          <input
            id={`expenses-${property.id}`}
            type="number"
            min="0"
            step="100"
            inputMode="decimal"
            value={property.monthlyExpensesInput}
            onChange={event => onMonthlyInputChange(
              property.id,
              'monthlyExpenses',
              event.target.value
            )}
            // Leaving the field empty: back to 0
            onBlur={event => {
              if (event.target.value === '') {
                onMonthlyInputChange(property.id, 'monthlyExpenses', undefined)
              }
            }}
          />
        </div>
      </div>
      {!property.rentMissing && (
        <div className="compare-property-yield">
          <span className="compare-property-yield-label">
            תשואה שנתית ברוטו
            {property.monthlyExpenses === 0 && (
              <InfoHint
                label="על התשואה: ההוצאות הן 0"
                icon={CircleAlert}
                className="is-alert"
                title="תשואה שנתית ברוטו"
                lines={yieldLines(property)}
              />
            )}
          </span>
          <strong className="financial-number">
            {`${property.metrics.grossYield.toFixed(2)}%`}
          </strong>
        </div>
      )}
    </PropertyCard>
  )
}
