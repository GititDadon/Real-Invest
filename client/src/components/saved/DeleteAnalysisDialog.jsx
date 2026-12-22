import { useEffect } from 'react'
import { analysisTitle } from '../../utils/analysisDisplay'

export default function DeleteAnalysisDialog({
  analysis,
  onCancel,
  onConfirm,
}) {
  useEffect(() => {
    if (!analysis) return undefined

    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        onCancel()
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [analysis, onCancel])

  if (!analysis) return null

  return (
    <div
      className="saved-dialog-backdrop"
      role="presentation"
      onClick={onCancel}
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
            className="saved-btn btn"
            onClick={onCancel}
            aria-label="ביטול מחיקה"
          >
            סגירה
          </button>
        </div>

        <p className="saved-empty__desc">
          למחוק את הניתוח עבור <strong>{analysisTitle(analysis)}</strong>? הניתוח יימחק מההיסטוריה.
        </p>

        <div className="saved-dialog__footer">
          <button
            type="button"
            className="saved-btn btn"
            onClick={onCancel}
          >
            ביטול
          </button>
          <button
            type="button"
            className="saved-btn saved-btn--danger btn"
            onClick={() => onConfirm(analysis._id)}
          >
            מחיקה
          </button>
        </div>
      </div>
    </div>
  )
}