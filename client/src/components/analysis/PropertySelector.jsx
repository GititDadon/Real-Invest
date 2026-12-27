import { useEffect, useId, useState } from 'react'
import {
  Building2,
  ChevronDown,
  Link2,
  Loader2,
  MapPin,
  Plus,
  Search,
} from 'lucide-react'
import formatCurrency from '../../utils/formatCurrency'
import { areaWord } from '../../utils/propertyType'
import { getApiErrorMessage } from '../../services/api'
import propertyTitle from '../../utils/propertyTitle'
import { NoticeLine } from '../common/Notice'
import AnalysisPropertyGallery from './AnalysisPropertyGallery'

const SUCCESS_VISIBLE_MS = 7000

// Rooms and city when the rooms are known ("4 חדרים בחולון"), else the listing's own title
function displayTitle(property) {
  return Number.isFinite(property.rooms)
    ? propertyTitle(property)
    : property.title || property.city || 'נכס'
}

function looksLikeLink(value) {
  return /yad2\.co\.il|^https?:\/\//i.test(value.trim())
}

function propertySearchText(property) {
  return [
    property.title,
    property.city,
    property.neighborhood,
    property.address,
    property.propertyType,
  ].filter(Boolean).join(' ').toLowerCase()
}

export default function PropertySelector({
  properties,
  selectedProperty,
  onSelect,
  onAddFromLink,
  isSaved,
  isPending,
  onToggleSaved,
  // With no property: a line under the picker, and a red picker when loading failed
  emptyLine = null,
  pickerInvalid = false,
  propertyNotice = null,
}) {
  const listboxId = useId()
  const [query, setQuery] = useState('')
  const [isOpen, setIsOpen] = useState(false)
  const [highlight, setHighlight] = useState(0)
  const [isLoading, setIsLoading] = useState(false)
  const [status, setStatus] = useState(null)

  const isLink = looksLikeLink(query)
  const terms = query.trim().toLowerCase().split(/\s+/).filter(Boolean)
  const options = isLink
    ? []
    : properties.filter(property => {
      const text = propertySearchText(property)
      return terms.every(term => text.includes(term))
    })
  const activeIndex = Math.min(highlight, Math.max(options.length - 1, 0))
  const showList = isOpen && !isLink && options.length > 0

  // A success line fades after a few seconds
  useEffect(() => {
    if (!status?.ok) return undefined
    const timer = setTimeout(() => setStatus(null), SUCCESS_VISIBLE_MS)
    return () => clearTimeout(timer)
  }, [status])

  function chooseProperty(property) {
    onSelect(property)
    setQuery('')
    setIsOpen(false)
    setStatus(null)
  }

  async function handleSubmit(event) {
    event.preventDefault()
    if (isLoading) return

    if (isLink) {
      setIsLoading(true)
      setStatus(null)
      try {
        const result = await onAddFromLink(query.trim())
        setStatus(result.ok && !result.message ? null : result)
        if (result.ok) setQuery('')
      } catch (error) {
        setStatus({ ok: false, message: getApiErrorMessage(error) })
      } finally {
        setIsLoading(false)
      }
      return
    }

    if (options.length && terms.length) {
      chooseProperty(options[activeIndex])
      return
    }

    setIsOpen(true)
    setStatus(terms.length
      ? {
        ok: false,
        message: 'לא נמצאו נכסים מתאימים. נסו חיפוש אחר או הדביקו קישור למודעה ביד 2.',
      }
      : null)
  }

  function handleKeyDown(event) {
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      setIsOpen(true)
      setHighlight(index => Math.min(index + 1, options.length - 1))
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      setHighlight(index => Math.max(index - 1, 0))
    } else if (event.key === 'Enter' && showList && options.length) {
      event.preventDefault()
      chooseProperty(options[activeIndex])
    } else if (event.key === 'Escape') {
      setIsOpen(false)
    }
  }

  const saved = selectedProperty ? isSaved(selectedProperty._id) : false
  const pending = selectedProperty ? isPending(selectedProperty._id) : false
  const invalid = (status && !status.ok) || pickerInvalid
  // The price as loaded from the source (Yad2, the saved property or the
  // history); editing the deal's purchase price never changes it
  const listingPrice = selectedProperty
    ? Number(selectedProperty.price || selectedProperty.purchasePrice) || 0
    : 0

  return (
    <>
      <form
        className={`analysis-property-picker${invalid ? ' is-invalid' : ''}`}
        onSubmit={handleSubmit}
        aria-busy={isLoading}
      >
        <label htmlFor="analysis-property-search">
          בחירת נכס לניתוח
        </label>
        <div
          className="analysis-property-picker-controls"
          onBlur={event => {
            if (!event.currentTarget.contains(event.relatedTarget)) {
              setIsOpen(false)
            }
          }}
        >
          <div className="analysis-property-combobox">
            <span className="analysis-property-search-icon" aria-hidden="true">
              {isLoading
                ? <Loader2 className="animate-spin" size={18} />
                : isLink
                  ? <Link2 size={18} />
                  : <Search size={18} />}
            </span>
            <input
              id="analysis-property-search"
              type="text"
              role="combobox"
              autoComplete="off"
              spellCheck="false"
              placeholder="חיפוש נכס או הדבקת קישור מיד 2"
              value={query}
              disabled={isLoading}
              dir={isLink ? 'ltr' : undefined}
              aria-expanded={showList}
              aria-controls={listboxId}
              aria-autocomplete="list"
              aria-activedescendant={showList && options.length
                ? `${listboxId}-${activeIndex}`
                : undefined}
              aria-describedby="analysis-property-status"
              aria-invalid={invalid ? true : undefined}
              onChange={event => {
                setQuery(event.target.value)
                setHighlight(0)
                setIsOpen(true)
                setStatus(null)
              }}
              onFocus={() => setIsOpen(true)}
              onKeyDown={handleKeyDown}
            />
            <button
              className="analysis-property-picker-toggle"
              type="button"
              aria-label={showList ? 'סגירת רשימת הנכסים' : 'פתיחת רשימת הנכסים'}
              onMouseDown={event => event.preventDefault()}
              onClick={() => setIsOpen(open => !open)}
            >
              <ChevronDown size={18} aria-hidden="true" />
            </button>

            {showList && (
              <ul
                id={listboxId}
                className="analysis-property-options"
                role="listbox"
                aria-label="נכסים להוספה לניתוח"
              >
                {options.map((property, index) => (
                  <li
                    key={property._id}
                    id={`${listboxId}-${index}`}
                    className={`analysis-property-option${index === activeIndex ? ' is-active' : ''}`}
                    role="option"
                    aria-selected={index === activeIndex}
                    onMouseDown={event => event.preventDefault()}
                    onMouseEnter={() => setHighlight(index)}
                    onClick={() => chooseProperty(property)}
                  >
                    {property.imageUrl ? (
                      <img src={property.imageUrl} alt="" />
                    ) : (
                      <Building2 size={22} aria-hidden="true" />
                    )}
                    <span>
                      <strong>{displayTitle(property)}</strong>
                      <small>
                        {formatCurrency(property.price)}
                      </small>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <button
            className="analysis-property-add-button"
            type="submit"
            disabled={isLoading}
            aria-label={isLoading ? 'טוען…' : 'בחירת נכס'}
            title={isLoading ? 'טוען…' : 'בחירת נכס'}
          >
            {isLoading
              ? <Loader2 className="animate-spin" size={20} aria-hidden="true" />
              : <Plus size={20} aria-hidden="true" />}
          </button>
        </div>
        <div id="analysis-property-status" className="analysis-property-status" aria-live="polite">
          {status?.message ? (
            <NoticeLine tone={status.ok ? 'success' : 'error'} role={status.ok ? 'status' : 'alert'}>
              {status.message}
            </NoticeLine>
          ) : emptyLine}
        </div>
      </form>

      <section
        className={`analysis-property${selectedProperty ? '' : ' is-empty'}`}
        aria-label="הנכס לניתוח"
      >
        {selectedProperty ? (
          <>
            <AnalysisPropertyGallery
              property={selectedProperty}
              isSaved={saved}
              isPending={pending}
              onToggleSaved={onToggleSaved}
            />

            <div className="analysis-property-info">
              <h2 className="analysis-property-title">{displayTitle(selectedProperty)}</h2>
              <p className="analysis-property-location">
                <MapPin size={16} aria-hidden="true" />
                {[selectedProperty.neighborhood, selectedProperty.city]
                  .filter(Boolean)
                  .join(' · ')}
                {selectedProperty.sizeSqm
                  ? ` · ${selectedProperty.sizeSqm} מ״ר ${areaWord(selectedProperty)}`
                  : ''}
              </p>
              {listingPrice > 0 && (
                <strong className="analysis-property-price financial-number">
                  {formatCurrency(listingPrice)}
                </strong>
              )}
            </div>
            {propertyNotice}
          </>
        ) : (
          <>
            <div className="analysis-property-image is-placeholder" aria-hidden="true">
              <Building2 size={34} />
            </div>
            <div className="analysis-property-info">
              <p className="analysis-property-empty">לא נבחר נכס לניתוח</p>
            </div>
          </>
        )}
      </section>
    </>
  )
}
