import { useEffect, useId, useRef, useState } from 'react'
import { ChevronDown, CircleAlert, Info, Link2, Loader2, Plus, Search } from 'lucide-react'
import formatCurrency from '../../utils/formatCurrency'
import { addedMessage } from '../../utils/compareMessages'
import CompareLimitNotice, { PropertyThumbnail } from './CompareLimitNotice'
import { NoticeLine } from '../common/Notice'
import Skeleton from '../common/Skeleton'

const SUCCESS_MESSAGE_MS = 7000

// The same words in the open list and, after "הוספה", under the field
const NO_MATCH_MESSAGE = 'לא נמצאו נכסים מתאימים. נסו חיפוש אחר או הדביקו קישור למודעה ביד 2.'

// Text is treated as a link only when it clearly is one, so a search word
// is never mistaken for a Yad2 listing token.
function looksLikeLink(text) {
  return /yad2\.co\.il|^https?:\/\//i.test(text.trim())
}

function searchText(property) {
  return [
    property.title,
    property.city,
    property.neighborhood,
    property.address,
    property.propertyType,
  ].filter(Boolean).join(' ').toLowerCase()
}

function shortLabel(property) {
  if (!property) return ''
  return [property.propertyType, property.city && `ב${property.city}`]
    .filter(Boolean)
    .join(' ')
}

/**
 * One field for adding a property: type to search the list, open the list
 * with the arrow, or paste a Yad2 link. A single "הוספה" button handles all.
 * hasSaved / savedFailed: whether the user has saved properties, and
 * whether they failed to load; they explain a list with nothing to add.
 * emptyNotice: a message for the line under the bar while it has no other
 * message (e.g. no saved properties).
 */
export default function PropertyPicker({
  properties,
  selectedIds,
  maxProperties = 3,
  hasSaved = false,
  savedFailed = false,
  emptyNotice = null,
  onAdd,
  onReplace,
  onAddFromLink,
  onLimitReached,
}) {
  const listboxId = useId()
  const inputRef = useRef(null)
  const [query, setQuery] = useState('')
  const [chosenId, setChosenId] = useState(null)
  const [isOpen, setIsOpen] = useState(false)
  const [highlight, setHighlight] = useState(0)
  const [status, setStatus] = useState(null)
  const [isLoading, setIsLoading] = useState(false)
  // Pending "comparison is full" request, tied to the selection at that
  // moment so it never reopens by itself: { source, key, candidateId?, link? }
  const [limitRequest, setLimitRequest] = useState(null)

  // Success messages fade away after a while; errors stay until the next action
  useEffect(() => {
    if (!status?.ok) return undefined
    const timer = setTimeout(() => setStatus(null), SUCCESS_MESSAGE_MS)
    return () => clearTimeout(timer)
  }, [status])

  const availableProperties = properties.filter(
    property => !selectedIds.includes(property.id)
  )
  const selectedProperties = selectedIds
    .map(id => properties.find(property => property.id === id))
    .filter(Boolean)
  const atLimit = selectedIds.length >= maxProperties
  const selectionKey = selectedIds.join('|')
  const activeLimit = atLimit && limitRequest?.key === selectionKey
    ? limitRequest
    : null

  const isLink = looksLikeLink(query)
  const chosen = availableProperties.find(property => property.id === chosenId)
  const terms = query.trim().toLowerCase().split(/\s+/).filter(Boolean)
  const options = isLink || chosen
    ? []
    : availableProperties.filter(property => {
      const text = searchText(property)
      return terms.every(term => text.includes(term))
    })
  const activeIndex = Math.min(highlight, Math.max(options.length - 1, 0))
  // Nothing to add from the list: the list opens and says why
  const emptyListText = availableProperties.length
    ? null
    : savedFailed
      ? 'הנכסים השמורים לא נטענו. אפשר להדביק קישור למודעה ביד 2.'
      : hasSaved
        ? 'כל הנכסים השמורים כבר בהשוואה. אפשר להדביק קישור למודעה ביד 2.'
        : 'אין נכסים שמורים. אפשר להדביק קישור למודעה ביד 2.'
  const showList = isOpen && !chosen &&
    (isLink || Boolean(emptyListText) || options.length > 0 || terms.length > 0)

  function resetField() {
    setQuery('')
    setChosenId(null)
    setHighlight(0)
  }

  function openLimitNotice(request) {
    setStatus(null)
    setLimitRequest({ ...request, key: selectionKey })
    onLimitReached?.()
  }

  function closeLimitNotice() {
    setLimitRequest(null)
  }

  function addCandidate(property) {
    setIsOpen(false)
    if (atLimit) {
      setChosenId(property.id)
      setQuery(property.title)
      openLimitNotice({ source: 'list', candidateId: property.id })
      return
    }
    onAdd(property.id)
    resetField()
    setStatus({ ok: true, message: addedMessage(property) })
  }

  async function addFromLink(link, replaceId = null) {
    setIsOpen(false)
    setIsLoading(true)
    setStatus(null)
    // At the limit (and no replacement chosen) this returns early with
    // `limit`, before any server call, so no credit is used
    const result = await onAddFromLink(link, replaceId)
    setIsLoading(false)

    if (result.limit) {
      openLimitNotice({ source: 'link', link })
      return
    }

    closeLimitNotice()
    setStatus(result)
    if (result.ok) resetField()
  }

  function handleSubmit(event) {
    event.preventDefault()
    if (isLoading) return

    if (isLink) {
      addFromLink(query)
      return
    }
    if (chosen) {
      addCandidate(chosen)
      return
    }
    if (options.length && (isOpen || terms.length)) {
      addCandidate(options[activeIndex])
      return
    }
    // No match: the list closes and the same words stay under the field
    if (terms.length) {
      setIsOpen(false)
      setStatus({ ok: false, noMatch: true, message: NO_MATCH_MESSAGE })
      return
    }
    // Empty field: open the list so there is something to choose from
    setIsOpen(true)
    inputRef.current?.focus()
  }

  function handleReplace(replaceId) {
    if (!activeLimit) return

    if (activeLimit.source === 'link') {
      addFromLink(activeLimit.link, replaceId)
      return
    }

    const candidate = properties.find(
      property => property.id === activeLimit.candidateId
    )
    if (!candidate) return
    const replaced = properties.find(property => property.id === replaceId)
    onReplace(replaceId, candidate.id)
    resetField()
    closeLimitNotice()
    setStatus({ ok: true, message: addedMessage(candidate, replaced) })
  }

  function handleKeyDown(event) {
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      if (!isOpen) {
        setIsOpen(true)
        return
      }
      setHighlight(Math.min(activeIndex + 1, options.length - 1))
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      setHighlight(Math.max(activeIndex - 1, 0))
    } else if (event.key === 'Escape' && isOpen) {
      event.preventDefault()
      setIsOpen(false)
    }
  }

  const limitCandidate = activeLimit?.source === 'list'
    ? properties.find(property => property.id === activeLimit.candidateId)
    : null
  // The field's placeholder says how to search, so the line under it shows
  // only a message: the count is shown only by "x מתוך 3 נכסים" above the cards
  const helperText = atLimit
    ? 'ההשוואה מלאה. להוספת נכס יש להחליף או להסיר נכס קיים.'
    : ''
  // One message at a time: no help while the "full" notice says it, and no
  // "no match" line while the open list says it
  const lineText = status
    ? (status.noMatch && showList ? '' : status.message)
    : activeLimit ? '' : helperText
  const lineTone = status && lineText ? (status.ok ? 'success' : 'error') : 'help'

  return (
    <div className="compare-picker" data-reveal>
      <form
        className="compare-picker-form"
        onSubmit={handleSubmit}
        aria-busy={isLoading}
      >
        <label htmlFor="compare-property-search">
          הוספת נכס להשוואה
        </label>
        <div className="compare-picker-controls">
          <div
            className="compare-combobox"
            onBlur={event => {
              if (!event.currentTarget.contains(event.relatedTarget)) {
                setIsOpen(false)
              }
            }}
          >
            <span className="compare-combobox-icon" aria-hidden="true">
              {isLink ? <Link2 size={17} /> : <Search size={17} />}
            </span>
            <input
              ref={inputRef}
              id="compare-property-search"
              type="text"
              role="combobox"
              autoComplete="off"
              spellCheck="false"
              placeholder="הוספת נכס: חיפוש לפי עיר, שכונה או כתובת, או קישור מיד 2"
              value={query}
              disabled={isLoading}
              dir={isLink ? 'ltr' : undefined}
              aria-expanded={showList}
              aria-controls={listboxId}
              aria-autocomplete="list"
              aria-activedescendant={showList && options.length
                ? `${listboxId}-${activeIndex}`
                : undefined}
              aria-describedby="compare-picker-status"
              aria-invalid={status && !status.ok ? true : undefined}
              onChange={event => {
                setQuery(event.target.value)
                setChosenId(null)
                setHighlight(0)
                setIsOpen(true)
                setStatus(null)
                // A changed field is a new request: the "full" notice closes
                closeLimitNotice()
              }}
              onFocus={() => setIsOpen(true)}
              onClick={() => setIsOpen(true)}
              onKeyDown={handleKeyDown}
            />
            <button
              className="compare-combobox-toggle"
              type="button"
              tabIndex={-1}
              aria-label={showList ? 'סגירת רשימת הנכסים' : 'פתיחת רשימת הנכסים'}
              onMouseDown={event => event.preventDefault()}
              onClick={() => {
                if (chosen) resetField()
                setIsOpen(open => !open)
                inputRef.current?.focus()
              }}
            >
              <ChevronDown size={17} aria-hidden="true" />
            </button>

            {showList && (
              <ul
                id={listboxId}
                className="compare-combobox-list"
                role="listbox"
                aria-label="נכסים להוספה"
              >
                {isLink ? (
                  <li className="compare-combobox-hint" role="presentation">
                    <Link2 size={16} aria-hidden="true" />
                    לחצו על + כדי להוסיף את הנכס מהקישור.
                  </li>
                ) : emptyListText ? (
                  <li className="compare-combobox-hint" role="presentation">
                    <Info size={16} aria-hidden="true" />
                    {emptyListText}
                  </li>
                ) : options.length ? (
                  options.map((property, index) => (
                    <li
                      key={property.id}
                      id={`${listboxId}-${index}`}
                      className={`compare-combobox-option${index === activeIndex ? ' is-active' : ''}`}
                      role="option"
                      aria-selected={index === activeIndex}
                      onMouseDown={event => event.preventDefault()}
                      onMouseEnter={() => setHighlight(index)}
                      onClick={() => addCandidate(property)}
                    >
                      <PropertyThumbnail src={property.imageUrl} />
                      <span className="compare-combobox-option-text">
                        <span>{property.title}</span>
                        <small>
                          <span className="financial-number">
                            {formatCurrency(property.price)}
                          </span>
                          {property.rooms ? ` · ${property.rooms} חדרים` : ''}
                        </small>
                      </span>
                    </li>
                  ))
                ) : (
                  <li className="compare-combobox-hint is-error" role="presentation">
                    <CircleAlert size={16} aria-hidden="true" />
                    {NO_MATCH_MESSAGE}
                  </li>
                )}
              </ul>
            )}
          </div>
          <button
            className="compare-add-button is-icon-only"
            type="submit"
            disabled={isLoading || (!availableProperties.length && !isLink)}
            aria-haspopup={atLimit ? 'dialog' : undefined}
            aria-label={isLoading ? 'טוען…' : 'הוספה'}
            title={isLoading ? 'טוען…' : 'הוספה'}
          >
            {isLoading ? (
              <Loader2 className="animate-spin" size={20} aria-hidden="true" />
            ) : (
              <Plus size={20} aria-hidden="true" />
            )}
          </button>
        </div>
        <NoticeLine
          key={lineText || 'empty'}
          id="compare-picker-status"
          tone={lineTone}
          className={lineTone === 'help' ? '' : 'compare-link-status'}
          role="status"
          aria-live="polite"
          hidden={!lineText}
        >
          {lineText}
        </NoticeLine>
        {emptyNotice && !lineText && (
          <NoticeLine tone="info">{emptyNotice}</NoticeLine>
        )}
      </form>

      {activeLimit && (
        <CompareLimitNotice
          key={activeLimit.source}
          maxProperties={maxProperties}
          candidateLabel={activeLimit.source === 'list'
            ? shortLabel(limitCandidate)
            : 'הנכס מהקישור'}
          selectedProperties={selectedProperties}
          isBusy={isLoading}
          onReplace={handleReplace}
          onClose={closeLimitNotice}
        />
      )}
    </div>
  )
}

/**
 * The add field while the page loads: the bar as it is, with grey bars in
 * place of the field and the add button (the line under the bar is empty
 * until a message comes).
 */
export function PropertyPickerSkeleton() {
  return (
    <div className="compare-picker" aria-hidden="true">
      <div className="compare-picker-form">
        <label>הוספת נכס להשוואה</label>
        <div className="compare-picker-controls">
          <Skeleton className="compare-picker-skeleton-field" height={48} radius={12} />
          <Skeleton width={48} height={48} radius={12} />
        </div>
      </div>
    </div>
  )
}
