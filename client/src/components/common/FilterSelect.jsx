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
 * the closed menu shows for a choice, when not its label. `className` goes
 * on the root (for its size in the bar).
 *
 * Keyboard and screen readers as a select-only combobox: arrows, Home and
 * End move, Enter or Space chooses, Escape closes, letters jump to a choice.
 */
export default function FilterSelect({
  label,
  value,
  items,
  onChange,
  className = '',
}) {
  const id = useId()
  const rootRef = useRef(null)
  const triggerRef = useRef(null)
  const listRef = useRef(null)
  const typedRef = useRef({ text: '', at: 0 })
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)

  // The choices in menu order, and each group's place among them
  const choices = []
  const sections = []
  for (const item of items) {
    const options = item.options ?? [item]
    sections.push({ group: item.options ? item.group : null, start: choices.length, options })
    choices.push(...options)
  }
  const selectedIndex = Math.max(
    0,
    choices.findIndex((choice) => choice.value === value),
  )
  const selected = choices[selectedIndex]
  const listId = `${id}-list`
  const optionId = (index) => `${id}-option-${index}`

  const openMenu = (index = selectedIndex) => {
    setActive(index)
    setOpen(true)
  }

  const choose = (index) => {
    const choice = choices[index]
    setOpen(false)
    triggerRef.current?.focus()
    if (choice && choice.value !== value) onChange(choice.value)
  }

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
        {isSelected && (
          <Check size={16} className="filter-select-check" aria-hidden="true" />
        )}
      </div>
    )
  }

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
        aria-activedescendant={open ? optionId(active) : undefined}
        className="filter-select-trigger"
        onClick={() => (open ? setOpen(false) : openMenu())}
        onKeyDown={handleKeyDown}
      >
        <span className="filter-select-value">
          {selected?.display ?? selected?.label}
        </span>
        <ChevronDown size={16} className="filter-select-chevron" aria-hidden="true" />
      </div>

      <div
        ref={listRef}
        id={listId}
        role="listbox"
        aria-label={label}
        className="filter-select-list"
        hidden={!open}
      >
        {sections.map((section, sectionIndex) =>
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
    </div>
  )
}
