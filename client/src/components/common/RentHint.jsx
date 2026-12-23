import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { CircleHelp, Loader2 } from 'lucide-react'
import { explainRent } from '../../utils/rentEstimate'

// Room kept between the panel and the screen edges
const EDGE = 8
const GAP = 8
const MAX_WIDTH = 320
// Moving the mouse from the button to the panel does not close it
const CLOSE_DELAY_MS = 150

/**
 * The question mark next to "monthly rent": explains where the amount comes
 * from. Opens on hover, keyboard focus or a click (touch); closes on Escape,
 * when the pointer or the focus leaves, or on a click elsewhere.
 * The panel is drawn in document.body, so a card never cuts it, and it is
 * kept inside the screen (also 375px wide).
 *
 * source: 'estimate' | 'user' | 'saved'; amount: the rent shown ('' if empty).
 */
export function RentHint({ source, amount, estimate, searching = false }) {
  const [open, setOpen] = useState(false)
  const [position, setPosition] = useState(null)
  const buttonRef = useRef(null)
  const panelRef = useRef(null)
  const closeTimer = useRef(null)
  const panelId = useId()
  const content = explainRent({ source, amount, estimate })
  // The panel is placed again when its text changes (its height may change)
  const contentKey = [content.title, ...content.lines, searching].join('|')

  function cancelClose() {
    clearTimeout(closeTimer.current)
  }

  function show() {
    cancelClose()
    setOpen(true)
  }

  function hideSoon(event) {
    if (event.pointerType && event.pointerType !== 'mouse') return
    cancelClose()
    closeTimer.current = setTimeout(() => setOpen(false), CLOSE_DELAY_MS)
  }

  useEffect(() => () => clearTimeout(closeTimer.current), [])

  // Escape closes only the panel (not a dialog behind it);
  // a click outside the button and the panel closes it
  useEffect(() => {
    if (!open) return undefined

    function handleKeyDown(event) {
      if (event.key !== 'Escape') return
      event.stopPropagation()
      setOpen(false)
    }
    function handlePointerDown(event) {
      if (buttonRef.current?.contains(event.target)) return
      if (panelRef.current?.contains(event.target)) return
      setOpen(false)
    }

    document.addEventListener('keydown', handleKeyDown, true)
    document.addEventListener('pointerdown', handlePointerDown, true)
    return () => {
      document.removeEventListener('keydown', handleKeyDown, true)
      document.removeEventListener('pointerdown', handlePointerDown, true)
    }
  }, [open])

  // Below the button, or above it when there is no room; never off the screen
  useLayoutEffect(() => {
    if (!open) return undefined

    function place() {
      const button = buttonRef.current
      const panel = panelRef.current
      if (!button || !panel) return

      // The part of the page on the screen. On a phone, a page wider than the
      // screen makes innerWidth larger than what is seen and moves the fixed
      // layer sideways, so the panel is measured where it is drawn and the
      // shift is taken off.
      const viewWidth = window.visualViewport?.width ?? document.documentElement.clientWidth
      const viewHeight = window.visualViewport?.height ?? window.innerHeight
      const drawn = panel.getBoundingClientRect()
      const shiftX = drawn.left - (parseFloat(panel.style.left) || 0)
      const shiftY = drawn.top - (parseFloat(panel.style.top) || 0)

      const rect = button.getBoundingClientRect()
      const width = Math.min(MAX_WIDTH, viewWidth - EDGE * 2)
      const height = panel.offsetHeight
      const visibleLeft = Math.min(
        Math.max(rect.left + rect.width / 2 - width / 2, EDGE),
        viewWidth - width - EDGE
      )
      let visibleTop = rect.bottom + GAP
      if (visibleTop + height > viewHeight - EDGE && rect.top - GAP - height >= EDGE) {
        visibleTop = rect.top - GAP - height
      }
      visibleTop = Math.max(EDGE, Math.min(visibleTop, viewHeight - height - EDGE))
      const left = Math.round(visibleLeft - shiftX)
      const top = Math.round(visibleTop - shiftY)

      setPosition(current =>
        current?.top === top && current?.left === left && current?.width === width
          ? current
          : { top, left, width }
      )
    }

    place()
    window.addEventListener('resize', place)
    window.addEventListener('scroll', place, true)
    return () => {
      window.removeEventListener('resize', place)
      window.removeEventListener('scroll', place, true)
    }
  }, [open, contentKey])

  return (
    <>
      <button
        ref={buttonRef}
        className="rent-hint-button"
        type="button"
        aria-label="איך חושבה השכירות?"
        aria-expanded={open}
        aria-describedby={open ? panelId : undefined}
        onPointerEnter={event => {
          if (event.pointerType === 'mouse') show()
        }}
        onPointerLeave={hideSoon}
        onFocus={show}
        onBlur={() => setOpen(false)}
        onClick={event => {
          event.preventDefault()
          show()
        }}
      >
        <CircleHelp size={16} aria-hidden="true" />
      </button>
      {open && createPortal(
        <div
          ref={panelRef}
          id={panelId}
          className="rent-hint-panel"
          role="tooltip"
          dir="rtl"
          style={position
            ? { top: position.top, left: position.left, width: position.width }
            : { top: 0, left: 0, width: Math.min(MAX_WIDTH, document.documentElement.clientWidth - EDGE * 2), visibility: 'hidden' }}
          onPointerEnter={cancelClose}
          onPointerLeave={hideSoon}
        >
          <strong className="rent-hint-title">{content.title}</strong>
          {content.lines.map(line => (
            <p key={line}>{line}</p>
          ))}
          {searching && <p className="rent-hint-searching">מחפשים דירות דומות ביד 2…</p>}
          {content.note && <p className="rent-hint-note">{content.note}</p>}
        </div>,
        document.body
      )}
    </>
  )
}

/**
 * Under the rent field: "searching…" while Yad2 is looked up, and the
 * estimate with a button to use it when the field holds another amount
 * (left out with showEstimate={false}).
 */
export function RentSuggestion({
  source,
  amount,
  estimate,
  searching = false,
  showSearching = false,
  showEstimate = true,
  onUse,
}) {
  const differs = showEstimate && source !== 'estimate' && estimate &&
    (amount === '' || Number(amount) !== estimate.amount)

  if (!(showSearching && searching) && !differs) return null

  return (
    <div className="rent-suggestion" aria-live="polite">
      {showSearching && searching && (
        <span className="rent-suggestion-searching">
          <Loader2 className="animate-spin" size={13} aria-hidden="true" />
          מחפשים דירות דומות ביד 2…
        </span>
      )}
      {differs && (
        <span className="rent-suggestion-value">
          הערכה: {estimate.amount.toLocaleString('he-IL')} ₪
          <button type="button" onClick={onUse}>שימוש בערך הזה</button>
        </span>
      )}
    </div>
  )
}
