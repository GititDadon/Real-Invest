import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { mockProperties } from '../data/mockProperties'
import '../styles/properties.css'

const formatPrice = (price) =>
  new Intl.NumberFormat('he-IL', {
    style: 'currency',
    currency: 'ILS',
    maximumFractionDigits: 0,
  }).format(price)

export default function Properties() {
  const navigate = useNavigate()
  const toastTimerRef = useRef(null)

  const [searchTerm, setSearchTerm] = useState('')
  const [selectedCity, setSelectedCity] = useState('')
  const [sortBy, setSortBy] = useState('default')
  const [toastMessage, setToastMessage] = useState('')

  const showToast = (message) => {
    setToastMessage(message)
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current)
    }
    toastTimerRef.current = setTimeout(() => {
      setToastMessage('')
    }, 5000)
  }

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) {
        clearTimeout(toastTimerRef.current)
      }
    }
  }, [])

  const cities = useMemo(() => {
    const unique = new Set(mockProperties.map((p) => p.city).filter(Boolean))
    return Array.from(unique).sort((a, b) => a.localeCompare(b, 'he'))
  }, [])

  const hasActiveFilter =
    searchTerm.trim() !== '' || selectedCity !== '' || sortBy !== 'default'

  const filteredProperties = useMemo(() => {
    const query = searchTerm.trim().toLowerCase()

    const list = mockProperties.filter((property) => {
      const matchesCity = !selectedCity || property.city === selectedCity
      const matchesSearch =
        !query ||
        property.title?.toLowerCase().includes(query) ||
        property.city?.toLowerCase().includes(query) ||
        property.neighborhood?.toLowerCase().includes(query) ||
        property.address?.toLowerCase().includes(query)

      return matchesCity && matchesSearch
    })

    if (sortBy === 'price_asc') {
      return [...list].sort((a, b) => a.price - b.price)
    }
    if (sortBy === 'price_desc') {
      return [...list].sort((a, b) => b.price - a.price)
    }

    return list
  }, [searchTerm, selectedCity, sortBy])

  const handleClearSearch = () => {
    setSearchTerm('')
    showToast('חיפוש הנכסים נוקה')
  }

  const handleResetFilters = () => {
    setSearchTerm('')
    setSelectedCity('')
    setSortBy('default')
    showToast('כל הסינונים אופסו')
  }

  const handleAnalyze = (property) => {
    navigate('/deal-analyzer', { state: { property } })
  }

  return (
    <section className="properties-page" dir="rtl">
      {toastMessage && (
        <div className="properties-toast" role="status" aria-live="polite">
          <span>{toastMessage}</span>
          <button
            type="button"
            className="properties-toast-close"
            onClick={() => setToastMessage('')}
            aria-label="סגור הודעה"
          >
            ✕
          </button>
        </div>
      )}

      <header className="properties-header">
        <div>
          <h1>מאגר נכסים</h1>
          <p className="properties-subtitle">דירות ונכסים למכירה לניתוח השקעה</p>
        </div>
      </header>

      <div className="properties-controls">
        <div className="properties-search-wrapper">
          <input
            type="text"
            className="properties-input"
            placeholder="חיפוש לפי כותרת, עיר, שכונה או רחוב..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            aria-label="חיפוש נכסים"
          />
          {searchTerm && (
            <button
              type="button"
              className="properties-clear-btn"
              onClick={handleClearSearch}
              aria-label="נקה חיפוש"
              title="נקה חיפוש"
            >
              ✕
            </button>
          )}
        </div>

        <select
          className="properties-select"
          value={selectedCity}
          onChange={(e) => {
            setSelectedCity(e.target.value)
            if (e.target.value) {
              showToast(`מציג נכסים בעיר ${e.target.value}`)
            }
          }}
          aria-label="סינון לפי עיר"
        >
          <option value="">כל הערים</option>
          {cities.map((city) => (
            <option key={city} value={city}>
              {city}
            </option>
          ))}
        </select>

        <select
          className="properties-select"
          value={sortBy}
          onChange={(e) => {
            setSortBy(e.target.value)
            if (e.target.value === 'price_asc') {
              showToast('מוין לפי מחיר: מהנמוך לגבוה')
            } else if (e.target.value === 'price_desc') {
              showToast('מוין לפי מחיר: מהגבוה לנמוך')
            }
          }}
          aria-label="מיון לפי מחיר"
        >
          <option value="default">מיון ברירת מחדל</option>
          <option value="price_asc">מחיר: מהנמוך לגבוה</option>
          <option value="price_desc">מחיר: מהגבוה לנמוך</option>
        </select>

        {hasActiveFilter && (
          <button
            type="button"
            className="properties-reset-btn"
            onClick={handleResetFilters}
          >
            איפוס סינונים
          </button>
        )}
      </div>

      {hasActiveFilter && (
        <div className="properties-results-count">
          {filteredProperties.length} נכסים נמצאו
        </div>
      )}

      {filteredProperties.length === 0 ? (
        <div className="properties-empty">
          <p>לא נמצאו נכסים התואמים לחיפוש שלך.</p>
          <button
            type="button"
            className="properties-reset-btn"
            onClick={handleResetFilters}
          >
            הצג את כל הנכסים
          </button>
        </div>
      ) : (
        <div className="properties-grid">
          {filteredProperties.map((property) => (
            <article key={property._id} className="property-card">
              <div className="property-image-wrap">
                {property.imageUrl ? (
                  <img
                    src={property.imageUrl}
                    alt={property.title}
                    className="property-image"
                    loading="lazy"
                  />
                ) : (
                  <div className="property-image-placeholder">אין תמונה זמינה</div>
                )}
                <span className="property-badge">למכירה</span>
              </div>

              <div className="property-content">
                <div className="property-price">{formatPrice(property.price)}</div>
                <h2 className="property-title">{property.title}</h2>
                <p className="property-location">
                  {[property.city, property.neighborhood, property.address]
                    .filter(Boolean)
                    .join(' · ')}
                </p>

                <div className="property-meta">
                  {property.rooms != null && <span>{property.rooms} חדרים</span>}
                  {property.sizeSqm != null && <span>{property.sizeSqm} מ״ר</span>}
                  {property.floor != null && <span>קומה {property.floor}</span>}
                </div>

                <div className="property-actions">
                  <button
                    type="button"
                    className="property-analyze-btn"
                    onClick={() => handleAnalyze(property)}
                  >
                    ניתוח השקעה
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  )
}