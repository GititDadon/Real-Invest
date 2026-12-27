import { Search, Sparkles, X } from 'lucide-react'

export default function DashboardHero({
  name,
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
      <h1>שלום{name ? ', ' + name : ''}</h1>
      <p>כאן מתחיל החיפוש אחר ההשקעה שמתאימה לך</p>
      <form
        role="search"
        onSubmit={(e) => {
          e.preventDefault()
          onSearch(e.currentTarget.elements.query.value.trim())
        }}
      >
        <Search size={22} aria-hidden="true" />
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
        <label className="rd-switch">
          <input type="checkbox" role="switch" checked={enabled} onChange={onToggle}
            aria-label="חיפוש AI" aria-describedby="rd-ai-notice" />
          חיפוש AI <Sparkles size={16} aria-hidden="true" />
        </label>
        <button disabled={busy} className="rd-primary">
          {busy ? 'מחפש…' : 'חיפוש'}
        </button>
      </form>
      <small id="rd-ai-notice" hidden={!enabled}>
        בחיפוש AI הטקסט נשלח לשירות חיצוני. אין להזין פרטים אישיים.
      </small>
      {children}
    </section>
  )
}
