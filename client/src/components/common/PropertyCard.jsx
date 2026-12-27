import {
  Bookmark,
  Building,
  Building2,
  House,
  MapPin,
  Ruler,
  Trees,
} from 'lucide-react'
import { areaBasis, areaWord } from '../../utils/propertyType'
import PropertyImageGallery from '../compare/PropertyImageGallery'
import '../../styles/compare.css'

// Icon per Yad2 property type (matched by keyword, apartment as fallback)
function PropertyTypeIcon({ type = '', ...props }) {
  if (type.includes('גן')) return <Trees {...props} />            // דירת גן
  if (/גג|פנטהאוז/.test(type)) return <Building {...props} />     // גג/ פנטהאוז
  if (/בית|קוטג|משפחתי/.test(type)) return <House {...props} />   // בית פרטי, דו משפחתי
  return <Building2 {...props} />                                 // דירה
}

// The price without its sign: the card puts a smaller ₪ after it
const priceFormatter = new Intl.NumberFormat('he-IL', { maximumFractionDigits: 0 })
const priceNumber = (value) =>
  priceFormatter.format(Number.isFinite(value) ? value : 0)

// "80 מ״ר בנוי · 120 מ״ר כולל" when both are known, else one area with its word
function sizeText(property) {
  if (!property.sizeSqm) return 'שטח לא צוין'
  const main = `${property.sizeSqm} מ״ר ${areaWord(property)}`
  const total = Number(property.totalSizeSqm)
  return areaBasis(property) === 'built' && total > property.sizeSqm
    ? `${main} · ${total} מ״ר כולל`
    : main
}

/**
 * A property card, as on the Compare page: the property's images (with the
 * full-size viewer), a save mark, city, type, address and rooms, size and
 * price. Each page adds its own parts: `headerAction` next to the city and
 * `children` below the price. showImageLoading: a light passes over the
 * picture until it loads. Other props (events, data-*) go on the card.
 */
export default function PropertyCard({
  property,
  className = '',
  isSaved = false,
  isSavePending = false,
  onToggleSave,
  onViewerClose,
  showImageLoading = false,
  headerAction = null,
  children,
  ...cardProps
}) {
  return (
    <article
      className={['compare-property-card', className].filter(Boolean).join(' ')}
      {...cardProps}
    >
      <div className="compare-property-media">
        <PropertyImageGallery
          images={property.images?.length
            ? property.images
            : [property.imageUrl].filter(Boolean)}
          city={property.city}
          onViewerClose={onViewerClose}
          showLoading={showImageLoading}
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
              size={23}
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
              {sizeText(property)}
            </p>
          </div>
          {headerAction}
        </div>
        <strong className="compare-property-price financial-number">
          {priceNumber(property.price)}
          <small className="compare-property-currency">₪</small>
        </strong>
        {children}
      </div>
    </article>
  )
}
