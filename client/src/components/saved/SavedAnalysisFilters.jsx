import { RefreshCcw } from 'lucide-react'
import FilterSelect from '../common/FilterSelect'

const SORT_OPTIONS = [
  { value: 'date', label: 'החדש ביותר' },
  { value: 'score', label: 'ציון' },
  { value: 'yield', label: 'תשואה' },
]

/**
 * The filter bar: the city menu (as on the property pool: a search box,
 * districts as headings), the sort buttons and, while anything differs
 * from the default, the reset icon. `cityItems` is the menu built by
 * analysisCityMenu(). Other props (e.g. data-reveal) go on the bar.
 */
export default function SavedAnalysisFilters({
  city,
  cityItems,
  onCityChange,
  sortBy,
  onSortChange,
  onReset,
  hasActiveFilters,
  ...barProps
}) {
  return (
    <div
      className="saved-filters"
      role="region"
      aria-label="סינון ומיון הניתוחים"
      {...barProps}
    >
      <FilterSelect
        className="saved-city-select"
        label="סינון לפי עיר"
        value={city}
        items={cityItems}
        searchLabel="חיפוש עיר..."
        searchEmpty="לא נמצאה עיר בשם הזה בניתוחים שלך."
        onChange={onCityChange}
      />

      <div className="saved-sort-group" role="group" aria-label="מיון ניתוחים">
        {SORT_OPTIONS.map((option) => (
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
          className="saved-reset-btn"
          onClick={onReset}
          aria-label="איפוס סינונים"
          title="איפוס סינונים"
        >
          <RefreshCcw size={18} aria-hidden="true" />
        </button>
      )}
    </div>
  )
}
