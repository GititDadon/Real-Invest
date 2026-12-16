import { useState } from 'react'
import { Building2, MapPin, X } from 'lucide-react'
import formatCurrency from '../../utils/formatCurrency'

export default function ComparePropertyCard({
  property,
  onRemove,
  onMonthlyInputChange,
}) {
  const [imageFailed, setImageFailed] = useState(false)

  return (
    <article className="compare-property-card">
      <div className="compare-property-art">
        {property.imageUrl && !imageFailed ? (
          <img
            src={property.imageUrl}
            alt={`תמונת הנכס ב${property.city}`}
            onError={() => setImageFailed(true)}
          />
        ) : (
          <Building2 size={38} aria-hidden="true" />
        )}
      </div>
      <div className="compare-property-body">
        <div className="compare-property-title-row">
          <div>
            <h2>{property.city}</h2>
            <p>{property.propertyType}</p>
          </div>
          <button
            className="compare-remove-button"
            type="button"
            aria-label={`הסרת ${property.city} מההשוואה`}
            onClick={() => onRemove(property._id)}
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>
        <p className="compare-property-location">
          <MapPin size={14} aria-hidden="true" />
          {[property.neighborhood, property.rooms && `${property.rooms} חדרים`]
            .filter(Boolean)
            .join(' · ')}
        </p>
        <strong className="compare-property-price financial-number">
          {formatCurrency(property.price)}
        </strong>
        <div className="compare-property-facts">
          <span>{property.sizeSqm ? `${property.sizeSqm} מ״ר` : 'שטח לא צוין'}</span>
          <span>{property.floor ? `קומה ${property.floor}` : property.address || 'פרטים במודעה'}</span>
        </div>
        <div className="compare-property-inputs">
          <div>
            <label htmlFor={`rent-${property._id}`}>
              שכירות חודשית (₪)
            </label>
            <input
              id={`rent-${property._id}`}
              type="number"
              min="0"
              step="100"
              inputMode="decimal"
              placeholder="להזנה"
              value={property.monthlyRentInput}
              onChange={event => onMonthlyInputChange(
                property._id,
                'monthlyRent',
                event.target.value
              )}
            />
          </div>
          <div>
            <label htmlFor={`expenses-${property._id}`}>
              הוצאות חודשיות (₪)
            </label>
            <input
              id={`expenses-${property._id}`}
              type="number"
              min="0"
              step="100"
              inputMode="decimal"
              placeholder="להזנה"
              value={property.monthlyExpensesInput}
              onChange={event => onMonthlyInputChange(
                property._id,
                'monthlyExpenses',
                event.target.value
              )}
            />
          </div>
        </div>
        <div className="compare-property-yield">
          <span>תשואה שנתית ברוטו</span>
          <strong className="financial-number">
            {property.monthlyRent > 0
              ? `${property.metrics.grossYield.toFixed(2)}%`
              : '—'}
          </strong>
        </div>
      </div>
    </article>
  )
}
