import { useEffect, useRef, useState } from 'react'
import { ArrowLeftRight, Building2, Info, X } from 'lucide-react'
import formatCurrency from '../../utils/formatCurrency'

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
 * Shown when someone tries to add a property while the comparison is full.
 * Lets them pick which current property to swap for the new one.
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

  return (
    <div
      ref={noticeRef}
      className="compare-limit-notice"
      role="alertdialog"
      aria-labelledby="compare-limit-title"
      aria-describedby="compare-limit-text"
      onKeyDown={handleKeyDown}
    >
      <div className="compare-limit-header">
        <span className="compare-limit-icon" aria-hidden="true">
          <Info size={18} />
        </span>
        <div>
          <h3 id="compare-limit-title">
            ההשוואה מלאה ({maxProperties} מתוך {maxProperties} נכסים)
          </h3>
          <p id="compare-limit-text">
            {candidateLabel
              ? <>כדי להוסיף את <strong>{candidateLabel}</strong>, בחרו נכס להחלפה:</>
              : 'בחרו נכס להחלפה:'}
          </p>
        </div>
        <button
          className="compare-limit-close"
          type="button"
          aria-label="סגירת ההודעה"
          onClick={onClose}
        >
          <X size={16} aria-hidden="true" />
        </button>
      </div>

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
    </div>
  )
}
