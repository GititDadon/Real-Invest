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
  // An English name written in small letters starts with a capital
  const shownName = name && /^[a-z]/.test(name)
    ? name[0].toUpperCase() + name.slice(1)
    : name
  return (
    <section className="rd-hero">
      {/* A small greeting ("שלום רעות,") over the heading, the question.
          Without a name there is no greeting. The name keeps its own
          direction (bdi), so an English name never moves the comma */}
      <h1>
        {shownName && (
          <><span className="rd-hello">שלום <bdi>{shownName}</bdi>,</span>{' '}</>
        )}
        <span className="rd-ask">מה נבדוק עבורך היום?</span>
      </h1>
      <form
        role="search"
        onSubmit={(e) => {
          e.preventDefault()
          onSearch(e.currentTarget.elements.query.value.trim())
        }}
      >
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
          <Sparkles size={16} aria-hidden="true" /> חיפוש AI
        </label>
        {/* A magnifier in place of the word; while searching, a small
            turning ring */}
        <button
          disabled={busy}
          className="rd-primary rd-search-btn"
          aria-busy={busy || undefined}
          aria-label={busy ? 'מחפש…' : 'חיפוש'}
          title={busy ? 'מחפש…' : 'חיפוש'}
        >
          {busy ? (
            <span className="rd-search-spin" aria-hidden="true" />
          ) : (
            <Search size={20} strokeWidth={2.25} aria-hidden="true" />
          )}
        </button>
      </form>
      <small id="rd-ai-notice" hidden={!enabled}>
        בחיפוש AI הטקסט נשלח לשירות חיצוני. אין להזין פרטים אישיים.
      </small>
      {children}
    </section>
  )
}
