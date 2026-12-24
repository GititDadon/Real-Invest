export default function SaveEmptyState({
  hasActiveFilters,
  onResetFilters,
  onNewAnalysis,
}) {
  return (
    <div className="saved-empty" role="status">
      <h2 className="saved-empty__title">
        {hasActiveFilters ? 'לא נמצאו ניתוחים מתאימים' : 'אין עדיין היסטוריית ניתוחים'}
      </h2>
      <p className="saved-empty__desc">
        {hasActiveFilters
          ? 'אפשר לנקות את הסינון או החיפוש כדי להציג את כל הניתוחים השמורים.'
          : 'התחילי ניתוח השקעה חדש כדי לשמור אותו ולחזור אליו בכל עת.'}
      </p>
      <div className="saved-empty__actions">
        {hasActiveFilters && (
          <button
            type="button"
            className="saved-btn btn"
            onClick={onResetFilters}
          >
            איפוס סינון
          </button>
        )}
        <button
          type="button"
          className="saved-btn saved-btn--primary btn"
          onClick={onNewAnalysis}
        >
          ניתוח חדש
        </button>
      </div>
    </div>
  )
}