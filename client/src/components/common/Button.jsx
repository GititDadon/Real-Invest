import { LoaderCircle } from 'lucide-react'

export default function Button({
  children,
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled = false,
  icon: Icon,
  className = '',
  type = 'button',
  ...props
}) {
  return (
    <button
      type={type}
      className={`rv-button rv-button-${variant}
        rv-button-${size} ${className}`}
      disabled={disabled || loading}
      aria-busy={loading}
      {...props}
    >
      {loading ? (
        <LoaderCircle size={18} className="rv-spin" />
      ) : Icon ? (
        <Icon size={18} aria-hidden="true" />
      ) : null}

      {children}
    </button>
  )
}