import { useState } from 'react'
import { Link2, Loader2 } from 'lucide-react'

/**
 * Loads a property from a pasted Yad2 link, for this analysis only
 * (it is not added to the saved properties).
 * `onSubmit(link)` resolves to { ok, message }.
 */
export default function PropertyLinkForm({ onSubmit }) {
  const [link, setLink] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [result, setResult] = useState(null)

  async function handleSubmit(event) {
    event.preventDefault()
    if (isLoading || !link.trim()) return

    setIsLoading(true)
    setResult(null)
    const outcome = await onSubmit(link.trim())
    setResult(outcome)
    setIsLoading(false)
    if (outcome.ok) setLink('')
  }

  return (
    <form className="analysis-link-form" onSubmit={handleSubmit} noValidate>
      <label className="analysis-field-label" htmlFor="analysis-link">
        או ניתוח נכס מקישור ביד 2
      </label>
      <div className="analysis-link-row">
        <input
          id="analysis-link"
          className="analysis-link-input"
          type="url"
          dir="ltr"
          placeholder="https://www.yad2.co.il/realestate/item/..."
          value={link}
          onChange={event => {
            setLink(event.target.value)
            setResult(null)
          }}
        />
        <button
          className="analysis-link-button"
          type="submit"
          disabled={isLoading || !link.trim()}
          aria-busy={isLoading}
        >
          {isLoading
            ? <Loader2 className="animate-spin" size={18} aria-hidden="true" />
            : <Link2 size={18} aria-hidden="true" />}
          <span>{isLoading ? 'טוענים…' : 'טעינה'}</span>
        </button>
      </div>
      {result && (
        <p
          className={`analysis-link-status ${result.ok ? 'is-success' : 'is-error'}`}
          role={result.ok ? 'status' : 'alert'}
        >
          {result.message}
        </p>
      )}
    </form>
  )
}
