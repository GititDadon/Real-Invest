import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { CircleHelp, Loader2 } from 'lucide-react'
import { horizontalRoom } from '../../utils/popupRoom'
import { explainRent } from '../../utils/rentEstimate'

// Room kept between the panel and the screen edges
const EDGE = 8
const GAP = 8
const MAX_WIDTH = 320
// The narrowest panel under a label (align 'label')
const LABEL_MIN_WIDTH = 200
// Moving the mouse from the button to the panel does not close it
const CLOSE_DELAY_MS = 150

/**
 * A small button next to a label that explains it in a panel, like the
 * question mark next to "monthly rent". Opens on hover, keyboard focus or a
 * click (touch); closes on Escape, when the pointer or the focus leaves, or
 * on a click elsewhere. The panel is drawn in document.body, so a card never
 * cuts it, and it is kept inside the screen (also 375px wide) and off the
 * side menu (see utils/popupRoom).
 *
 * label: the button's name for screen readers; title, lines, note: the text;
 * items: lines with a small picture before each ({ icon, text }), as the
 * opportunity map's explanation;
 * searchingText: a line shown while data is looked up; icon: CircleHelp
 * unless given; className: added to the button; align: 'center' (the panel
 * centered under the button) or 'label' (narrow and taller, right under the
 * label's column: as wide as it, and at least LABEL_MIN_WIDTH).
 */
export function InfoHint({
  label,
  title,
  lines = [],
  items = [],
  note = null,
  searchingText = null,
  icon: Icon = CircleHelp,
  className = '',
  align = 'center',
}) {
  const [open, setOpen] = useState(false)
  const [position, setPosition] = useState(null)
  const buttonRef = useRef(null)
  const panelRef = useRef(null)
  const closeTimer = useRef(null)
  const panelId = useId()
  // The panel is placed again when its text changes (its height may change)
  const contentKey = [title, ...lines, ...items.map(item => item.text), note, searchingText].join('|')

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
      // 'label': under the label's column (the button's parent), as wide as it
      const column = align === 'label'
        ? button.parentElement?.getBoundingClientRect()
        : null
      const { minX, maxX } = horizontalRoom(button, viewWidth, EDGE, LABEL_MIN_WIDTH)
      const width = Math.min(
        column ? Math.max(column.width, LABEL_MIN_WIDTH) : MAX_WIDTH,
        maxX - minX
      )
      // The height is measured at the width it will have
      panel.style.width = `${width}px`
      const height = panel.offsetHeight
      const center = column
        ? column.left + column.width / 2
        : rect.left + rect.width / 2
      const visibleLeft = Math.min(
        Math.max(center - width / 2, minX),
        maxX - width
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
  }, [open, contentKey, align])

  return (
    <>
      <button
        ref={buttonRef}
        className={['rent-hint-button', className].filter(Boolean).join(' ')}
        type="button"
        aria-label={label}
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
        <Icon size={16} aria-hidden="true" />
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
          <strong className="rent-hint-title">{title}</strong>
          {lines.map(line => (
            <p key={line}>{line}</p>
          ))}
          {items.length > 0 && (
            <ul className="rent-hint-list">
              {items.map(item => (
                <li key={item.text}>
                  <span className="rent-hint-key" aria-hidden="true">{item.icon}</span>
                  {item.text}
                </li>
              ))}
            </ul>
          )}
          {searchingText && <p className="rent-hint-searching">{searchingText}</p>}
          {note && <p className="rent-hint-note">{note}</p>}
        </div>,
        document.body
      )}
    </>
  )
}

// The monthly expenses a new analysis starts with (an average amount)
export const DEFAULT_MONTHLY_EXPENSES = 450

const EXPENSES_LINES = [
  'עלויות שוטפות החלות על בעל הנכס בתקופת ההשכרה.',
  'לדוגמה: ביטוח מבנה, תחזוקה ותיקונים, דמי ניהול, ועד בית וארנונה כשאינם על השוכר.',
]

/**
 * The question mark next to "monthly expenses": what they are. With
 * showDefault (the analysis page), a line about the default amount is added,
 * only while the field holds that amount.
 */
export function ExpensesHint({ amount, showDefault = false }) {
  const isDefault = showDefault && Number(amount) === DEFAULT_MONTHLY_EXPENSES
  const lines = isDefault
    ? [
        ...EXPENSES_LINES,
        `ברירת המחדל היא ${DEFAULT_MONTHLY_EXPENSES} ₪ לחודש, לפי חישוב ממוצע. אפשר לשנות את הסכום בשדה.`,
      ]
    : EXPENSES_LINES
  return (
    <InfoHint
      label="מה הן הוצאות חודשיות?"
      title="הוצאות חודשיות"
      lines={lines}
      note="אינן כוללות החזרי משכנתה ומסים."
      align="label"
    />
  )
}

/**
 * The question mark next to "monthly rent": explains where the amount comes
 * from. source: 'estimate' | 'user' | 'saved'; amount: the rent shown ('' if empty).
 */
export function RentHint({ source, amount, estimate, searching = false, land = false }) {
  const content = explainRent({ source, amount, estimate, land })
  return (
    <InfoHint
      label="איך חושבה השכירות?"
      title={content.title}
      lines={content.lines}
      note={content.note}
      searchingText={searching ? 'מחפשים דירות דומות ביד 2…' : null}
    />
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
