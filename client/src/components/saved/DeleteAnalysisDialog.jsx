import { useEffect } from 'react'

export default function DeleteAnalysisDialog({
  analysis,
  isDeleting,
  onCancel,
  onConfirm,
}) {
  useEffect(() => {
    if (!analysis) return

    function handleKeyDown(e) {
      if (e.key === 'Escape' && !isDeleting) {
        onCancel()
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [analysis, isDeleting, onCancel])

  if (!analysis) return null

  const analysisId = analysis._id || analysis.id
  const prop = analysis.property || analysis.propertySnapshot || {}
  const propertyName =
    analysis.propertyTitle ||
    analysis.propertyName ||
    prop.title ||
    prop.name ||
    analysis.propertyLocation ||
    'הנכס הנבחר'

  return (
    <div
      className="saved-dialog-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="delete-dialog-title"
      onClick={() => {
        if (!isDeleting) onCancel()
      }}
    >
      <div
        className="saved-dialog"
        dir="rtl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="saved-dialog__icon" aria-hidden="true">
          <svg
            width="24"
            height="24"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M12 9v4" />
            <path d="M12 17h.01" />
            <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
          </svg>
        </div>

        <h2 id="delete-dialog-title" className="saved-dialog__title">
          אישור מחיקת ניתוח
        </h2>

        <p className="saved-dialog__text">
          למחוק את הניתוח עבור{' '}
          <strong className="saved-dialog__property">{propertyName}</strong>?
          הפעולה תסיר אותו לצמיתות מהיסטוריית הניתוחים.
        </p>

        <div className="saved-dialog__actions">
          <button
            type="button"
            className="saved-dialog__btn saved-dialog__btn--cancel"
            onClick={onCancel}
            disabled={isDeleting}
          >
            ביטול
          </button>

          <button
            type="button"
            className="saved-dialog__btn saved-dialog__btn--danger"
            onClick={() => onConfirm(analysisId)}
            disabled={isDeleting}
          >
            {isDeleting ? 'מוחק...' : 'מחיקה'}
          </button>
        </div>
      </div>
    </div>
  )
}