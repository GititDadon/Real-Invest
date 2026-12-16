import { useEffect, useRef, useState } from 'react'
import { Building2, ChevronLeft, ChevronRight } from 'lucide-react'

const SWIPE_THRESHOLD = 40
const MAX_DOTS = 10

/**
 * Image carousel for a single property: browses only that property's images.
 * Arrows fade in on hover/focus (always visible on touch screens),
 * and touch users can swipe.
 */
export default function PropertyImageGallery({ images = [], city }) {
  const [failed, setFailed] = useState(() => new Set())
  const [index, setIndex] = useState(0)
  const touchStartX = useRef(null)

  const available = images.filter(src => !failed.has(src))
  const count = available.length
  const current = count ? index % count : 0
  const src = available[current]
  const nextSrc = count > 1 ? available[(current + 1) % count] : null
  const prevSrc = count > 1 ? available[(current - 1 + count) % count] : null

  // Warm the cache for the neighbouring images so flipping feels instant
  useEffect(() => {
    [nextSrc, prevSrc].filter(Boolean).forEach(url => {
      const image = new Image()
      image.src = url
    })
  }, [nextSrc, prevSrc])

  function go(step) {
    if (count < 2) return
    setIndex((current + step + count) % count)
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

  if (!src) {
    return (
      <div className="compare-property-art">
        <Building2 size={38} aria-hidden="true" />
      </div>
    )
  }

  return (
    <div
      className="compare-property-art compare-gallery"
      role="group"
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
        alt={`תמונת הנכס ב${city}${count > 1 ? `, ${current + 1} מתוך ${count}` : ''}`}
        loading={current === 0 ? 'lazy' : 'eager'}
        decoding="async"
        draggable="false"
        onError={() => setFailed(previous => new Set(previous).add(src))}
      />

      {count > 1 && (
        <>
          <button
            className="compare-gallery-arrow is-prev"
            type="button"
            aria-label="התמונה הקודמת"
            onClick={() => go(-1)}
          >
            <ChevronRight size={18} aria-hidden="true" />
          </button>
          <button
            className="compare-gallery-arrow is-next"
            type="button"
            aria-label="התמונה הבאה"
            onClick={() => go(1)}
          >
            <ChevronLeft size={18} aria-hidden="true" />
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
  )
}
