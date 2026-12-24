import { useEffect, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, Maximize2, X } from 'lucide-react'

const SWIPE_THRESHOLD = 40
// Shown when the listing has no photo that loads
const ILLUSTRATION = '/realvest-dashboard/hero-reference.jpg'

/**
 * A sideways drag flips the image, with the mouse or a finger: the image
 * follows the pointer, and past SWIPE_THRESHOLD px the next one comes in.
 * RTL: dragging right brings the next image. Vertical moves still scroll the
 * page (touch-action: pan-y in the CSS).
 */
function useDragToFlip(imageRef, enabled, onFlip) {
  const [dragging, setDragging] = useState(false)
  const stop = useRef(null)
  useEffect(() => () => stop.current?.(), [])

  function onPointerDown(event) {
    if (!enabled || event.button !== 0) return
    const start = event.clientX
    let offset = 0
    setDragging(true)

    function move(moveEvent) {
      offset = moveEvent.clientX - start
      const image = imageRef.current
      if (!image) return
      image.style.transform = `translateX(${offset}px)`
      image.style.opacity = String(1 - Math.min(Math.abs(offset) / 700, 0.35))
    }
    function up() {
      const flip = Math.abs(offset) >= SWIPE_THRESHOLD
      stop.current()
      if (flip) onFlip(offset > 0 ? 1 : -1)
    }
    function cancel() {
      stop.current()
    }
    stop.current = () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', cancel)
      stop.current = null
      setDragging(false)
      const image = imageRef.current
      if (image) {
        image.style.transform = ''
        image.style.opacity = ''
      }
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', cancel)
  }

  return { dragging, onPointerDown }
}

/**
 * The photos on a dashboard card, browsed as in the deal analysis: arrows,
 * the keyboard's arrow keys or a sideways drag flip them, and the counter
 * says where you are. Without hover only the card's own buttons (children:
 * the save button, the "removed" badge) show; the arrows, the counter and the
 * expand button appear on hover or focus, and always on touch screens. Only
 * the expand button opens the photos full size, browsed the same way; Esc,
 * the close button or a click outside the photo closes them, and the card
 * then shows the photo last viewed. Photos that fail to load are skipped;
 * with none, an illustration shows, as before.
 */
export default function DashboardCardGallery({
  images = [],
  title,
  removed = false,
  children,
}) {
  const [failed, setFailed] = useState(() => new Set())
  const [index, setIndex] = useState(0)
  // The direction of the last flip, for the image's slide in
  const [step, setStep] = useState(0)
  const [viewerOpen, setViewerOpen] = useState(false)
  // The neighbouring photos load once the gallery is hovered or focused
  const [warm, setWarm] = useState(false)
  const viewer = useRef(null)
  const stage = useRef(null)
  const cardImage = useRef(null)
  const viewerImage = useRef(null)

  const available = images.filter((src) => !failed.has(src))
  const count = available.length
  const many = count > 1
  const current = count ? index % count : 0
  const illustration = count === 0
  const src = illustration ? ILLUSTRATION : available[current]
  const alt = illustration
    ? 'תמונת המחשה'
    : 'תמונת הנכס · ' + title + (many ? `, ${current + 1} מתוך ${count}` : '')
  const slideClass =
    step > 0 ? ' rd-slide-from-next' : step < 0 ? ' rd-slide-from-prev' : ''
  const nextSrc = warm && many ? available[(current + 1) % count] : null
  const prevSrc = warm && many ? available[(current - 1 + count) % count] : null

  // Flipping feels instant when the neighbours are already loaded
  useEffect(() => {
    ;[nextSrc, prevSrc].filter(Boolean).forEach((url) => {
      new Image().src = url
    })
  }, [nextSrc, prevSrc])

  // Opened once its content is in place, so the close button gets the focus
  useEffect(() => {
    if (viewerOpen && !viewer.current.open) viewer.current.showModal()
  }, [viewerOpen])

  function go(direction) {
    if (!many) return
    setStep(direction)
    setIndex((current + direction + count) % count)
  }

  function markFailed(url) {
    if (!illustration) setFailed((previous) => new Set(previous).add(url))
  }

  // RTL: the left arrow key moves forward, the right one back. Also reached
  // from the full-size view, which is inside the gallery.
  function handleKeyDown(event) {
    if (event.key === 'ArrowLeft') {
      event.preventDefault()
      go(1)
    } else if (event.key === 'ArrowRight') {
      event.preventDefault()
      go(-1)
    }
  }

  function openViewer() {
    setStep(0)
    setViewerOpen(true)
  }

  function closeViewer() {
    viewer.current?.close()
  }

  const cardDrag = useDragToFlip(cardImage, many, go)
  const viewerDrag = useDragToFlip(viewerImage, many, go)

  return (
    <div
      className={
        'rd-photo rd-gallery' +
        (removed ? ' has-removed' : '') +
        (cardDrag.dragging ? ' is-dragging' : '')
      }
      role="group"
      aria-roledescription="גלריית תמונות"
      aria-label={'תמונות הנכס · ' + title}
      tabIndex={many ? 0 : undefined}
      onKeyDown={handleKeyDown}
      onPointerEnter={() => setWarm(true)}
      onFocus={() => setWarm(true)}
    >
      <div
        className={'rd-gallery-slide' + (many ? ' is-draggable' : '')}
        onPointerDown={cardDrag.onPointerDown}
      >
        <img className="rd-photo-fill" src={src} alt="" loading="lazy" />
        <img
          key={src}
          ref={cardImage}
          className={'rd-gallery-image' + slideClass}
          src={src}
          alt={alt}
          loading="lazy"
          decoding="async"
          draggable="false"
          onError={() => markFailed(src)}
        />
      </div>
      {illustration && <small>תמונת המחשה</small>}
      {children}
      {many && (
        <>
          <button
            className="rd-gallery-arrow is-prev"
            type="button"
            aria-label="התמונה הקודמת"
            onClick={() => go(-1)}
          >
            <ChevronRight size={20} aria-hidden="true" />
          </button>
          <button
            className="rd-gallery-arrow is-next"
            type="button"
            aria-label="התמונה הבאה"
            onClick={() => go(1)}
          >
            <ChevronLeft size={20} aria-hidden="true" />
          </button>
          <span className="rd-gallery-count" aria-live="polite">
            {current + 1}/{count}
          </span>
        </>
      )}
      <button
        className="rd-gallery-expand"
        type="button"
        aria-label={'הגדלת תמונה · ' + title}
        title="הגדלת תמונה"
        onClick={openViewer}
      >
        <Maximize2 size={18} aria-hidden="true" />
      </button>

      <dialog
        ref={viewer}
        className={
          'rd-gallery-viewer' + (viewerDrag.dragging ? ' is-dragging' : '')
        }
        aria-label={'תמונות הנכס · ' + title}
        onClose={() => setViewerOpen(false)}
        onMouseDown={(event) => {
          if (event.target === viewer.current || event.target === stage.current)
            closeViewer()
        }}
      >
        {viewerOpen && (
          <div className="rd-viewer-stage" ref={stage}>
            <button
              className="rd-viewer-close"
              type="button"
              aria-label="סגירת הגדלת התמונה"
              onClick={closeViewer}
            >
              <X size={24} aria-hidden="true" />
            </button>
            <img
              key={src}
              ref={viewerImage}
              className={
                'rd-viewer-image' + slideClass + (many ? ' is-draggable' : '')
              }
              src={src}
              alt={alt}
              decoding="async"
              draggable="false"
              onPointerDown={viewerDrag.onPointerDown}
              onError={() => markFailed(src)}
            />
            {many && (
              <>
                <button
                  className="rd-viewer-arrow is-prev"
                  type="button"
                  aria-label="התמונה הקודמת"
                  onClick={() => go(-1)}
                >
                  <ChevronRight size={28} aria-hidden="true" />
                </button>
                <button
                  className="rd-viewer-arrow is-next"
                  type="button"
                  aria-label="התמונה הבאה"
                  onClick={() => go(1)}
                >
                  <ChevronLeft size={28} aria-hidden="true" />
                </button>
                <span className="rd-viewer-count" aria-live="polite">
                  {current + 1}/{count}
                </span>
              </>
            )}
          </div>
        )}
      </dialog>
    </div>
  )
}
