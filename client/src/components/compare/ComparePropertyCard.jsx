import { X } from 'lucide-react'
import PropertyCard from '../common/PropertyCard'
import { RentHint, RentSuggestion } from '../common/RentHint'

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
          />
          <RentSuggestion
            source={property.rentSource}
            amount={property.monthlyRentInput}
            estimate={property.rentEstimate}
            onUse={() => onUseRentEstimate?.(property.id)}
          />
        </div>
        <div>
          <label htmlFor={`expenses-${property.id}`}>
            הוצאות חודשיות
          </label>
          <input
            id={`expenses-${property.id}`}
            type="number"
            min="0"
            step="100"
            inputMode="decimal"
            placeholder="להזנה"
            value={property.monthlyExpensesInput}
            onChange={event => onMonthlyInputChange(
              property.id,
              'monthlyExpenses',
              event.target.value
            )}
          />
        </div>
      </div>
      {property.monthlyRent > 0 && (
        <div className="compare-property-yield">
          <span>תשואה שנתית ברוטו</span>
          <strong className="financial-number">
            {`${property.metrics.grossYield.toFixed(2)}%`}
          </strong>
        </div>
      )}
    </PropertyCard>
  )
}
