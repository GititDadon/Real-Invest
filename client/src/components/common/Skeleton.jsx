import '../../styles/skeleton.css'

/**
 * A grey bar in place of data that is still loading, with a light passing
 * over it (none with reduced motion). width, height, radius: a number of
 * pixels or any CSS length; without a width it fills its row. The bar is
 * hidden from screen readers: label, when given, is read in its place;
 * otherwise SkeletonStatus says that the page or part is loading.
 */
export default function Skeleton({
  width,
  height,
  radius,
  label,
  className = '',
  style,
}) {
  const bar = (
    <span
      className={['skeleton', className].filter(Boolean).join(' ')}
      style={{ width, height, borderRadius: radius, ...style }}
      aria-hidden="true"
    />
  )
  if (!label) return bar

  return (
    <>
      {bar}
      <span className="skeleton-status">{label}</span>
    </>
  )
}

/** What a screen reader says while a page or a part loads; not shown. */
export function SkeletonStatus({ children = 'טוען…' }) {
  return (
    <span className="skeleton-status" role="status">
      {children}
    </span>
  )
}
