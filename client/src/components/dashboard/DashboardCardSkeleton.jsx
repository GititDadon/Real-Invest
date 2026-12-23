import { Building2 } from 'lucide-react'
import '../../styles/property-skeleton.css'

const BAR = 'property-skeleton-bar property-skeleton-shimmer'

/**
 * A dashboard property card while properties load: the card's frame, the
 * picture area with a building and grey bars in place of the card's lines,
 * with the light that passes over the loading cards of the property pool
 * (property-skeleton.css). Hidden from screen readers: the page says it is
 * loading.
 */
export default function DashboardCardSkeleton() {
  return (
    <div className="rd-card rd-skeleton" aria-hidden="true">
      <div className="rd-photo rd-skeleton-photo property-skeleton-shimmer">
        <Building2 size={38} />
      </div>
      <div className="rd-info">
        <span className={BAR + ' rd-skeleton-title'} />
        <span className={BAR + ' rd-skeleton-area'} />
        <span className={BAR + ' rd-skeleton-price'} />
        <div className="rd-skeleton-pair rd-skeleton-facts">
          <span className={BAR} />
          <span className={BAR} />
          <span className={BAR} />
        </div>
        <span className={BAR + ' rd-skeleton-rent'} />
        <div className="rd-skeleton-pair rd-skeleton-values">
          <span className={BAR} />
          <span className={BAR} />
        </div>
        <span className={BAR + ' rd-skeleton-action'} />
      </div>
    </div>
  )
}
