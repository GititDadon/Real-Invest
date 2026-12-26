import { Building2, X } from 'lucide-react'
import PropertyCard from '../common/PropertyCard'
import { InfoHint, RentHint } from '../common/RentHint'
import Skeleton from '../common/Skeleton'

const EXPENSES_LINES = [
  'עלויות שוטפות החלות על בעל הנכס בתקופת ההשכרה.',
  'לדוגמה: ביטוח מבנה, תחזוקה ותיקונים, דמי ניהול, ועד בית וארנונה כשאינם על השוכר.',
]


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
      showImageLoading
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
          {/* While similar rentals are looked up: a grey bar in its place */}
          {property.rentLoading ? (
            <Skeleton
              height={40}
              radius="var(--radius-sm)"
              label="מחפשים דירות דומות ביד 2…"
            />
          ) : (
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
          )}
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
      {property.rentLoading ? (
        <div className="compare-property-yield">
          <span className="compare-property-yield-label">
            תשואה שנתית ברוטו
          </span>
          <Skeleton width={64} height={22} label="טוען…" />
        </div>
      ) : !property.rentMissing && (
        <div className="compare-property-yield">
          <span className="compare-property-yield-label">
            תשואה שנתית ברוטו
          </span>
          <strong className="financial-number">
            {`${property.metrics.grossYield.toFixed(2)}%`}
          </strong>
        </div>
      )}
    </PropertyCard>
  )
}

/**
 * A card while the page loads: the frame and the picture of a property with
 * no image, the field labels as they are, and grey bars in place of the
 * details, the price, the fields and the yield.
 */
export function ComparePropertyCardSkeleton() {
  return (
    <div className="compare-property-card compare-card-skeleton" aria-hidden="true">
      <div className="compare-property-media">
        <div className="compare-property-art skeleton-shimmer">
          <Building2 size={38} />
        </div>
      </div>
      <div className="compare-property-body">
        <div className="compare-card-skeleton-lines">
          <Skeleton width="45%" height={25} />
          <Skeleton width="30%" />
          <Skeleton width="70%" />
          <Skeleton width="45%" />
        </div>
        <div className="compare-property-price">
          <Skeleton className="compare-card-skeleton-price" width="55%" height={29} />
        </div>
        <div className="compare-property-inputs">
          <div>
            <div className="rent-label">
              <label>שכירות חודשית</label>
            </div>
            <Skeleton height={40} radius="var(--radius-sm)" />
          </div>
          <div>
            <div className="rent-label">
              <label>הוצאות חודשיות</label>
            </div>
            <Skeleton height={40} radius="var(--radius-sm)" />
          </div>
        </div>
        <div className="compare-property-yield">
          <span className="compare-property-yield-label">תשואה שנתית ברוטו</span>
          <Skeleton width={64} height={22} />
        </div>
      </div>
    </div>
  )
}
