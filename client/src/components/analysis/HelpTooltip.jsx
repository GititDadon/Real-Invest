import { useCallback, useId, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { CircleHelp } from 'lucide-react'
import { horizontalRoom } from '../../utils/popupRoom'

const VIEWPORT_MARGIN = 12
const TRIGGER_GAP = 10
// Less room than this beside the side menu: the box uses the whole screen
const MIN_ROOM = 200

export default function HelpTooltip({
  label,
  children,
  className = 'analysis-metric-tooltip',
  boxClassName = 'analysis-metric-tooltip-box',
}) {
  const tooltipId = useId()
  const triggerRef = useRef(null)
  const tooltipRef = useRef(null)
  const [isOpen, setIsOpen] = useState(false)
  const [position, setPosition] = useState(null)

  const updatePosition = useCallback(() => {
    const trigger = triggerRef.current
    const tooltip = tooltipRef.current
    if (!trigger || !tooltip) return

    const anchor = trigger.getBoundingClientRect()
    if (anchor.bottom < 0 || anchor.top > window.innerHeight) {
      setIsOpen(false)
      return
    }

    // Kept off the side menu: no wider than the room beside it (a narrower
    // box grows taller, and the observer below places it again)
    const { minX, maxX } = horizontalRoom(
      trigger,
      window.innerWidth,
      VIEWPORT_MARGIN,
      MIN_ROOM,
    )
    const maxWidth = Math.round(maxX - minX)
    const box = tooltip.getBoundingClientRect()
    const width = Math.min(box.width, maxWidth)
    const { height } = box
    const availableAbove = anchor.top - VIEWPORT_MARGIN
    const availableBelow = window.innerHeight - anchor.bottom - VIEWPORT_MARGIN
    const placeAbove = availableAbove >= height + TRIGGER_GAP ||
      availableAbove >= availableBelow
    const top = placeAbove
      ? anchor.top - height - TRIGGER_GAP
      : anchor.bottom + TRIGGER_GAP
    const left = Math.min(
      Math.max(anchor.left + anchor.width / 2 - width / 2, minX),
      maxX - width,
    )

    setPosition(current => (
      current?.top === top && current?.left === left &&
        current?.maxWidth === maxWidth
        ? current
        : { top, left, maxWidth }
    ))
  }, [])

  useLayoutEffect(() => {
    if (!isOpen) return undefined

    updatePosition()
    window.addEventListener('resize', updatePosition)
    window.addEventListener('scroll', updatePosition, true)
    const observer = new ResizeObserver(updatePosition)
    if (tooltipRef.current) observer.observe(tooltipRef.current)
    return () => {
      window.removeEventListener('resize', updatePosition)
      window.removeEventListener('scroll', updatePosition, true)
      observer.disconnect()
    }
  }, [isOpen, updatePosition])

  return (
    <div
      className={className}
      onPointerEnter={() => setIsOpen(true)}
      onPointerLeave={() => {
        if (document.activeElement !== triggerRef.current) setIsOpen(false)
      }}
      onFocusCapture={() => setIsOpen(true)}
      onBlurCapture={() => setIsOpen(false)}
    >
      <button
        ref={triggerRef}
        type="button"
        className="analysis-metric-tooltip-trigger"
        aria-label={label}
        aria-describedby={tooltipId}
      >
        <CircleHelp size={15} aria-hidden="true" />
      </button>
      {createPortal(
        <div
          ref={tooltipRef}
          className={`${boxClassName}${isOpen && position ? ' is-visible' : ''}`}
          id={tooltipId}
          role="tooltip"
          style={{
            top: position?.top ?? 0,
            left: position?.left ?? 0,
            // Also within the stylesheet's limit (100vw - 32px)
            maxWidth: position
              ? `min(${position.maxWidth}px, 100vw - 32px)`
              : undefined,
          }}
        >
          {children}
        </div>,
        document.body,
      )}
    </div>
  )
}
