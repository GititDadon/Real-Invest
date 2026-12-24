/**
 * The room across for a popup drawn in document.body next to `anchor`: its
 * left and right edges on the screen, `margin` in from them. On a page the
 * popup stays over the page's main area (<main>), so it never covers the side
 * menu next to it (on a phone too). In a dialog, which covers the menu, or
 * with less than `minWidth` there, it gets the whole screen.
 */
export function horizontalRoom(anchor, viewWidth, margin, minWidth) {
  const screen = { minX: margin, maxX: viewWidth - margin }
  if (anchor.closest('dialog, [role="dialog"]')) return screen

  const main = anchor.closest('main')
  if (!main) return screen

  const area = main.getBoundingClientRect()
  const room = {
    minX: Math.max(screen.minX, area.left + margin),
    maxX: Math.min(screen.maxX, area.right - margin),
  }
  return room.maxX - room.minX >= minWidth ? room : screen
}
