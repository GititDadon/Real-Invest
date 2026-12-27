import { useEffect, useRef, useState } from 'react'
import { ArrowLeftRight, Building2 } from 'lucide-react'
import formatCurrency from '../../utils/formatCurrency'
import Notice from '../common/Notice'

export function PropertyThumbnail({ src }) {
  const [failed, setFailed] = useState(false)

  return (
    <span className="compare-limit-thumb" aria-hidden="true">
      {src && !failed ? (
        <img src={src} alt="" onError={() => setFailed(true)} />
      ) : (
        <Building2 size={16} />
      )}
    </span>
  )
}

/**
 * Shown when someone tries to add a property while the comparison is full,
 * as a warning message. Lets them pick which current property to swap for
 * the new one.
 */
export default function CompareLimitNotice({
  maxProperties,
  candidateLabel,
  selectedProperties,
  isBusy = false,
  onReplace,
  onClose,
}) {
  const noticeRef = useRef(null)

  // Bring the choices into focus for keyboard and screen-reader users
  useEffect(() => {
    noticeRef.current?.querySelector('button.compare-limit-option')?.focus({
      preventScroll: true,
    })
  }, [])

  function handleKeyDown(event) {
    if (event.key === 'Escape') {
      event.stopPropagation()
      onClose()
    }
  }

  const choices = (
    <>
      <ul className="compare-limit-options">
        {selectedProperties.map(property => (
          <li key={property.id}>
            <button
              className="compare-limit-option"
              type="button"
              disabled={isBusy}
              onClick={() => onReplace(property.id)}
              aria-label={`החלפת ${property.city}, ${formatCurrency(property.price)}`}
            >
              <PropertyThumbnail src={property.imageUrl} />
              <span className="compare-limit-option-text">
                <span>{property.city}</span>
                <small className="financial-number">
                  {formatCurrency(property.price)}
                </small>
              </span>
              <span className="compare-limit-option-action" aria-hidden="true">
                <ArrowLeftRight size={14} />
                החלפה
              </span>
            </button>
          </li>
        ))}
      </ul>

      <p className="compare-limit-hint">
        אפשר גם להסיר נכס ישירות מהכרטיס שלו באמצעות ה־X.
      </p>
    </>
  )

  return (
    <Notice
      ref={noticeRef}
      tone="warning"
      className="compare-limit-notice"
      role="alertdialog"
      aria-labelledby="compare-limit-title"
      aria-describedby="compare-limit-text"
      onKeyDown={handleKeyDown}
      title={`ההשוואה מלאה (${maxProperties} מתוך ${maxProperties} נכסים)`}
      titleId="compare-limit-title"
      textId="compare-limit-text"
      extra={choices}
      onClose={onClose}
    >
      {candidateLabel
        ? <>כדי להוסיף את <strong>{candidateLabel}</strong>, בחרו נכס להחלפה:</>
        : 'בחרו נכס להחלפה:'}
    </Notice>
  )
}
