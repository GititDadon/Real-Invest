import { RiskFilterDropdown } from './SavedUiControls'

export default function SavedAnalysisFilters({
  searchQuery,
  onSearchChange,
  riskFilter,
  onRiskFilterChange,
  sortBy,
  onSortChange,
  onReset,
  hasActiveFilters,
}) {
  return (
    <div className="saved-filters" role="region" aria-label="סינון ומיון היסטוריית הניתוחים">
      <div className="saved-search-box">
        <svg
          className="saved-search-box__icon"
          viewBox="0 0 24 24"
          width="18"
          height="18"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          aria-hidden="true"
        >
          <circle cx="11" cy="11" r="6.5" />
          <path d="m16 16 4 4" />
        </svg>
        <input
          type="search"
          className="saved-filters__input form-input"
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="חיפוש לפי עיר או שם נכס..."
          aria-label="חיפוש לפי עיר או שם נכס"
        />
        {searchQuery && (
          <button
            type="button"
            className="saved-search-box__clear"
            onClick={() => onSearchChange('')}
            aria-label="ניקוי חיפוש"
            title="ניקוי חיפוש"
          >
            ×
          </button>
        )}
      </div>

      <RiskFilterDropdown
        value={riskFilter}
        onChange={onRiskFilterChange}
      />

      <div className="saved-sort-group" role="group" aria-label="מיון ניתוחים">
        {[
          { value: 'date', label: 'החדש ביותר' },
          { value: 'yield', label: 'ציון' },
          { value: 'cashFlow', label: 'תזרים' },
        ].map((option) => (
          <button
            key={option.value}
            type="button"
            className={`saved-sort-btn ${sortBy === option.value ? 'is-active' : ''}`}
            aria-pressed={sortBy === option.value}
            onClick={() => onSortChange(option.value)}
          >
            {option.label}
          </button>
        ))}
      </div>

      {hasActiveFilters && (
        <button
          type="button"
          className="saved-btn btn"
          onClick={onReset}
        >
          איפוס
        </button>
      )}
    </div>
  )
}
