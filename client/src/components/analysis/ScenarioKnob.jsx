import { useEffect, useRef, useState } from 'react'

// A knob of fine ticks on a 270° arc, from the bottom right clockwise.
// The ticks between the base value and the current value are lit.
const TICKS = 41
const ARC = 270
const START = 45

const clamp = (value, min, max) => Math.min(max, Math.max(min, value))
const tickPoint = (angle, radius) => ({
  x: 60 + Math.cos(angle) * radius,
  y: 60 + Math.sin(angle) * radius,
})

export default function ScenarioKnob({
  id,
  label,
  value,
  base = 0,
  min,
  max,
  step,
  text,
  lowLabel,
  highLabel,
  disabled = false,
  onChange,
}) {
  const knobRef = useRef(null)
  const [dragging, setDragging] = useState(false)
  const range = max - min || 1

  // Steps count from the base value, so the knob can always return to it
  function set(raw) {
    const snapped = base + Math.round((raw - base) / step) * step
    const next = clamp(+snapped.toFixed(4), min, max)
    if (next !== value) onChange(next)
  }

  // The angle around the centre sets the value
  function fromPointer(event) {
    const rect = knobRef.current.getBoundingClientRect()
    const angle = Math.atan2(
      event.clientY - rect.top - rect.height / 2,
      event.clientX - rect.left - rect.width / 2,
    ) * 180 / Math.PI
    let share = (((START - angle) % 360) + 360) % 360 / ARC
    if (share > 1) share = share < 1 + START / ARC ? 1 : 0
    set(min + share * range)
  }

  // The mouse wheel turns the knob (React's wheel handler cannot stop the page scrolling)
  const latest = useRef(null)
  useEffect(() => {
    latest.current = { set, value, step, disabled }
  })
  useEffect(() => {
    const knob = knobRef.current
    if (!knob) return undefined
    const handleWheel = event => {
      const current = latest.current
      if (!current || current.disabled) return
      event.preventDefault()
      current.set(current.value + (event.deltaY < 0 ? 1 : -1) * current.step)
    }
    knob.addEventListener('wheel', handleWheel, { passive: false })
    return () => knob.removeEventListener('wheel', handleWheel)
  }, [])

  function handleKeyDown(event) {
    const steps = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1, PageUp: 5, PageDown: -5 }[event.key]
    if (steps) set(value + steps * step)
    else if (event.key === 'Home') set(min)
    else if (event.key === 'End') set(max)
    else return
    event.preventDefault()
  }

  const share = clamp((value - min) / range, 0, 1)
  const baseShare = clamp((base - min) / range, 0, 1)
  const on = Math.round(share * (TICKS - 1))
  const baseIndex = Math.round(baseShare * (TICKS - 1))
  const changed = Math.abs(value - base) > 1e-9
  const dotAngle = (START - share * ARC) * Math.PI / 180
  const dot = tickPoint(dotAngle, 58)

  return (
    <div className={`analysis-knob-tile${changed ? ' is-changed' : ''}${disabled ? ' is-disabled' : ''}`}>
      <span className="analysis-knob-label" id={`${id}-label`}>{label}</span>
      <div
        ref={knobRef}
        className={`analysis-knob${dragging ? ' is-dragging' : ''}`}
        role="slider"
        tabIndex={disabled ? -1 : 0}
        aria-labelledby={`${id}-label`}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={value}
        aria-valuetext={text}
        aria-disabled={disabled || undefined}
        onKeyDown={disabled ? undefined : handleKeyDown}
        onPointerDown={disabled ? undefined : event => {
          event.currentTarget.setPointerCapture(event.pointerId)
          setDragging(true)
          fromPointer(event)
        }}
        onPointerMove={event => {
          if (dragging && event.currentTarget.hasPointerCapture(event.pointerId)) fromPointer(event)
        }}
        onPointerUp={() => setDragging(false)}
        onPointerCancel={() => setDragging(false)}
      >
        <svg viewBox="0 0 120 120" aria-hidden="true">
          {Array.from({ length: TICKS }, (_, index) => {
            const angle = (START - (index / (TICKS - 1)) * ARC) * Math.PI / 180
            const long = index % 10 === 0 || index === baseIndex
            const from = tickPoint(angle, long ? 41 : 45)
            const to = tickPoint(angle, 52)
            const lit = changed && on !== baseIndex
              && index >= Math.min(baseIndex, on) && index <= Math.max(baseIndex, on)
            const className = [lit && 'is-on', index === on && 'is-current'].filter(Boolean).join(' ')
            return (
              <line
                key={index}
                className={className || undefined}
                x1={from.x}
                y1={from.y}
                x2={to.x}
                y2={to.y}
              />
            )
          })}
          <circle className="analysis-knob-dot" cx={dot.x} cy={dot.y} r="3.2" />
        </svg>
        <strong className={`financial-number${text.length > 7 ? ' is-long' : ''}`} dir="ltr">
          {text}
        </strong>
      </div>
      <span className="analysis-knob-limits" aria-hidden="true">
        <span>{lowLabel}</span>
        <span>{highLabel}</span>
      </span>
    </div>
  )
}
