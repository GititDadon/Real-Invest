import { useEffect, useState } from 'react'
import { useReducedMotion } from 'motion/react'

export default function AnimatedNumber({
  value = 0,
  duration = 900,
  prefix = '',
  suffix = '',
  decimals = 0,
}) {
  const reduceMotion = useReducedMotion()

  const target = Number.isFinite(Number(value))
    ? Number(value)
    : 0

  const [displayValue, setDisplayValue] =
    useState(0)

  useEffect(() => {
    if (reduceMotion) return

    let frameId
    const start = performance.now()

    const animate = now => {
      const progress = Math.min(
        (now - start) / Math.max(duration, 1),
        1
      )

      const eased =
        1 - Math.pow(1 - progress, 3)

      setDisplayValue(target * eased)

      if (progress < 1) {
        frameId = requestAnimationFrame(animate)
      }
    }

    frameId = requestAnimationFrame(animate)

    return () => {
      cancelAnimationFrame(frameId)
    }
  }, [target, duration, reduceMotion])

  const formatted = new Intl.NumberFormat(
    'en-US',
    {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    }
  ).format(
    reduceMotion ? target : displayValue
  )

  return (
    <span dir="ltr">
      {prefix}
      {formatted}
      {suffix}
    </span>
  )
}