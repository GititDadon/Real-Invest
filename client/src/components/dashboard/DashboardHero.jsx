import {
  ArrowLeft,
  Search,
  Calculator,
  SlidersHorizontal,
  Sparkle,
} from 'lucide-react'

const modes = [
  ['search', 'מציאת השקעה', Search],
  ['deal', 'ניתוח עסקה', Calculator],
  ['scenario', 'בדיקת תרחיש', SlidersHorizontal],
]

export default function DashboardHero({
  enabled,
  onToggle,
  busy,
  draft,
  onDraft,
  mode,
  onMode,
  onSearch,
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
          value={draft}
          onChange={(event) => onDraft(event.target.value)}
          name="query"
          type="search"
          aria-label="חיפוש נכס"
          placeholder="למשל, 4 חדרים בנתניה עד 3 מיליון"
        />
        <button disabled={busy} className="rd-primary" aria-label="חיפוש">
          <ArrowLeft />
        </button>
      </form>
      {mode === 'search' && (
        <div className="rd-ai-option">
          <label>
            <input type="checkbox" checked={enabled} onChange={onToggle} />{' '}
            חיפוש AI
          </label>
          <small>
            בהפעלה, טקסט החיפוש יישלח ל־Groq. השתמשו בנתוני דוגמה בלבד.
          </small>
        </div>
      )}
      <div className="rd-modes">
        {modes.map(([id, label, Icon]) => (
          <button
            disabled={busy}
            key={id}
            aria-pressed={mode === id}
            onClick={() => onMode(id)}
          >
            <Icon size={20} />
            {label}
          </button>
        ))}
      </div>
    </section>
  )
}
