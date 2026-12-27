// The grey bars of the Deal Analyzer: on the page while it loads, and on
// the page with no property chosen (lighter, with a softer light: the
// analysis-placeholder-loading class in analysis.css)

const shimmer = extra => `analysis-loading-bar analysis-loading-shimmer ${extra}`

/** The property card's bars: its picture, title, place and price. */
export function PropertySkeleton() {
  return (
    <>
      <div className="analysis-loading-property-image analysis-loading-shimmer" />
      <div className="analysis-property-info">
        <span className={shimmer('analysis-loading-bar-title')} />
        <span className={shimmer('analysis-loading-bar-location')} />
        <span className={shimmer('analysis-loading-bar-price')} />
      </div>
    </>
  )
}

/** The deal card: a heading, a line and four fields. */
export function DealSkeleton({ className = '', ...props }) {
  return (
    <div className={['analysis-card', className].filter(Boolean).join(' ')} {...props}>
      <span className={shimmer('analysis-loading-bar-heading')} />
      <span className={shimmer('analysis-loading-bar-copy')} />
      {[0, 1, 2, 3].map(index => (
        <div className="analysis-loading-field" key={index}>
          <span className={shimmer('analysis-loading-bar-label')} />
          <span className="analysis-loading-input analysis-loading-shimmer" />
        </div>
      ))}
    </div>
  )
}

/** The results column: the four metrics and two chart cards. */
export function ResultsSkeleton({ className = '', ...props }) {
  return (
    <div className={['analysis-col-out', className].filter(Boolean).join(' ')} {...props}>
      <div className="analysis-metrics">
        {[0, 1, 2, 3].map(index => (
          <div className="analysis-metric" key={index}>
            <span className={shimmer('analysis-loading-bar-small')} />
            <span className={shimmer('analysis-loading-bar-value')} />
          </div>
        ))}
      </div>
      {[0, 1].map(index => (
        <div className="analysis-card" key={index}>
          <span className={shimmer('analysis-loading-bar-heading')} />
          <span className="analysis-loading-chart analysis-loading-shimmer" />
        </div>
      ))}
    </div>
  )
}
