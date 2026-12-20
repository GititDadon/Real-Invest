import { ArrowLeft, Sparkles } from 'lucide-react'
import money from '../../utils/formatCurrency'

const labels = {
  maxPrice: 'הגדלת מחיר מרבי', minPrice: 'הפחתת מחיר מינימלי',
  maxRooms: 'הגדלת מספר חדרים מרבי', minRooms: 'הפחתת מספר חדרים מינימלי',
  minYield: 'גמישות בתשואה ברוטו',
}
function format(key, value) {
  return key.endsWith('Price') ? money(value) : key === 'minYield' ? value + '%' : value + ' חדרים'
}
export default function SmartRecommendations({ options, onApply }) {
  if (!options.length) return null
  return (
    <section className="rd-recommendations" aria-label="חלופות חיפוש">
      <h2><Sparkles size={20} /> אפשרויות קרובות לחיפוש שלך</h2>
      <p>לא נמצאה התאמה מלאה ברשימה שנטענה. כל חלופה משנה תנאי אחד בלבד.</p>
      <div className="rd-recommendation-grid">
        {options.map(option => (
          <button type="button" key={option.key} onClick={() => onApply(option.filters)}>
            <strong>{labels[option.key]}</strong>
            <span>{format(option.key, option.current)} ← {format(option.key, option.next)}</span>
            <span>{option.count === 1 ? 'נכס אחד' : option.count + ' נכסים'} <ArrowLeft size={17} /></span>
          </button>
        ))}
      </div>
      <small>החלופות אינן המלצת השקעה או אישור מימון.</small>
    </section>
  )
}
