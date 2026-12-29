import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Lock } from 'lucide-react'
import { NoticeLine } from './Notice'
import { formatAmount } from './amountText'
import '../../styles/locked-field.css'

// As long as the site's other passing messages (docs/MESSAGES_DESIGN.md)
const NOTE_VISIBLE_MS = 7000

/**
 * The equity from the investor profile, shown in a locked field (the deal
 * analyzer, the smart advisor). It cannot be typed in: a click or focus on
 * it shows an orange line that equity changes in the profile only, with a
 * link there. The line pops up and fades away after 7 seconds, like the
 * site's other passing messages; another click shows it again.
 * `children` go inside the field's frame (e.g. the ₪ sign).
 */
export default function LockedEquityInput({
  id,
  value,
  className = '',
  frameClassName = '',
  children,
}) {
  // Counts the times the line was asked for: a new count shows it afresh
  const [told, setTold] = useState(0)
  const amount = value === '' || value == null ? NaN : Number(value)
  const noteId = id + '-locked'
  const tell = () => setTold(count => count + 1)

  useEffect(() => {
    if (!told) return undefined
    const timer = setTimeout(() => setTold(0), NOTE_VISIBLE_MS)
    return () => clearTimeout(timer)
  }, [told])
  return (
    <>
      <div className={['locked-field', frameClassName].filter(Boolean).join(' ')}>
        <input
          id={id}
          type="text"
          dir="ltr"
          readOnly
          aria-readonly="true"
          aria-describedby={told ? noteId : undefined}
          title="את ההון העצמי אפשר לשנות בפרופיל בלבד"
          className={['locked-field-input', className].filter(Boolean).join(' ')}
          value={formatAmount(amount)}
          placeholder="לא הוזן בפרופיל"
          onFocus={tell}
          onClick={tell}
          onKeyDown={tell}
        />
        <Lock className="locked-field-icon" size={15} aria-hidden="true" />
        {children}
      </div>
      {told > 0 && (
        <NoticeLine
          key={told}
          tone="warning"
          id={noteId}
          className="locked-field-note"
          role="status"
        >
          <Lock size={14} aria-hidden="true" />
          {/* One run of text, so the link flows after the sentence */}
          <span>
            את ההון העצמי אפשר לשנות בפרופיל בלבד.{' '}
            <Link to="/profile">מעבר לפרופיל</Link>
          </span>
        </NoticeLine>
      )}
    </>
  )
}
