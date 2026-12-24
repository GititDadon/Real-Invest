const SORT_OPTIONS = [
  { value: 'date', label: 'החדש ביותר' },
  { value: 'yield', label: 'ציון' },
  { value: 'cashFlow', label: 'תזרים' },
]

export default function SavedAnalysisFilters({
  searchQuery,
  onSearchChange,
  sortBy,
  onSortChange,
  onReset,
  hasActiveFilters,
}) {
  const hasQuery = searchQuery.trim().length > 0

  return (
    <div className="saved-toolbar" role="region" aria-label=" היסטוריית ניתוחים סינון ומיון">
      <div className="saved-search-wrap">
        <input
          type="text"
          className="saved-filters__input form-input"
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="עיר או שם נכס"
          aria-label="חיפוש לפי עיר או שם נכס"
        />
        {hasQuery && (
          <button
            type="button"
            className="saved-search-clear"
            onClick={() => onSearchChange('')}
            aria-label="ניקוי חיפוש"
            title="ניקוי חיפוש"
          >
            ×
          </button>
        )}
      </div>

      <div className="saved-sort-group" role="group" aria-label="מיון ניתוחים">
        {SORT_OPTIONS.map((option) => {
          const isActive = sortBy === option.value
          return (
            <button
              key={option.value}
              type="button"
              aria-pressed={isActive}
              className={`saved-sort-btn ${isActive ? 'saved-sort-btn--active is-active' : ''}`}
              onClick={() => onSortChange(option.value)}
            >
              {option.label}
            </button>
          )
        })}
      </div>

      {hasActiveFilters && (
        <button type="button" className="saved-btn btn" onClick={onReset}>
          איפוס
        </button>
      )}
    </div>
  )
}