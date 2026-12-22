import {
  Bookmark,
  Building,
  Building2,
  House,
  MapPin,
  Ruler,
  Trees,
  X,
} from 'lucide-react'
import formatCurrency from '../../utils/formatCurrency'
import PropertyImageGallery from './PropertyImageGallery'
import { RentHint, RentSuggestion } from '../common/RentHint'

// Icon per Yad2 property type (matched by keyword, apartment as fallback)
function PropertyTypeIcon({ type = '', ...props }) {
  if (type.includes('גן')) return <Trees {...props} />            // דירת גן
  if (/גג|פנטהאוז/.test(type)) return <Building {...props} />     // גג/ פנטהאוז
  if (/בית|קוטג|משפחתי/.test(type)) return <House {...props} />   // בית פרטי, דו משפחתי
  return <Building2 {...props} />                                 // דירה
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
    <article
      className={`compare-property-card${isActive ? ' is-linked' : ''}`}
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
      <div className="compare-property-media">
        <PropertyImageGallery
          images={property.images?.length
            ? property.images
            : [property.imageUrl].filter(Boolean)}
          city={property.city}
          onViewerClose={() => onActivate(null)}
        />
        {onToggleSave && (
          <button
            className={`compare-save-button${isSaved ? ' is-saved' : ''}`}
            type="button"
            aria-pressed={isSaved}
            aria-busy={isSavePending}
            aria-label={isSaved
              ? `הסרת ${property.city} מהנכסים השמורים`
              : `שמירת ${property.city} בנכסים השמורים`}
            title={isSaved ? 'שמור · לחיצה מסירה מהשמורים' : 'שמירה בנכסים השמורים'}
            disabled={isSavePending}
            onClick={() => onToggleSave(property.id)}
          >
            <Bookmark
              size={18}
              fill={isSaved ? 'currentColor' : 'none'}
              aria-hidden="true"
            />
          </button>
        )}
      </div>
      <div className="compare-property-body">
        <div className="compare-property-title-row">
          <div className="compare-property-info">
            <h2>{property.city}</h2>
            <p className="compare-property-line">
              <PropertyTypeIcon
                type={property.propertyType}
                size={15}
                aria-hidden="true"
              />
              {property.propertyType}
            </p>
            <p className="compare-property-line compare-property-location">
              <MapPin size={15} aria-hidden="true" />
              {[
                property.address || property.neighborhood,
                property.rooms && `${property.rooms} חדרים`,
              ]
                .filter(Boolean)
                .join(' · ')}
            </p>
            <p className="compare-property-line compare-property-size">
              <Ruler size={15} aria-hidden="true" />
              {property.sizeSqm
                ? `${property.sizeSqm} מ״ר${property.isBuiltSize ? ' בנוי' : ''}`
                : 'שטח לא צוין'}
            </p>
          </div>
          <button
            className="compare-remove-button"
            type="button"
            aria-label={`הסרת ${property.city} מההשוואה`}
            onClick={() => onRemove(property.id)}
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>
        <strong className="compare-property-price financial-number">
          {formatCurrency(property.price)}
        </strong>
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
      </div>
    </article>
  )
}
