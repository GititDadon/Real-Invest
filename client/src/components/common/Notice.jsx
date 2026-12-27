import { useState } from 'react'
import { CircleAlert, CircleCheck, Info, RefreshCw, X } from 'lucide-react'
import '../../styles/notice.css'

const ICONS = {
  info: Info,
  warning: Info,
  error: CircleAlert,
  success: CircleCheck,
}

/**
 * A message, in the one style every message shares (see notice.css): an
 * icon in a white circle, a title in the message's colour and grey text.
 * tone: 'info' | 'warning' | 'error' | 'success'. title is optional;
 * children: the text; extra: content under the text (e.g. choices).
 * onClose shows an X, onRetry a refresh icon, both at the left end.
 * titleId / textId: ids for aria-labelledby / aria-describedby. Other
 * props (role, ref, aria-*, onKeyDown) go on the box.
 */
export default function Notice({
  tone = 'info',
  title = null,
  titleAs: Title = 'h3',
  titleId,
  textId,
  children,
  extra = null,
  onClose,
  onRetry,
  closeLabel = 'סגירת ההודעה',
  retryLabel = 'רענון',
  className = '',
  ...boxProps
}) {
  const Icon = ICONS[tone] ?? Info
  // Bumped on each click, so the icon turns again
  const [turns, setTurns] = useState(0)

  return (
    <div
      className={['notice', `is-${tone}`, className].filter(Boolean).join(' ')}
      {...boxProps}
    >
      <span className="notice-icon" aria-hidden="true">
        <Icon size={16} />
      </span>
      <div className="notice-body">
        {title && <Title className="notice-title" id={titleId}>{title}</Title>}
        {children && <p className="notice-text" id={textId}>{children}</p>}
        {extra && <div className="notice-extra">{extra}</div>}
      </div>
      {onRetry && (
        <button
          className="notice-refresh"
          type="button"
          aria-label={retryLabel}
          title={retryLabel}
          onClick={() => {
            setTurns(count => count + 1)
            onRetry()
          }}
        >
          <RefreshCw
            key={turns}
            className={turns ? 'notice-spin' : undefined}
            size={15}
            aria-hidden="true"
          />
        </button>
      )}
      {onClose && (
        <button
          className="notice-close"
          type="button"
          aria-label={closeLabel}
          onClick={onClose}
        >
          <X size={16} aria-hidden="true" />
        </button>
      )}
    </div>
  )
}

const LINE_ICONS = { info: Info, error: CircleAlert, success: CircleCheck }

/**
 * One short line, e.g. under a field. tone: 'help' (grey, no icon),
 * 'info', 'error' or 'success' (with their icon). An action in the line is
 * a <button className="notice-line-action">. Other props go on the <p>.
 */
export function NoticeLine({ tone = 'help', className = '', children, ...props }) {
  const Icon = LINE_ICONS[tone]
  return (
    <p
      className={['notice-line', `is-${tone}`, className].filter(Boolean).join(' ')}
      {...props}
    >
      {Icon && <Icon size={14} aria-hidden="true" />}
      {children}
    </p>
  )
}
