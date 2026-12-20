import money from '../../utils/formatCurrency'
const errors = {
  quota: 'מכסת הבקשות מוגבלת כרגע.',
  unsupported: 'לא ניתן לפרש את כל תנאי הבקשה.',
  invalid_key: 'Groq דחה את המפתח.',
  missing_key: 'מפתח Groq חסר בשרת.',
  query: 'יש להזין בין 2 ל־350 תווים.',
}
export default function SearchSummary({ state, clear }) {
  if (!state) return null
  if (state.loading) return <p role="status">מפענחים את בקשת החיפוש…</p>
  if (state.error)
    return (
      <p role="status">
        {errors[state.error] || 'שירות ה־AI אינו זמין.'} הופעל חיפוש מקומי.
        ייתכן שחלק מהתנאים לא זוהו.
      </p>
    )
  const f = state.filters
  const tags = [
    ...f.places,
    f.region,
    f.minRooms &&
      (f.minRooms === f.maxRooms
        ? f.minRooms + ' חדרים'
        : 'מ־' + f.minRooms + ' חדרים'),
    f.maxRooms && f.minRooms !== f.maxRooms && 'עד ' + f.maxRooms + ' חדרים',
    f.minPrice !== null && 'מ־' + money(f.minPrice),
    f.maxPrice !== null && 'עד ' + money(f.maxPrice),
    f.myBudget && 'בתקציב שלי',
    f.equity !== null && 'הון עצמי ' + money(f.equity),
    f.positive && 'תזרים חיובי',
    f.minYield !== null && 'תשואה ברוטו מ־' + f.minYield + '%',
  ]
  return (
    <div className="rd-ai-summary" role="status">
      <b>{state.source === 'local' ? 'RealVest · חיפוש מקומי' : 'RealVest AI'}{state.adjusted ? ' · תנאים מעודכנים' : ''}</b> {tags.filter(Boolean).join(' · ')}
      <button type="button" onClick={clear}>
        מעבר לחיפוש מקומי
      </button>
    </div>
  )
}
