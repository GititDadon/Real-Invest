import { useState, useRef, useEffect } from 'react'

import {
  MapPin,
  Search,
  Plus,
  Check,
  X,
  ChevronDown,
  Info,
  SearchX,
} from 'lucide-react'

import { cityRegions as fallback } from '../../data/cities'
import api from '../../services/api'

const cityKey = name => name.replace(/[-־]/g, ' ').replace(/\s+/g, ' ').trim()
  .replace(/^תל אביב יפו$/, 'תל אביב')
  .replace(/^מודיעין מכבים רעות$/, 'מודיעין')
  .replace(/^קרית /, 'קריית ').replace('פתח תקוה', 'פתח תקווה')

let cache, pending
async function cities() {
  if (cache?.expires > Date.now()) return cache
  pending ??= api.get('/users/cities', { timeout: 11000 }).then(({ data }) => {
    const { regions, stale } = data.data
    if (!regions?.length) throw new Error()
    cache = { regions, stale, expires: Date.now() + (stale ? 30000 : 3600000) }
    return cache
  }).catch(() => ({ regions: cache?.regions || fallback, stale: true }))
    .finally(() => { pending = null })
  return pending
}

export default function PreferredCities({
  selectedCities = [],
  onToggle,
  onClear,
}) {
  const [isOpen, setIsOpen] = useState(false)
  const [search, setSearch] = useState('')
  const [activeRegion, setActiveRegion] = useState('הכול')

  const dropdownRef = useRef(null)
  const triggerRef = useRef(null)
  const searchRef = useRef(null)

  const [list, setList] = useState(null)
  const [attempt, retry] = useState(0)
  useEffect(() => {
    if (!isOpen) return
    let active = true
    cities().then(result => {
      if (active) setList(result)
    })
    return () => { active = false }
  }, [isOpen, attempt])

  const cityRegions = list?.regions || []
  const selected = new Map(selectedCities.map(city => [cityKey(city), city]))
  const filteredCities = cityRegions

    .filter(region =>
      activeRegion === 'הכול' ||
      region.name === activeRegion
    )

    .flatMap(region =>
      region.cities.map(city => ({
        name: selected.get(cityKey(city)) || city,
        region: region.name,
      }))
    )

    .filter(city =>
      cityKey(city.name).includes(cityKey(search))
    )

  // Handle dropdown opening and closing

  useEffect(() => {
    if (!isOpen) return

    searchRef.current?.focus()

    const handleOutsideClick = (event) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target)
      ) {
        setIsOpen(false)
      }
    }

    const handleEscape = (event) => {
      if (event.key === 'Escape') {
        setIsOpen(false)
        triggerRef.current?.focus()
      }
    }

    document.addEventListener(
      'pointerdown',
      handleOutsideClick
    )

    document.addEventListener(
      'keydown',
      handleEscape
    )

    return () => {
      document.removeEventListener(
        'pointerdown',
        handleOutsideClick
      )

      document.removeEventListener(
        'keydown',
        handleEscape
      )
    }
  }, [isOpen])

  const resetFilters = () => {
    setSearch('')
    setActiveRegion('הכול')
    searchRef.current?.focus()
  }

  const handleFinish = () => {
    setIsOpen(false)
    setSearch('')
    setActiveRegion('הכול')
    triggerRef.current?.focus()
  }

  return (
    <article className="profile-card cities-card">

      {/* Card heading */}

      <div className="profile-card-heading">

        <div className="profile-card-icon">
          <MapPin size={22} />
        </div>

        <div>
          <h2>אזורי השקעה מועדפים</h2>
          <p>
            בחרו היכן תרצו לחפש את ההשקעה הבאה שלכם
          </p>
        </div>

      </div>

      {/* Selected cities summary */}

      <div className="compact-cities-heading">

        <span>הערים שלי</span>

        <strong aria-live="polite">
          {selectedCities.length} ערים נבחרו
        </strong>

      </div>

      {/* Selected city tags */}

      <div className="compact-city-tags">

        {selectedCities.map(city => (
          <button
            key={city}
            type="button"
            className="compact-city-tag"
            onClick={() => onToggle(city)}
            aria-label={`הסרת ${city}`}
          >
            <MapPin size={14} />

            {city}

            <X size={14} />

          </button>
        ))}

        {selectedCities.length === 0 && (
          <span className="no-selected-cities">
            טרם נבחרו ערים
          </span>
        )}

        {selectedCities.length > 0 && (
          <button
            type="button"
            className="compact-clear-cities"
            onClick={onClear}
          >
            ניקוי
          </button>
        )}

      </div>

      {/* Dropdown wrapper */}

      <div
        className="city-dropdown-wrapper"
        ref={dropdownRef}
      >

        {/* Dropdown trigger */}

        <button
          type="button"
          ref={triggerRef}
          className={`city-dropdown-trigger ${
            isOpen ? 'dropdown-open' : ''
          }`}
          aria-expanded={isOpen}
          aria-controls={
            isOpen ? 'city-dropdown-panel' : undefined
          }
          onClick={() => setIsOpen(prev => !prev)}
        >

          <Plus size={20} />

          <span>הוספת אזורי השקעה</span>

          <ChevronDown
            size={18}
            className="city-dropdown-chevron"
          />

        </button>

        {/* Dropdown content */}

        {isOpen && (
          <div
            className="city-dropdown-panel"
            id="city-dropdown-panel"
          >

            {/* Search */}

            <div className="city-search">

              <Search size={18} />

              <input
                ref={searchRef}
                type="search"
                className="form-input"
                placeholder="חיפוש לפי שם העיר..."
                aria-label="חיפוש עיר"
                value={search}
                onChange={event =>
                  setSearch(event.target.value)
                }
              />

              {search && (
                <button
                  type="button"
                  className="clear-search"
                  aria-label="ניקוי החיפוש"
                  onClick={() => {
                    setSearch('')
                    searchRef.current?.focus()
                  }}
                >
                  <X size={16} />
                </button>
              )}

            </div>

            <small role="status">
              {!list ? 'טוענים יישובים…' : list.stale ? <>
                הרשימה הזמינה עשויה להיות חלקית או לא עדכנית.{' '}
                <button type="button" onClick={() => {
                  setActiveRegion('הכול')
                  setList(null)
                  retry(n => n + 1)
                }}>ניסיון נוסף</button>
              </> : 'מקור היישובים · רשות האוכלוסין וההגירה'}
            </small>

            {/* Region filter */}

            <select
              className="city-region-select"
              aria-label="סינון לפי אזור"
              value={activeRegion}
              onChange={event =>
                setActiveRegion(event.target.value)
              }
            >

              <option value="הכול">
                כל האזורים
              </option>

              {cityRegions.map(region => (
                <option
                  key={region.name}
                  value={region.name}
                >
                  {region.name}
                </option>
              ))}

            </select>

            {/* Scrollable city results */}

            <div className="city-dropdown-results">

              {filteredCities.map(city => {
                const isSelected =
                  selectedCities.includes(city.name)

                return (
                  <button
                    key={city.name}
                    type="button"
                    className={`city-result ${
                      isSelected
                        ? 'city-result-selected'
                        : ''
                    }`}
                    aria-pressed={isSelected}
                    onClick={() => onToggle(city.name)}
                  >

                    <span className="city-result-checkbox">

                      {isSelected && (
                        <Check size={14} />
                      )}

                    </span>

                    <span className="city-result-info">
                      <strong>{city.name}</strong>
                      <span>{city.region}</span>
                    </span>

                  </button>
                )
              })}

              {/* Empty results */}

              {list && filteredCities.length === 0 && (
                <div className="city-no-results">

                  <SearchX size={28} />

                  <p>לא נמצאו ערים התואמות לחיפוש</p>

                  <button
                    type="button"
                    className="btn btn-outline"
                    onClick={resetFilters}
                  >
                    איפוס חיפוש
                  </button>

                </div>
              )}

            </div>

            {/* Dropdown footer */}

            <div className="city-dropdown-footer">

              <span>
                {selectedCities.length} ערים נבחרו
              </span>

              <button
                type="button"
                className="btn btn-primary"
                onClick={handleFinish}
              >
                סיום בחירה
              </button>

            </div>

          </div>
        )}

      </div>

      {/* Helper text */}

      <div className="cities-help-text">

        <Info size={15} />

        <span>
          העדפות אלו יסייעו בהתאמת נכסים
          לפרופיל ההשקעה שלכם.
        </span>

      </div>

    </article>
  )
}