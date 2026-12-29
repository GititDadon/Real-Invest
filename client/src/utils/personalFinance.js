import { acquisitionCosts } from './acquisitionCosts.js'
import { advisorDecision, personalFit } from './advisorFit.js'
import money from './formatCurrency.js'
// Only recognize explicit Hebrew equity amounts; never reuse old financing metrics.
export function personalInputs(q, inputs) {
  const normalized = q.replace(/מיליון וחצי/g, '1.5 מיליון')
  const match = normalized.match(
    /הון\s+עצמי\s+(?:של\s+)?(\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d+(?:\.\d+)?)\s*(מיליון|אלף)?(?![\d,.])/,
  )
  if (!match) return null
  const available =
    Number(match[1].replaceAll(',', '')) *
    (match[2] === 'מיליון' ? 1e6 : match[2] === 'אלף' ? 1000 : 1)
  const price = +inputs.purchasePrice
  if (
    !Number.isFinite(available) ||
    available < 0 ||
    !Number.isFinite(price) ||
    price <= 0
  )
    return null
  const costs = acquisitionCosts(inputs)
  const known = costs?.known ?? 0
  const equity = Math.min(price, Math.max(0, available - known))
  return { ...inputs, equity, availableCapital: available }
}
export function equityQuestion(q, inputs, target = 4.5, profile = {}, plot = false) {
  const next = personalInputs(q, inputs)
  if (!next) return null
  const { equity, availableCapital: available } = next
  const price = +next.purchasePrice
  const costs = acquisitionCosts(next),
    known = costs?.known ?? 0
  const d = advisorDecision(next, target, plot)
  const fit = personalFit(d, profile, target, available)
  const loan = price - equity
  const gap = Math.max(0, price * 0.5 + known - available)
  const flow = d?.metrics.full?.monthlyCashFlow
  const verdict =
    gap > 0
      ? 'פער מימון בתרחיש 50%'
      : flow == null
        ? 'אין מספיק מידע להערכת ההשקעה'
        : flow < 0
          ? 'ההשקעה דורשת השלמה חודשית'
          : !costs?.complete
            ? 'תזרים ראשוני חיובי או מאוזן, אך הכדאיות טרם נקבעה'
            : 'תזרים לא שלילי לפי ההנחות; נדרשת בדיקת התאמה וסיכון'
  return [
    verdict,
    `הון זמין: ${money(available)}. עלויות רכישה ידועות: ${!costs?.complete && known === 0 ? 'טרם הוזנו' : money(known)}${costs?.complete ? '' : ' (חלקי; עלויות חסרות אינן אפס)'}.`,
    `הלוואה נדרשת לפי ההון שנותר: ${money(loan)} (${((loan / price) * 100).toFixed(1)}% ממחיר הנכס).`,
    `בתרחיש מימון של 50%: ${gap > 0 ? 'חסר הון של ' + money(gap) : 'אין פער לפי העלויות הידועות'}. זו הנחת סימולציה, לא אישור מימון.`,
    d?.metrics.full
      ? `תזרים חודשי מחושב מחדש: ${money(d.metrics.full.monthlyCashFlow)}. ${d.metrics.full.monthlyCashFlow < 0 ? 'נדרשת השלמה חודשית מהכיס.' : 'התזרים אינו שלילי לפי ההנחות.'}`
      : 'אין מספיק נתונים לחישוב תזרים.',
    fit?.score != null
      ? `ציון התאמה אישי להשקעה: ${fit.score}/100 (כיסוי ${fit.coverage}%).`
      : 'אין מספיק נתונים לציון התאמה אישי להשקעה.',
    'יש לאמת את סוג הרכישה, מגבלת המימון והעלויות לפני החלטה.',
  ]
    .filter(Boolean)
    .join('\n\n')
}
