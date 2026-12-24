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
      <input
        type="search"
        className="saved-filters__input form-input"
        value={searchQuery}
        onChange={(e) => onSearchChange(e.target.value)}
        placeholder="חיפוש לפי עיר או שם נכס..."
        aria-label="חיפוש לפי עיר או שם נכס"
      />

      <RiskFilterDropdown
        value={riskFilter}
        onChange={onRiskFilterChange}
      />

      <select
        className="saved-filters__select form-input"
        value={sortBy}
        onChange={(e) => onSortChange(e.target.value)}
        aria-label="מיון ניתוחים"
      >
        <option value="date">מיון: עדכון אחרון</option>
        <option value="yield">מיון: תשואה ברוטו (גבוה לנמוך)</option>
        <option value="cashFlow">מיון: תזרים חודשי (גבוה לנמוך)</option>
      </select>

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
