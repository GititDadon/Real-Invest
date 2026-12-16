import { useEffect } from 'react'

/**
 * Sets `data-revealed` on every `[data-reveal]` element inside `containerRef`
 * the first time it scrolls into view. Re-scans whenever `rescanKey` changes,
 * so newly mounted sections/cards are picked up too.
 */
export default function useRevealOnScroll(containerRef, rescanKey) {
  useEffect(() => {
    const container = containerRef.current
    if (!container) return undefined

    const targets = [
      ...container.querySelectorAll('[data-reveal]:not([data-revealed])'),
    ]
    const reduceMotion = window.matchMedia?.(
      '(prefers-reduced-motion: reduce)'
    ).matches

    if (reduceMotion || typeof IntersectionObserver === 'undefined') {
      targets.forEach(element => (element.dataset.revealed = 'true'))
      container.dataset.revealReady = 'true'
      return undefined
    }

    const observer = new IntersectionObserver(
      entries => {
        entries.forEach(entry => {
          if (!entry.isIntersecting) return
          entry.target.dataset.revealed = 'true'
          observer.unobserve(entry.target)
        })
      },
      { threshold: 0.12, rootMargin: '0px 0px -40px 0px' }
    )

    targets.forEach(element => observer.observe(element))
    container.dataset.revealReady = 'true'

    return () => observer.disconnect()
  }, [containerRef, rescanKey])
}
