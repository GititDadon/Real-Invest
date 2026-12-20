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
        <button className="rd-primary" aria-label="חיפוש">
          <ArrowLeft />
        </button>
      </form>
      <div className="rd-modes">
        {modes.map(([id, label, Icon]) => (
          <button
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
