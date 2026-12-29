import { useLayoutEffect, useRef, useState } from 'react'
import {
  caretAfter,
  cleanAmount,
  formatAmount,
  groupAmount,
  keptBefore,
  parseAmount,
} from './amountText'

// Anything but digits, a decimal point and thousands separators
const FOREIGN = /[^\d.,]/

// A text field with thousands separators. A value changed from outside
// (reload after a conflict, restored draft) replaces what is shown.
// onChange gets a number, or null when the field is emptied.
// With onReject, text with other characters (-, +, letters) is refused
// and onReject is called; without it they are dropped silently.
export default function AmountInput({ value, onChange, onReject, ...props }) {
  const ref = useRef(null)
  const caret = useRef(null)
  const [shown, setShown] = useState(() => ({ value, text: formatAmount(value) }))
  if (!Object.is(shown.value, value)) {
    setShown({ value, text: formatAmount(value) })
  }

  useLayoutEffect(() => {
    if (caret.current === null || document.activeElement !== ref.current) return
    const position = caretAfter(shown.text, caret.current)
    ref.current.setSelectionRange(position, position)
    caret.current = null
  }, [shown.text])

  return (
    <input
      {...props}
      ref={ref}
      type="text"
      inputMode="decimal"
      autoComplete="off"
      value={shown.text}
      onChange={(event) => {
        const { value: raw, selectionStart } = event.target
        if (onReject && FOREIGN.test(raw)) {
          onReject()
          return
        }
        const clean = cleanAmount(raw)
        const next = parseAmount(clean)
        caret.current = keptBefore(raw, selectionStart ?? raw.length)
        setShown({ value: next, text: groupAmount(clean) })
        onChange(next)
      }}
    />
  )
}
