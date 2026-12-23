import { useEffect } from 'react'
import { getPropertyDisplayName } from '../../utils/savedHelpers'

export default function DeleteAnalysisDialog({
  analysis,
  isDeleting = false,
  onCancel,
  onConfirm,
}) {
  useEffect(() => {
    if (!analysis) return undefined

    function handleKeyDown(event) {
      if (event.key === 'Escape' && !isDeleting) {
        onCancel()
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [analysis, isDeleting, onCancel])

  if (!analysis) return null

  const propertyName = getPropertyDisplayName(analysis)
  const analysisId = analysis._id || analysis.id

  return (
    <div
      className="saved-dialog-backdrop"
      role="presentation"
      onClick={isDeleting ? undefined : onCancel}
    >
      <div
        className="saved-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="delete-analysis-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="saved-dialog__header">
          <h2 id="delete-analysis-title" className="saved-dialog__title">
            אישור מחיקת ניתוח
          </h2>
          <button
            type="button"
            className="saved-modal__close"
            onClick={onCancel}
            disabled={isDeleting}
            aria-label="סגירת חלון"
          >
            ×
          </button>
        </div>

        <p className="saved-empty__desc">
          למחוק את הניתוח עבור <strong>{propertyName}</strong>? הפעולה תסיר אותו מהניתוחים השמורים.
        </p>

        <div className="saved-dialog__footer">
          <button
            type="button"
            className="saved-btn btn"
            onClick={onCancel}
            disabled={isDeleting}
          >
            ביטול
          </button>
          <button
            type="button"
            className="saved-btn saved-btn--danger btn"
            disabled={isDeleting}
            onClick={() => onConfirm(analysisId)}
          >
            {isDeleting ? 'מוחק...' : 'מחיקה'}
          </button>
        </div>
      </div>
    </div>
  )
}