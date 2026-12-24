import { useCallback, useId, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { CircleHelp } from 'lucide-react'

const VIEWPORT_MARGIN = 12
const TRIGGER_GAP = 10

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

    const { width, height } = tooltip.getBoundingClientRect()
    const availableAbove = anchor.top - VIEWPORT_MARGIN
    const availableBelow = window.innerHeight - anchor.bottom - VIEWPORT_MARGIN
    const placeAbove = availableAbove >= height + TRIGGER_GAP ||
      availableAbove >= availableBelow
    const top = placeAbove
      ? anchor.top - height - TRIGGER_GAP
      : anchor.bottom + TRIGGER_GAP
    const left = Math.min(
      Math.max(anchor.left + anchor.width / 2 - width / 2, VIEWPORT_MARGIN),
      window.innerWidth - width - VIEWPORT_MARGIN,
    )

    setPosition(current => (
      current?.top === top && current?.left === left
        ? current
        : { top, left }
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
          }}
        >
          {children}
        </div>,
        document.body,
      )}
    </div>
  )
}
