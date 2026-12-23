import { Building2 } from 'lucide-react'
import '../../styles/compare.css'
import '../../styles/property-skeleton.css'

// Grey bars in place of the card's lines, top to bottom
const LINES = ['city', 'type', 'address', 'size', 'price', 'action']

/**
 * A property card while properties load: the card's frame, the picture a
 * property with no image shows (as in PropertyImageGallery) and grey bars
 * in place of the text, with a light passing over them. Its styles are in
 * property-skeleton.css. Hidden from screen readers: the page says it is
 * loading.
 */
export default function PropertyCardSkeleton() {
  return (
    <div className="compare-property-card property-skeleton" aria-hidden="true">
      <div className="compare-property-art property-skeleton-shimmer">
        <Building2 size={38} />
      </div>
      <div className="property-skeleton-body">
        {LINES.map((line) => (
          <span
            key={line}
            className={`property-skeleton-bar property-skeleton-shimmer is-${line}`}
          />
        ))}
      </div>
    </div>
  )
}
