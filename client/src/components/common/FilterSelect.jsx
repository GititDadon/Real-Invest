import { useEffect, useId, useRef, useState } from 'react'
import { Check, ChevronDown } from 'lucide-react'
import '../../styles/filter-select.css'

// How long typed letters count as one word when jumping to a choice
const TYPE_AHEAD_MS = 600

const isLetter = (event) =>
  event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey

/**
 * A menu styled like the filter bar, in place of a native <select> (whose
 * open list the browser draws). `items` are choices ({ value, label,
 * display? }) and groups ({ group, options: [choices] }); `display` is what
 * the closed menu shows for a choice, when not its label; `count`, when
 * given, is a small number after the label. `className` goes
 * on the root (for its size in the bar).
 *
 * Keyboard and screen readers as a select-only combobox: arrows, Home and
 * End move, Enter or Space chooses, Escape closes, letters jump to a choice.
 *
 * With `searchLabel` (for a long list) the open menu starts with a search
 * box that narrows the choices by name; `searchEmpty` is said when nothing
 * matches. A letter typed on the closed menu opens it and starts the search.
 */
export default function FilterSelect({
  label,
  value,
  items,
  onChange,
  className = '',
  searchLabel = '',
  searchEmpty = 'לא נמצאו תוצאות',
}) {
  const id = useId()
  const rootRef = useRef(null)
  const triggerRef = useRef(null)
  const listRef = useRef(null)
  const searchRef = useRef(null)
  const typedRef = useRef({ text: '', at: 0 })
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  const [query, setQuery] = useState('')
  const searchable = Boolean(searchLabel)
  const text = searchable ? query.trim() : ''

  // The chosen one, from the whole list (the closed menu shows it)
  const selected =
    items
      .flatMap((item) => item.options ?? [item])
      .find((choice) => choice.value === value) ??
    (items[0]?.options?.[0] ?? items[0])

  // The choices in menu order (those that match the search), and each
  // group's place among them. While searching, a choice outside the groups
  // ("all") and groups with no match are left out.
  const choices = []
  const sections = []
  for (const item of items) {
    if (text && !item.options) continue
    const options = (item.options ?? [item]).filter(
      (choice) => !text || choice.label.includes(text),
    )
    if (!options.length) continue
    sections.push({ group: item.options ? item.group : null, start: choices.length, options })
    choices.push(...options)
  }
  const selectedIndex = Math.max(
    0,
    choices.findIndex((choice) => choice.value === value),
  )
  const listId = `${id}-list`
  const optionId = (index) => `${id}-option-${index}`

  const openMenu = (index = selectedIndex) => {
    setQuery('')
    setActive(index)
    setOpen(true)
  }

  const choose = (index) => {
    const choice = choices[index]
    setOpen(false)
    triggerRef.current?.focus()
    if (choice && choice.value !== value) onChange(choice.value)
  }

  // A new search starts from its first match
  const search = (next) => {
    setQuery(next)
    setActive(0)
  }

  // The search box takes the typing once the menu opens
  useEffect(() => {
    if (open && searchable) searchRef.current?.focus()
  }, [open, searchable])

  // Closes on a click or tap outside the menu
  useEffect(() => {
    if (!open) return undefined
    const closeOutside = (event) => {
      if (!rootRef.current?.contains(event.target)) setOpen(false)
    }
    document.addEventListener('pointerdown', closeOutside)
    return () => document.removeEventListener('pointerdown', closeOutside)
  }, [open])

  // Keeps the active choice in view while moving through the list
  useEffect(() => {
    if (!open) return
    listRef.current
      ?.querySelector(`[data-index="${active}"]`)
      ?.scrollIntoView({ block: 'nearest' })
  }, [open, active])

  // Letters typed one after another jump to the next choice they start
  const jumpTo = (event) => {
    const letter = event.key
    const now = event.timeStamp
    const recent = now - typedRef.current.at < TYPE_AHEAD_MS
    const typed = recent ? typedRef.current.text + letter : letter
    typedRef.current = { text: typed, at: now }
    const from = open ? active : selectedIndex
    // A new letter looks from the next choice; a longer word from this one
    const offset = typed.length > 1 ? 0 : 1
    for (let step = 0; step < choices.length; step += 1) {
      const index = (from + offset + step) % choices.length
      if (choices[index].label.startsWith(typed)) {
        openMenu(index)
        return
      }
    }
  }

  const handleKeyDown = (event) => {
    const last = choices.length - 1
    if (!open) {
      if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(event.key)) {
        event.preventDefault()
        openMenu()
      } else if (isLetter(event) && searchable) {
        event.preventDefault()
        openMenu()
        search(event.key)
      } else if (isLetter(event)) {
        jumpTo(event)
      }
      return
    }
    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault()
        setActive((index) => Math.min(index + 1, last))
        break
      case 'ArrowUp':
        event.preventDefault()
        setActive((index) => Math.max(index - 1, 0))
        break
      case 'Home':
        event.preventDefault()
        setActive(0)
        break
      case 'End':
        event.preventDefault()
        setActive(last)
        break
      case 'Enter':
      case ' ':
        event.preventDefault()
        choose(active)
        break
      case 'Escape':
        event.preventDefault()
        setOpen(false)
        break
      case 'Tab':
        setOpen(false)
        break
      default:
        if (isLetter(event)) jumpTo(event)
    }
  }

  // In the search box: arrows move through the matches, Enter chooses,
  // Escape closes; letters, Space, Home and End stay with the typing
  const handleSearchKeyDown = (event) => {
    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault()
        setActive((index) => Math.min(index + 1, choices.length - 1))
        break
      case 'ArrowUp':
        event.preventDefault()
        setActive((index) => Math.max(index - 1, 0))
        break
      case 'Enter':
        event.preventDefault()
        if (choices.length) choose(active)
        break
      case 'Escape':
        event.preventDefault()
        setOpen(false)
        triggerRef.current?.focus()
        break
      case 'Tab':
        setOpen(false)
        break
    }
  }

  const renderChoice = (choice, index) => {
    const isSelected = choice.value === value
    return (
      <div
        key={String(choice.value)}
        id={optionId(index)}
        data-index={index}
        role="option"
        aria-selected={isSelected}
        className={`filter-select-option${index === active ? ' is-active' : ''}`}
        onPointerMove={() => setActive(index)}
        onClick={() => choose(index)}
      >
        <span>{choice.label}</span>
        {choice.count != null && (
          <span className="filter-select-count" aria-label={`${choice.count} תוצאות`}>
            {choice.count}
          </span>
        )}
        {isSelected && (
          <Check size={16} className="filter-select-check" aria-hidden="true" />
        )}
      </div>
    )
  }

  // The listbox; its choices are drawn only when withChoices (a long list
  // only while the menu is open)
  const renderList = (listClass, withChoices, hidden = false) => (
    <div
      ref={listRef}
      id={listId}
      role="listbox"
      aria-label={label}
      className={listClass}
      hidden={hidden}
    >
      {withChoices &&
        sections.map((section, sectionIndex) =>
          section.group ? (
            <div
              key={section.group}
              role="group"
              aria-labelledby={`${id}-group-${sectionIndex}`}
              className="filter-select-group"
            >
              <div
                id={`${id}-group-${sectionIndex}`}
                role="presentation"
                className="filter-select-heading"
              >
                {section.group}
              </div>
              {section.options.map((choice, k) =>
                renderChoice(choice, section.start + k),
              )}
            </div>
          ) : (
            section.options.map((choice, k) =>
              renderChoice(choice, section.start + k),
            )
          ),
        )}
    </div>
  )

  return (
    <div
      ref={rootRef}
      className={['filter-select', open && 'is-open', className]
        .filter(Boolean)
        .join(' ')}
    >
      <div
        ref={triggerRef}
        role="combobox"
        tabIndex={0}
        aria-label={label}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-activedescendant={
          open && !searchable ? optionId(active) : undefined
        }
        className="filter-select-trigger"
        onClick={() => (open ? setOpen(false) : openMenu())}
        onKeyDown={handleKeyDown}
      >
        <span className="filter-select-value">
          {selected?.display ?? selected?.label}
        </span>
        <ChevronDown size={16} className="filter-select-chevron" aria-hidden="true" />
      </div>

      {searchable ? (
        <div className="filter-select-list has-search" hidden={!open}>
          <div className="filter-select-search">
            <input
              ref={searchRef}
              type="text"
              role="combobox"
              aria-label={searchLabel}
              aria-expanded={open}
              aria-controls={listId}
              aria-autocomplete="list"
              aria-activedescendant={
                open && choices.length ? optionId(active) : undefined
              }
              placeholder={searchLabel}
              autoComplete="off"
              value={query}
              onChange={(event) => search(event.target.value)}
              onKeyDown={handleSearchKeyDown}
            />
          </div>
          {/* A long list is drawn only while the menu is open */}
          {renderList('filter-select-options', open)}
          {open && !choices.length && (
            <p className="filter-select-empty" role="status">
              {searchEmpty}
            </p>
          )}
        </div>
      ) : (
        renderList('filter-select-list', true, !open)
      )}
    </div>
  )
}
