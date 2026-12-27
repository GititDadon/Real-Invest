import { useEffect, useRef, useState } from 'react'
import { Building2, ChevronLeft, ChevronRight, Maximize2, X } from 'lucide-react'
import '../../styles/skeleton.css'

const SWIPE_THRESHOLD = 40
const MAX_DOTS = 10

/**
 * Image carousel for a single property: browses only that property's images.
 * Arrows fade in on hover/focus (always visible on touch screens),
 * and touch users can swipe. Only the expand button opens the images
 * full size, starting from the image on the card and browsed the same
 * way; on closing, the card still shows the image it showed before.
 * showLoading: until the image on the card loads, it stays hidden and a
 * light passes over its frame.
 */
export default function PropertyImageGallery({
  images = [],
  city,
  onViewerClose,
  showLoading = false,
}) {
  const [failed, setFailed] = useState(() => new Set())
  const [loaded, setLoaded] = useState(() => new Set())
  const [index, setIndex] = useState(0)
  // The image in the full-size viewer, or null while it is closed
  const [viewerIndex, setViewerIndex] = useState(null)
  const touchStartX = useRef(null)
  const viewerRef = useRef(null)

  const available = images.filter(src => !failed.has(src))
  const count = available.length
  const current = count ? index % count : 0
  const src = available[current]
  const viewerOpen = viewerIndex !== null
  const viewerCurrent = count ? (viewerIndex ?? 0) % count : 0
  const viewerSrc = available[viewerCurrent]
  // Arrows, keys and swipes move the viewer while it is open, otherwise the card
  const shown = viewerOpen ? viewerCurrent : current
  const nextSrc = count > 1 ? available[(shown + 1) % count] : null
  const prevSrc = count > 1 ? available[(shown - 1 + count) % count] : null
  const positionOf = at => (count > 1 ? `, ${at + 1} מתוך ${count}` : '')
  const loading = showLoading && Boolean(src) && !loaded.has(src)

  // Warm the cache for the neighbouring images so flipping feels instant
  useEffect(() => {
    [nextSrc, prevSrc].filter(Boolean).forEach(url => {
      const image = new Image()
      image.src = url
    })
  }, [nextSrc, prevSrc])

  function go(step) {
    if (count < 2) return
    const next = (shown + step + count) % count
    if (viewerOpen) setViewerIndex(next)
    else setIndex(next)
  }

  function markFailed(url) {
    setFailed(previous => new Set(previous).add(url))
  }

  function markLoaded(url) {
    setLoaded(previous => previous.has(url) ? previous : new Set(previous).add(url))
  }

  function handleKeyDown(event) {
    // RTL: left arrow moves forward, right arrow moves back
    if (event.key === 'ArrowLeft') {
      event.preventDefault()
      go(1)
    } else if (event.key === 'ArrowRight') {
      event.preventDefault()
      go(-1)
    }
  }

  function handleTouchStart(event) {
    touchStartX.current = event.touches[0].clientX
  }

  function handleTouchEnd(event) {
    if (touchStartX.current === null) return
    const delta = event.changedTouches[0].clientX - touchStartX.current
    touchStartX.current = null
    if (Math.abs(delta) < SWIPE_THRESHOLD) return
    // RTL: swiping right reveals the next image
    go(delta > 0 ? 1 : -1)
  }

  function openViewer() {
    setViewerIndex(current)
    viewerRef.current?.showModal()
  }

  function closeViewer() {
    viewerRef.current?.close()
  }

  if (!src) {
    return (
      <div className="compare-property-art">
        <Building2 size={38} aria-hidden="true" />
      </div>
    )
  }

  return (
    <>
      <div
        className={`compare-property-art compare-gallery${loading ? ' skeleton-shimmer' : ''}`}
        role="group"
        aria-busy={loading || undefined}
        aria-roledescription="גלריית תמונות"
        aria-label={`תמונות הנכס ב${city}`}
        tabIndex={count > 1 ? 0 : undefined}
        onKeyDown={handleKeyDown}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
      >
        <img
          key={src}
          src={src}
          alt={`תמונת הנכס ב${city}${positionOf(current)}`}
          className={loading ? 'is-loading' : undefined}
          loading={current === 0 ? 'lazy' : 'eager'}
          decoding="async"
          draggable="false"
          onLoad={() => markLoaded(src)}
          onError={() => markFailed(src)}
        />

        <button
          className="compare-gallery-expand"
          type="button"
          aria-label={`הגדלת תמונה · ${city}`}
          title="הגדלת תמונה"
          onClick={openViewer}
        >
          <Maximize2 size={20} aria-hidden="true" />
        </button>

        {count > 1 && (
          <>
            <button
              className="compare-gallery-arrow is-prev"
              type="button"
              aria-label="התמונה הקודמת"
              onClick={() => go(-1)}
            >
              <ChevronRight size={28} strokeWidth={2.25} aria-hidden="true" />
            </button>
            <button
              className="compare-gallery-arrow is-next"
              type="button"
              aria-label="התמונה הבאה"
              onClick={() => go(1)}
            >
              <ChevronLeft size={28} strokeWidth={2.25} aria-hidden="true" />
            </button>

            <span className="compare-gallery-counter financial-number" aria-hidden="true">
              {current + 1}/{count}
            </span>

            {count <= MAX_DOTS && (
              <div className="compare-gallery-dots" aria-hidden="true">
                {available.map((url, dotIndex) => (
                  <span
                    key={url}
                    className={dotIndex === current ? 'is-active' : ''}
                  />
                ))}
              </div>
            )}
          </>
        )}
      </div>

      {/* Full-size viewer: Esc, the close button or a click on the backdrop closes it */}
      <dialog
        ref={viewerRef}
        className="compare-viewer"
        aria-label={`תמונות הנכס ב${city}`}
        onKeyDown={handleKeyDown}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        onClick={event => {
          if (event.target === viewerRef.current) closeViewer()
        }}
        onClose={() => {
          setViewerIndex(null)
          onViewerClose?.()
        }}
      >
        {viewerOpen && viewerSrc && (
          <>
            <img
              key={viewerSrc}
              src={viewerSrc}
              alt={`תמונת הנכס ב${city}${positionOf(viewerCurrent)}`}
              decoding="async"
              draggable="false"
              onError={() => markFailed(viewerSrc)}
            />

            <button
              className="compare-viewer-close"
              type="button"
              aria-label="סגירת תמונה"
              onClick={closeViewer}
            >
              <X size={20} aria-hidden="true" />
            </button>

            {count > 1 && (
              <>
                <span className="compare-viewer-counter financial-number" aria-hidden="true">
                  {viewerCurrent + 1} / {count}
                </span>
                <button
                  className="compare-viewer-arrow is-prev"
                  type="button"
                  aria-label="התמונה הקודמת"
                  onClick={() => go(-1)}
                >
                  <ChevronRight size={24} aria-hidden="true" />
                </button>
                <button
                  className="compare-viewer-arrow is-next"
                  type="button"
                  aria-label="התמונה הבאה"
                  onClick={() => go(1)}
                >
                  <ChevronLeft size={24} aria-hidden="true" />
                </button>
              </>
            )}
          </>
        )}
      </dialog>
    </>
  )
}
