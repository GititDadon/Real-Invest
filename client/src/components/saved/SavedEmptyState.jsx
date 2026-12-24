export default function SaveEmptyState({
  hasActiveFilters,
  hasSearchQuery = false,
  onResetFilters,
  onNewAnalysis,
}) {
  return (
    <div className="saved-empty" role="status">
      <h2 className="saved-empty__title">
        {hasSearchQuery
          ? 'אין תוצאות תואמות לחיפוש'
          : hasActiveFilters
            ? 'לא נמצאו ניתוחים מתאימים'
            : 'עוד אין ניתוחים בהיסטוריה'}
      </h2>
      <p className="saved-empty__desc">
        {hasActiveFilters
          ? 'אפשר לנקות את הסינון או החיפוש כדי להציג את כל הניתוחים.'
          : 'כל ניתוח השקעה שתעשו יישמר כאן אוטומטית, ותוכלו לחזור אליו בכל עת.'}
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
          לניתוח השקעה
        </button>
      </div>
    </div>
  )
}