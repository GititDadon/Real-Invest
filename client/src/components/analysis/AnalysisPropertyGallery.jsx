import { useEffect, useRef, useState } from 'react'
import { Bookmark, Building2, ChevronLeft, ChevronRight, Loader2, Maximize2, X } from 'lucide-react'

const SWIPE_THRESHOLD = 40
// More photos than this: no dots (as on the property cards)
const MAX_DOTS = 10

export default function AnalysisPropertyGallery({
  property,
  isSaved,
  isPending,
  onToggleSaved,
}) {
  const [failed, setFailed] = useState(() => new Set())
  const [index, setIndex] = useState(0)
  const [isExpanded, setIsExpanded] = useState(false)
  const touchStartX = useRef(null)
  const expandButtonRef = useRef(null)
  const closeButtonRef = useRef(null)

  const images = [...new Set([
    ...(property.images || []),
    property.imageUrl,
  ].filter(Boolean))]
  const available = images.filter(src => !failed.has(src))
  const count = available.length
  const current = count ? index % count : 0
  const src = available[current]
  const city = property.city || property.title || 'הנכס'

  useEffect(() => {
    setIndex(0)
    setFailed(new Set())
  }, [property._id])

  useEffect(() => {
    if (!isExpanded) return undefined

    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    closeButtonRef.current?.focus()

    function handleKeyDown(event) {
      if (event.key === 'Escape') setIsExpanded(false)
      if (event.key === 'ArrowLeft') go(1)
      if (event.key === 'ArrowRight') go(-1)
    }

    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.body.style.overflow = previousOverflow
      document.removeEventListener('keydown', handleKeyDown)
      expandButtonRef.current?.focus()
    }
  }, [isExpanded, count])

  function go(step) {
    if (count < 2) return
    setIndex(currentIndex => (currentIndex + step + count) % count)
  }

  function handleTouchStart(event) {
    touchStartX.current = event.touches[0].clientX
  }

  function handleTouchEnd(event) {
    if (touchStartX.current === null) return
    const delta = event.changedTouches[0].clientX - touchStartX.current
    touchStartX.current = null
    if (Math.abs(delta) >= SWIPE_THRESHOLD) go(delta > 0 ? 1 : -1)
  }

  function handleImageError() {
    setFailed(previous => new Set(previous).add(src))
    if (count <= 1) setIsExpanded(false)
  }

  function renderGalleryControls(expanded = false) {
    return (
      <>
        {count > 1 && (
          <>
            <button
              className="analysis-gallery-arrow is-prev"
              type="button"
              aria-label="התמונה הקודמת"
              onClick={() => go(-1)}
            >
              <ChevronRight size={28} strokeWidth={expanded ? 2 : 2.25} aria-hidden="true" />
            </button>
            <button
              className="analysis-gallery-arrow is-next"
              type="button"
              aria-label="התמונה הבאה"
              onClick={() => go(1)}
            >
              <ChevronLeft size={28} strokeWidth={expanded ? 2 : 2.25} aria-hidden="true" />
            </button>
            <span className="analysis-gallery-counter" aria-live="polite">
              {current + 1}/{count}
            </span>
          </>
        )}
      </>
    )
  }

  return (
    <>
      <div
        className="analysis-property-image analysis-gallery"
        role="group"
        aria-roledescription="גלריית תמונות"
        aria-label={`תמונות הנכס ${city}`}
        tabIndex={count > 1 ? 0 : undefined}
        onKeyDown={event => {
          if (event.key === 'ArrowLeft') {
            event.preventDefault()
            go(1)
          } else if (event.key === 'ArrowRight') {
            event.preventDefault()
            go(-1)
          }
        }}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
      >
        {src ? (
          <img
            key={src}
            src={src}
            alt={`תמונת הנכס ${city}${count > 1 ? `, ${current + 1} מתוך ${count}` : ''}`}
            loading="lazy"
            decoding="async"
            draggable="false"
            onError={handleImageError}
          />
        ) : (
          <div className="analysis-property-placeholder">
            <Building2 size={42} aria-hidden="true" />
          </div>
        )}

        {onToggleSaved && (
          <button
            className="analysis-gallery-save"
            type="button"
            disabled={isPending}
            aria-pressed={isSaved}
            aria-busy={isPending}
            aria-label={
              (isSaved ? 'הסרה מהנכסים השמורים · ' : 'שמירת נכס · ') +
              city
            }
            title={isSaved ? 'הסרה מהנכסים השמורים' : 'שמירת נכס'}
            onClick={() => onToggleSaved(property._id)}
          >
            {isPending
              ? <Loader2 className="animate-spin" size={23} aria-hidden="true" />
              : <Bookmark size={23} fill={isSaved ? 'currentColor' : 'none'} aria-hidden="true" />}
          </button>
        )}
        {renderGalleryControls()}
        {count > 1 && count <= MAX_DOTS && (
          <div className="analysis-gallery-dots" aria-hidden="true">
            {available.map((url, dotIndex) => (
              <span
                key={url}
                className={dotIndex === current ? 'is-active' : ''}
              />
            ))}
          </div>
        )}
        {src && (
          <button
            ref={expandButtonRef}
            className="analysis-gallery-expand"
            type="button"
            aria-label="הגדלת תמונת הנכס"
            onClick={() => setIsExpanded(true)}
          >
            <Maximize2 size={20} aria-hidden="true" />
          </button>
        )}
      </div>

      {isExpanded && src && (
        <div
          className="analysis-gallery-modal"
          onMouseDown={event => {
            if (event.target === event.currentTarget) setIsExpanded(false)
          }}
        >
          <div
            className="analysis-gallery-modal-content"
            role="dialog"
            aria-modal="true"
            aria-label={`תמונות הנכס ${city}`}
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
          >
            <button
              ref={closeButtonRef}
              className="analysis-gallery-close"
              type="button"
              aria-label="סגירת הגדלת התמונה"
              onClick={() => setIsExpanded(false)}
            >
              <X size={24} aria-hidden="true" />
            </button>
            <img
              key={src}
              src={src}
              alt={`תמונת הנכס ${city}${count > 1 ? `, ${current + 1} מתוך ${count}` : ''}`}
              onError={handleImageError}
            />
            {renderGalleryControls(true)}
          </div>
        </div>
      )}
    </>
  )
}
