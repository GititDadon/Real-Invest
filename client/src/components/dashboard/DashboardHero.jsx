import { ArrowLeft, Sparkle, X } from 'lucide-react'

export default function DashboardHero({
  enabled,
  onToggle,
  busy,
  draft,
  inputRef,
  onDraft,
  onSearch,
  onClear,
  children,
}) {
  return (
    <section className="rd-hero">
      <h1>מה נבדוק עבורך היום?</h1>
      <form
        role="search"
        onSubmit={(e) => {
          e.preventDefault()
          onSearch(e.currentTarget.elements.query.value.trim())
        }}
      >
        <Sparkle fill="currentColor" aria-hidden="true" />
        <input
          ref={inputRef}
          value={draft}
          onChange={(event) => onDraft(event.target.value)}
          name="query"
          type="search"
          aria-label="חיפוש נכס"
          placeholder="למשל, 4 חדרים בנתניה עד 3 מיליון"
        />
        {/* The search stays in the field while its results are shown; the X
            clears it and goes back to the default (preferred cities) */}
        {draft && (
          <button
            type="button"
            className="rd-clear"
            aria-label="ניקוי החיפוש"
            title="ניקוי החיפוש"
            onClick={onClear}
          >
            <X size={18} aria-hidden="true" />
          </button>
        )}
        <button disabled={busy} className="rd-primary" aria-label="חיפוש">
          <ArrowLeft />
        </button>
      </form>
      {/* A message about the search itself (e.g. not understood) */}
      {children}
      <div className="rd-ai-option">
        <label>
          <input type="checkbox" checked={enabled} onChange={onToggle} />{' '}
          חיפוש AI
        </label>
        <small>
          בהפעלה, טקסט החיפוש יישלח לשירות AI חיצוני, לכן אל תכתבו בו פרטים אישיים.
        </small>
      </div>
    </section>
  )
}
