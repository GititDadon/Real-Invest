import { Link } from 'react-router-dom'
import { calculateMortgagePayment } from '../../utils/investmentCalculations.js'
import { equityQuestion, personalInputs } from '../../utils/personalFinance.js'
import { costFields, acquisitionCosts } from '../../utils/acquisitionCosts'
import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, Sparkles, X, Send } from 'lucide-react'
import { advisorDecision, personalFit, projection, goals, householdSurplus } from '../../utils/advisorFit'
import FitRing from './FitRing'
import LockedEquityInput from '../common/LockedEquityInput'
import styles from './InvestmentAdvisor.module.css'
import './InvestmentAdvisor.css'
import {
  advisorAnswer,
  advisorInputs,
  localTopic,
  investmentBrief,
  rentConfidence,
  stressAdvice,
  flowComparison,
  missingProfile,
} from '../../utils/advisor'
import money from '../../utils/formatCurrency'
import api from '../../services/api'
import {
  estimateFromCbs,
  describeRentEstimate,
} from '../../utils/rentEstimate.js'

function financingSummary(draft) {
  const {
    purchasePrice,
    equity,
    monthlyExpenses,
    interestRate,
    mortgageYears,
  } = draft
  const valid = [
    purchasePrice,
    equity,
    monthlyExpenses,
    interestRate,
    mortgageYears,
  ].every((n) => n != null && n !== '' && Number.isFinite(+n) && +n >= 0)
  if (
    !valid ||
    !+purchasePrice ||
    +equity > +purchasePrice ||
    +interestRate > 100 ||
    !Number.isInteger(+mortgageYears) ||
    +mortgageYears < 1 ||
    +mortgageYears > 50
  )
    return null
  const loan = +purchasePrice - +equity
  const payment = calculateMortgagePayment(loan, +interestRate, +mortgageYears)
  return { loan, payment, balance: Math.ceil(payment + +monthlyExpenses) }
}

const topics = [
  ['overview', 'האם ההשקעה משתלמת?'],
  ['yield', 'איך מחושבת התשואה?'],
  ['equity', 'כמה הון עצמי נדרש?'],
  ['fit', 'האם ההשקעה מתאימה לפרופיל שלי?'],
  ['risk', 'מהם הסיכונים?'],
  ['improve', 'איך לשפר את ההשקעה?'],
]
const fields = [
  ['equity', 'הון עצמי (₪)'],
  ['monthlyExpenses', 'הוצאות הנכס לחודש (₪)'],
  ['interestRate', 'ריבית שנתית (%)'],
  ['mortgageYears', 'שנות הלוואה'],
]
export default function InvestmentAdvisor({
  item,
  inputs: deal,
  plot = false,
  profile,
  searchEquity,
  saved,
  onClose,
  onAnalyze,
}) {
  const inputs = advisorInputs(plot ? {
    ...deal, monthlyRent: 0, monthlyExpenses: '', rentEstimate: null, rentSource: 'none',
  } : deal, profile, searchEquity)
  const [growth, setGrowth] = useState(0)
  const growthOnly = profile.investmentGoal === 'value_appreciation'
  const [rooms, setRooms] = useState(saved?.rooms ?? '')
  const missingRooms = !(Number(item.rooms) > 0)
  const subject =
    missingRooms && rooms ? { ...item, rooms: Number(rooms) } : item
  const stored =
    inputs.monthlyRent != null &&
    inputs.monthlyRent !== '' &&
    +inputs.monthlyRent >= 0
  const [draft, setDraft] = useState(() => ({
    ...inputs,
    monthlyRent: plot ? 0 : saved?.manual ?? (stored ? inputs.monthlyRent : ''),
  }))
  const [target, setTarget] = useState(4.5)
  const [tab, setTab] = useState('overview')
  const [question, setQuestion] = useState('')
  const [answer, setAnswer] = useState(null)
  const [busy, setBusy] = useState(false)
  const [edited, setEdited] = useState(!plot && saved?.manual != null)
  const [editing, setEditing] = useState(false)
  const dialog = useRef(null)
  const estimate = stored
    ? inputs.rentEstimate
    : rooms
      ? estimateFromCbs(subject)
      : null
  const rent = edited || stored ? draft.monthlyRent : (estimate?.amount ?? '')
  const calculation = {
    ...draft,
    riskTolerance: profile.riskTolerance,
    monthlyRent: rent,
    rentSource: edited ? 'user' : inputs.rentSource,
    rentEstimate: estimate,
  }
  const funding = financingSummary(draft)
  const financingRef = useRef(null)
  const rentRef = useRef(null)
  const needsRent = rent === '' || +rent < 0
  const needsEquity = draft.equity == null || draft.equity === ''
  function completeInputs() {
    if (needsRent) {
      rentRef.current?.focus()
    } else {
      financingRef.current.open = true
      const invalid = financingRef.current.querySelector('input:invalid')
      const field = invalid ?? financingRef.current.querySelector('input')
      field?.focus()
    }
  }
  const rentNote = plot ? 'מגרש ללא הכנסות משכירות' : edited
    ? 'שכירות בהזנה ידנית'
    : inputs.rentSource === 'estimate'
      ? describeRentEstimate(estimate)?.source
      : stored
        ? 'שכירות מנתוני ההשקעה'
        : ''
  const answerRef = useRef(null)
  useEffect(() => {
    if (answer && tab === 'chat')
      answerRef.current?.scrollIntoView({ block: 'start' })
  }, [answer, tab])

  useEffect(() => {
    const el = dialog.current
    el.showModal()
    return () => el.close()
  }, [])
  const confidence = rentConfidence(calculation)
  const result = advisorDecision(calculation, target, plot)
  const fit = personalFit(result, profile, target, draft.availableCapital)
  const outlook = growth === 0 && fit ? fit.base : projection(result, profile.investmentYears, growth)
  const noRent = rent !== '' && +rent === 0
  const saleNote = outlook
    ? 'לאיזון לאחר ' + outlook.years + ' שנים נדרש מחיר מכירה של לפחות ' +
      money(Math.max(0, Math.ceil(outlook.breakEvenPrice))) + ' לפי העלויות הידועות.'
    : 'לחישוב מחיר מכירה לאיזון יש להשלים את טווח ההשקעה ונתוני התזרים והמימון.'
  const returnNote = outlook?.totalReturn != null
    ? 'תשואה מצטברת על כלל ההון שהוזרם: ' + outlook.totalReturn.toFixed(1) + '%.'
    : outlook?.missingCosts.length ? 'התשואה המצטברת תוצג לאחר השלמת עלויות הרכישה.' : ''
  const simulationNote = outlook
    ? 'בשינוי שווי שנתי של ' + growth + '% למשך ' + outlook.years +
      ' שנים, הרווח הכולל לפי העלויות הידועות הוא ' + money(outlook.profit) + '. ' + saleNote + ' ' + returnNote
    : saleNote
  const brief = result && investmentBrief({ ...result, base: fit?.base }, calculation, profile, target)
  const metrics = result?.metrics,
    scenarios = result?.stress
  const missing = missingProfile(profile)
  const flowNote = flowComparison(deal, calculation, metrics?.full)
  const showScore = Number.isFinite(fit?.score)
  const confidenceLabel = calculation.rentSource !== 'estimate'
    ? 'שכירות שהוזנה · לא אומתה'
    : 'אמינות אומדן השכירות · ' + (brief?.weak ? 'נמוכה'
      : estimate?.method === 'comparables' ? 'בינונית' : 'מוגבלת')
  const costs = result?.costs ?? acquisitionCosts(draft)
  const personalGap =
    draft.availableCapital == null
      ? null
      : Math.max(
          0,
          +draft.purchasePrice * 0.5 +
            (costs?.known ?? 0) -
            draft.availableCapital,
        )
  const updateCost = (key, value) => {
    setDraft((d) => {
      const next = { ...d, acquisition: { ...d.acquisition, [key]: value } }
      return d.availableCapital == null
        ? next
        : {
            ...next,
            equity: Math.min(
              +next.purchasePrice,
              Math.max(
                0,
                d.availableCapital - (acquisitionCosts(next)?.known ?? 0),
              ),
            ),
          }
    })
    setAnswer(null)
  }
  const update = (key, value) => {
    setDraft((d) => ({
      ...d,
      [key]: value,
      ...(key === 'equity' ? { availableCapital: null } : {}),
    }))
    setAnswer(null)
    if (key === 'monthlyRent') {
      setEditing(true)
      setEdited(true)
    }
  }
  const local = (id, label) => {
    let text = plot || noRent ? saleNote : advisorAnswer(id, calculation, target)
    if (brief) {
      if (id === 'overview')
        text = [brief.headline, brief.reason, brief.highlights, brief.actions[0]].filter(Boolean).join(
          '\n\n',
        )
      if (id === 'improve')
        text = [
          brief.ceiling > 0 && 'מחיר תיאורטי ליעד ברוטו של ' +
            target +
            '% הוא ' +
            money(brief.ceiling) +
            '. אין כאן הערכת שווי שוק.',
          ...brief.actions,
        ].filter(Boolean).join('\n\n')
      if (id === 'risk' && scenarios) {
        const worst = scenarios.rows.reduce((a, b) =>
          a.cash <= b.cash ? a : b,
        )
        text = [
          'הסיכון התזרימי הגדול ביותר בסימולציה הוא ' + worst.name + '.',
          'התזרים החודשי במקרה זה הוא ' + money(worst.cash) + '.',
          stressAdvice(worst, metrics.full.monthlyCashFlow),
        ].join('\n\n')
      }
      if (id === 'fit') text = brief.fit
      if (id === 'rent')
        text =
          'השכירות בחישוב היא ' + money(+rent) + ' לחודש. ' + (rentNote || '')
    }
    if (['overview', 'fit', 'improve'].includes(id) && (growthOnly || noRent || profile.investmentGoal === 'both')) {
      const context = id === 'fit' ? brief?.fit : brief?.reason
      text = [context, simulationNote, !growthOnly && !noRent && brief?.actions[0]].filter(Boolean).join('\n')
    }
    if (growthOnly && id === 'yield' && result && !outlook)
      text = 'תשואת השכירות ברוטו היא ' + result.metrics.grossYield.toFixed(2) + '%. ' + saleNote
    if (id === 'yield' && outlook && !noRent) {
      text = 'תשואת השכירות השנתית ברוטו היא ' + metrics.grossYield.toFixed(2) +
        '%. ' + simulationNote
    }
    if (noRent && ['risk', 'yield', 'rent', 'equity'].includes(id)) {
      text = ['הסימולציה מניחה שאין הכנסות משכירות.', funding && 'עלות החזקה חודשית כולל החזר הלוואה: ' + money(funding.balance),
        id === 'equity' && costs?.equity != null && 'הון נדרש לפי העלויות הידועות: ' + money(costs.equity),
        saleNote].filter(Boolean).join('\n')
    }
    const action = {
      overview: growthOnly || noRent ? 'השוו את מחיר האיזון לעסקאות מכירה דומות באזור.' : 'בדקו את השכירות מול חוזה עדכני ואת הוצאות הנכס בפועל.',
      yield: 'השוו את השכירות לדירות דומות באזור לפני קביעת מחיר ההצעה.',
      equity: 'השלימו את עלויות הרכישה ובדקו כמה הון יישאר למימון הנכס.',
      fit: missing.length
        ? 'השלימו את הפרופיל כדי לדייק את ההשוואה.'
        : 'בדקו כמה יישאר בתקציב החודשי לאחר ההחזר.',
    }[id]
    setAnswer({
      question: label,
      text,
      action,
    })
  }
  async function ask(e) {
    e.preventDefault()
    const q = question.trim()
    if (!q || busy) return
    if (/עליית ערך|ירידת ערך|שווי עתידי|רווח כולל|תשואה כוללת|מחיר מכירה/.test(q)) {
      setAnswer({ question: q, text: simulationNote })
      setQuestion('')
      return
    }
    const known = topics.find(([id]) => id === localTopic(q))
    if (known) {
      local(...known)
      setQuestion('')
      return
    }
    const personal = equityQuestion(q, calculation, target, profile, plot)
    if (personal) {
      setDraft(personalInputs(q, calculation))
      setAnswer({ question: q, text: personal })
      setQuestion('')
      return
    }
    if (/פער.*תזרים|תזרים.*(?:שונה|דשבורד|פער)/.test(q)) {
      setAnswer({ question: q, text: flowNote })
      setQuestion('')
      return
    }
    if (/מחיר מומלץ|כמה להציע|כמה כדאי לשלם|מחיר רכישה|מה המחיר/.test(q)) {
      local('improve', q)
      setQuestion('')
      return
    }
    if (/מקור השכירות|אומדן השכירות|השכירות המשוערת/.test(q)) {
      local('rent', q)
      setQuestion('')
      return
    }
    if (/הכנסה|משכורת|שכר נטו|פרופיל|מתאים לי|מתאימה לי|בתקציב/.test(q)) {
      setAnswer({
        question: q,
        text: [
          brief?.fit,
          householdSurplus(profile) !== null
            ? 'היתרה מבוססת על הכנסות והוצאות הפרופיל. אין בכך אישור מימון.'
            : 'חסרים נתוני הכנסה או הוצאות מאומתים לבדיקת היתרה החודשית.',
        ]
          .filter(Boolean)
          .join('\n\n'),
      })
      return
    }
    if (plot) {
      setAnswer({ question: q, text: 'במגרש ניתן לבדוק עלויות החזקה ושינוי שווי בלבד. ' + simulationNote })
      return
    }
    if (q.length < 2) return
    setBusy(true)
    setAnswer(null)
    try {
      const { data } = await api.post(
        '/ai/advisor',
        {
          question: q,
          context: {
            price: +draft.purchasePrice,
            grossYield: metrics?.grossYield ?? null,
            cashFlow: metrics?.full?.monthlyCashFlow ?? null,
            stressScore: scenarios?.score ?? null,
          },
        },
        { timeout: 15000 },
      )
      setAnswer({
        question: q,
        text: String(data.answer).replace(/\*\*/g, '').replace(/`/g, ''),
        ai: true,
      })
      setQuestion('')
    } catch {
      setAnswer({
        error: true,
        question: q,
        text: 'המענה החופשי אינו זמין כרגע. אפשר להמשיך עם השאלות המובנות והסימולציות ללא AI.',
      })
    } finally {
      setBusy(false)
    }
  }
  const close = () =>
    onClose({
      rooms,
      manual: edited && rent !== '' && +rent >= 0 ? rent : null,
    })
  return (
    <dialog
      ref={dialog}
      className="rv-advisor"
      dir="rtl"
      aria-labelledby="rv-advisor-title"
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
    >
      <header>
        <h2 id="rv-advisor-title">
          <Sparkles size={20} aria-hidden="true" /> יועץ השקעות חכם
        </h2>
        <button type="button" className="rv-advisor-close" aria-label="סגירת היועץ" onClick={close}>
          <X size={20} />
        </button>
      </header>
      <div className="rv-advisor-property">
        {item.image && <img src={item.image} alt="" />}
        <div>
          <strong>
            {[
              subject.rooms ? `${subject.rooms} חדרים` : item.type,
              item.area,
              item.city,
            ]
              .filter(Boolean)
              .join(' · ') || item.title}
          </strong>
          <h3>{money(+draft.purchasePrice)}</h3>
        </div>
      </div>
      <nav aria-label="תצוגת היועץ">
        {[
          ['overview', 'סקירה'],
          ['chat', 'שאלות ליועץ'],
        ].map(([id, label]) => (
          <button
            key={id}
            aria-pressed={tab === id}
            onClick={() => {
              setTab(id)
              dialog.current.scrollTop = 0
            }}
          >
            {label}
          </button>
        ))}
      </nav>
      <div className="rv-advisor-content">
        {tab === 'overview' && (
          <section className={styles.verdict}>
            <div className={styles.summary}>
              <div>
                <small>ציון התאמה אישי להשקעה</small>
                {fit && <small> · {goals[profile.investmentGoal]}{showScore && fit.coverage < 100 ? ' · חלקי' : ''}</small>}
                <h3>{brief?.headline ?? 'נדרשת שכירות להערכת ההשקעה'}</h3>
              </div>
              {/* The analysis page's ring of fine ticks */}
              <FitRing fit={showScore ? fit : null} plot={plot} caption={false} total />
            </div>
            {brief && (
              <ul className={styles.insights}>
                {brief.insights.map(note => <li key={note}>{note}</li>)}
              </ul>
            )}
            {fit && !showScore && <small>אין מספיק מדדים לציון.</small>}
            {plot && <small>מגרש · הסימולציה ללא הכנסות משכירות. יש להזין הוצאות החזקה, כולל אפס אם אין הוצאות.</small>}
            {metrics && (
              <div className={styles.metrics}>
                <div>
                  <small>{plot ? 'הלוואה' : 'תשואת שכירות שנתית ברוטו'}</small>
                  <b>{plot ? (funding ? money(funding.loan) : '—') : metrics.grossYield.toFixed(2) + '%'}</b>
                </div>
                <div>
                  <small>תזרים חודשי</small>
                  <b className={metrics.full?.monthlyCashFlow < 0 ? 'rv-negative' : undefined}>
                    {metrics.full ? money(metrics.full.monthlyCashFlow) : '—'}
                  </b>
                </div>
                <div>
                  {noRent || result.annualGap > 0 ? (
                    <>
                      <small>השלמה בשנה</small>
                      <b>{result.annualGap == null ? '—' : money(result.annualGap)}</b>
                    </>
                  ) : (
                    <>
                      <small>שכירות לאיזון</small>
                      <b>{result.breakEven == null ? '—' : money(Math.ceil(result.breakEven))}</b>
                    </>
                  )}
                </div>
              </div>
            )}
            {metrics && !noRent && (
              <details className={styles.confidence}>
                <summary>{confidenceLabel}</summary>
                <small>{confidence}</small>
              </details>
            )}
            {(!funding || needsRent) && (
              <button type="button" disabled={busy} onClick={completeInputs}>
                {needsRent ? 'להזנת שכירות לסימולציה' : needsEquity ? 'להשלמת הון עצמי לחישוב תזרים' : 'לתיקון הנחות המימון'}
              </button>
            )}
          </section>
        )}
        {tab === 'overview' && !metrics && funding && (
          <section className="rv-rent-estimate">
            <small>שכירות חודשית לאיזון לפי הנחות המימון</small>
            <strong>{money(funding.balance)}</strong>
            <small>
              סכום לכיסוי ההחזר וההוצאות בלבד. זה אינו אומדן שכירות בשוק.
            </small>
            <div className="rv-decision-part">
              <span>הלוואה לפי ההון שהוזן</span>
              <b>{money(funding.loan)}</b>
            </div>
            <div className="rv-decision-part">
              <span>החזר חודשי משוער</span>
              <b>{money(funding.payment)}</b>
            </div>
          </section>
        )}
        {tab === 'overview' && draft.availableCapital != null && (
          <section className="rv-rent-estimate">
            <div className="rv-decision-part">
              <span>הון זמין מהשיחה</span>
              <b>{money(draft.availableCapital)}</b>
            </div>
            <div className="rv-decision-part">
              <span>פער הון במימון 50% {costs?.complete ? '' : '(חלקי)'}</span>
              <b className={personalGap > 0 ? 'rv-negative' : ''}>
                {money(personalGap)}
              </b>
            </div>
            <small>תרחיש המחשה בלבד, לא אישור מימון.</small>
          </section>
        )}
        {tab === 'overview' && brief && (
          <>
            <div className={styles.explain}>
              {!plot && metrics.full && (
                <details>
                  <summary>מה משפיע על התזרים?</summary>
                  <p>{flowNote}</p>
                </details>
              )}
              {scenarios && (
                <details>
                  <summary>איך נבדקה עמידות הנכס?{scenarios.passed === scenarios.rows.length && ' · כל התרחישים עברו'}</summary>
                  <p>
                    בדקנו מה יקרה אם הריבית תעלה, הדירה תישאר ריקה לחודשיים,
                    הכנסות השכירות ייפגעו בזמן מלחמה או שווי הנכס ירד.
                    בכל תרחיש נבדק אם השכירות מכסה את ההחזר וההוצאות.
                    בירידת שווי נבדק גם אם שווי הנכס עדיין מכסה את החוב.
                  </p>
                  <small>מספר התרחישים שעברו את הבדיקה אינו תחזית או הסתברות להצלחה.</small>
                </details>
              )}
              {fit && (
                <details>
                  <summary>
                    איך נקבע הציון? · כיסוי של {fit.coverage}%
                  </summary>
                  <p>
                    הציון מניח שינוי שווי של 0%. התזרים בודק רק את היכולת לממן גירעון מההכנסה הפנויה.
                    כאשר השכירות מדורגת בנפרד, היא מנוכה מרכיב הרווחיות.
                    ברכיב זה הפסד של 10% ממחיר הרכישה ומעלה מקבל אפס, ואיזון ומעלה מקבלים 100.
                    {scenarios
                      ? 'עמידות הנכס היא שיעור בדיקות התזרים שעברו בהצלחה, ללא סיוע ממשק הבית.'
                      : 'ללא שכירות נבדקת ירידת שווי של 10% ובמימון גם יכולת ההחזר בתוספת שתי נקודות ריבית.'}
                    ציון מוצג מכיסוי של 50% ושני מדדים לפחות.
                  </p>
                  {fit.parts.map((p) => (
                    <div className="rv-decision-part" key={p.label}>
                      <span>
                        {p.label} ({p.weight}%)
                      </span>
                      <b>
                        {p.value === null
                          ? 'חסר מידע'
                          : Math.round(p.value) + '/100'}
                      </b>
                    </div>
                  ))}
                  <small>
                    הציון הוא ממוצע משוקלל לפי המדדים הזמינים בלבד. משקלם הכולל הוא הכיסוי.
                    מדד חסר אינו מקבל ציון. כישלון בכל התרחישים מקבל אפס.
                  </small>
                </details>
              )}
            </div>
            {outlook && (
              <section className={styles.plan}>
                <h3>סימולציה ל־{outlook.years} שנים לפי הפרופיל</h3>
                <label>
                  הנחת שינוי שווי שנתי
                  <select value={growth} disabled={busy} onChange={e => {
                    setGrowth(Number(e.target.value))
                    setAnswer(null)
                  }}>
                    {[-5, -3, -1, 0, 1, 3, 5].map(rate => (
                      <option key={rate} value={rate}>
                        {rate === 0 ? 'יציבות (0%)' : (rate < 0 ? 'ירידה ' : 'עלייה ') + Math.abs(rate) + '%'}
                      </option>
                    ))}
                  </select>
                </label>
                <small>רווח או הפסד כולל במכירה {outlook.missingCosts.length > 0 && '· חישוב חלקי'}</small>
                <strong aria-live="polite" className={outlook.profit < 0 ? 'rv-negative' : undefined}>
                  {money(outlook.profit)}
                </strong>
                {[
                  ['הזרמות נוספות לכיסוי גירעונות', money(outlook.contributions)],
                  ['תשואה מצטברת על כלל ההון שהוזרם', outlook.totalReturn == null ? '—' : outlook.totalReturn.toFixed(1) + '%'],
                ].map(([label, value]) => (
                  <div className="rv-decision-part" key={label}>
                    <span>{label}</span><b dir="ltr">{value}</b>
                  </div>
                ))}
                {outlook.missingCosts.length > 0 && <small>חסרות עלויות רכישה. התשואה תוצג לאחר השלמתן.</small>}
                <p>{saleNote}</p>
                <details>
                  <summary>פירוט הרווח וההנחות</summary>
                  {[
                    ['הון עצמי ועלויות ידועות', money(costs.equity)],
                    [noRent ? 'תזרים החזקה מצטבר' : 'תזרים שכירות מצטבר אחרי הוצאות והחזרים', money(outlook.cumulativeCashFlow)],
                    ['שינוי בשווי הנכס', money(outlook.propertyValueChange)],
                    ['יתרת משכנתה במכירה', money(outlook.remainingMortgageBalance)],
                    ['כלל ההון שהוזרם לפי הנתונים הידועים', money(outlook.invested)],
                  ].map(([label, value]) => (
                    <div className="rv-decision-part" key={label}>
                      <span>{label}</span><b dir="ltr">{value}</b>
                    </div>
                  ))}
                  <small>
                    השינוי מצטבר מדי שנה. השכירות והוצאות ההחזקה ({money(+draft.monthlyExpenses)} לחודש) קבועות, הריבית {draft.interestRate}% לתקופה של {draft.mortgageYears} שנים.
                    התשואה מחלקת את הרווח בהון העצמי, בעלויות הרכישה ובהשלמות החודשיות יחד.
                    ההשלמות כבר כלולות בתזרים ולא נוכו שוב מהרווח. התשואה אינה שנתית.
                    ללא מס במכירה ועלויות מכירה. זו המחשה בלבד, הציון מחושב בשווי קבוע.
                  </small>
                  {outlook.missingCosts.length > 0 && (
                    <small>חסר בחישוב: {outlook.missingCosts.join(', ')}.</small>
                  )}
                </details>
              </section>
            )}
            {!growthOnly && !plot && <section className={styles.plan}>
              <label>
                יעד תשואה ברוטו (הנחה לסימולציה)
                <select
                  aria-label="יעד תשואה ברוטו (הנחה לסימולציה)"
                  disabled={busy}
                  value={target}
                  onChange={(e) => {
                    setTarget(+e.target.value)
                    setAnswer(null)
                  }}
                >
                  {[2.5, 3, 3.5, 4, 4.5, 5, 6, 7].map((v) => (
                    <option key={v} value={v}>
                      {v}%
                    </option>
                  ))}
                </select>
              </label>
              <small>מחיר רכישה מרבי תיאורטי לפי השכירות הנוכחית</small>
              <strong aria-live="polite" aria-atomic="true">
                {brief.ceiling > 0
                  ? money(brief.ceiling)
                  : 'אין מחיר חיובי שעומד ביעד'}
              </strong>
              {brief.ceiling > 0 && <p>{brief.actions[0]}</p>}
              {metrics.grossYield < target && <p>{brief.actions[1]}</p>}
              <small>המחיר מניח שכירות קבועה. להערכת שווי שוק יש להשוות לעסקאות מכירה באזור.</small>
              {brief.actions.slice(2).map(action => <p key={action}>{action}</p>)}
            </section>}
          </>
        )}
        {tab === 'overview' && (brief?.highlights || missing.length > 0) && (
          <section className={styles.fit}>
            <h3>התאמה לפרופיל שלך</h3>
            {brief?.highlights && <p>{brief.highlights}.</p>}
            {missing.length > 0 && (
              <div className={styles.profile}>
                <small>חסר בפרופיל: {missing.join(', ')}.</small>
                <Link to="/profile">להשלמת פרופיל המשקיע</Link>
              </div>
            )}
          </section>
        )}
        {missingRooms && !stored && (!estimate || rooms) && tab !== 'chat' && (
          <label className="rv-advisor-field">
            מספר החדרים חסר במודעה · אפשר להשלים אם ידוע
            <select
              value={rooms}
              disabled={busy}
              onChange={(e) => {
                setRooms(e.target.value)
                setAnswer(null)
              }}
            >
              <option value="">בחירת מספר חדרים לצורך אומדן</option>
              {Array.from({ length: 15 }, (_, i) => 1 + i / 2).map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </label>
        )}
        {tab !== 'chat' && (
          <>
            {!plot && <section className="rv-rent-estimate">
              <div className="rv-rent-heading">
                <small>שכירות חודשית</small>
                {rent !== '' && +rent >= 0 && (
                  <button disabled={busy} onClick={() => setEditing((v) => !v)}>
                    {editing ? 'סיום' : 'עריכת שכירות'}
                  </button>
                )}
              </div>
              {!editing && rent !== '' && +rent >= 0 && <strong>{money(+rent)}</strong>}
              <small role="status">
                {rentNote ||
                  'אין אומדן שכירות עצמאי. אפשר להזין שכירות ידועה או הנחה לסימולציה.'}
              </small>
              {(editing || rent === '') && (
                <label className="rv-advisor-field">
                  שכירות חודשית (₪)
                  <input
                    type="number"
                    min="0"
                    step="any"
                    inputMode="decimal"
                    disabled={busy}
                    ref={rentRef}
                    value={rent ?? ''}
                    placeholder="סכום ידוע או הנחה לסימולציה"
                    onChange={(e) => update('monthlyRent', e.target.value)}
                  />
                </label>
              )}
              {+rent < 0 && (
                <small role="alert">יש להזין סכום שאינו שלילי.</small>
              )}
              {edited && (
                <button
                  disabled={busy}
                  onClick={() => {
                    setEdited(false)
                    setEditing(false)
                    setDraft((d) => ({ ...d, monthlyRent: inputs.monthlyRent }))
                    setAnswer(null)
                  }}
                >
                  {stored || estimate ? 'חזרה לערך המקורי' : 'איפוס הזנה'}
                </button>
              )}
            </section>}
            <details ref={financingRef}>
              <summary>הנחות מימון והוצאות</summary>
              <small>
                אפשר לשנות את הריבית, תקופת ההלוואה והוצאות הנכס.
                הוצאות הנכס אינן הוצאות משק הבית.
              </small>
              <div className="rv-advisor-fields">
                {fields.map(([key, label]) => key === 'equity' ? (
                  // The equity comes from the profile: locked, with a line
                  // that it changes there only
                  <div className="rv-advisor-field" key={key}>
                    <label htmlFor="rv-advisor-equity">{label}</label>
                    <LockedEquityInput id="rv-advisor-equity" value={draft.equity} />
                  </div>
                ) : (
                  <label className="rv-advisor-field" key={key}>
                    {label}
                    <input
                      type="number"
                      required
                      min={key === 'mortgageYears' ? 1 : 0}
                      max={key === 'equity' ? draft.purchasePrice : key === 'interestRate' ? 100 : key === 'mortgageYears' ? 50 : undefined}
                      step={key === 'mortgageYears' ? 1 : 'any'}
                      disabled={busy}
                      value={draft[key] ?? ''}
                      onChange={(e) => update(key, e.target.value)}
                    />
                  </label>
                ))}
              </div>
              {!funding && (
                <p role="alert">יש להזין הון עצמי בין אפס למחיר הנכס, הוצאות שאינן שליליות, ריבית תקינה ותקופת הלוואה.</p>
              )}
            </details>
          </>
        )}
        {tab === 'overview' && costs && (
          <section className="rv-rent-estimate">
            <details>
              <summary>עלות רכישה והון נדרש</summary>
              <small>
                {costs.complete
                  ? 'מחיר כולל עלויות שהוזנו'
                  : 'מחיר בתוספת עלויות שהוזנו · החישוב חלקי'}
              </small>
              <strong>{money(costs.total)}</strong>
              {costs.equity !== null && (
                <p>
                  הון עצמי בסימולציה בתוספת עלויות שהוזנו:{' '}
                  <b>{money(costs.equity)}</b>
                </p>
              )}

              <small>
                הזינו סכומים מאומתים או הנחות עבודה. אפס פירושו שאין הוצאה; שדה
                ריק פירושו לא ידוע.
              </small>
              {costFields.map(([key, label]) => (
                <label className="rv-advisor-field" key={key}>
                  {label}
                  <input
                    type="number"
                    min="0"
                    step="any"
                    disabled={busy}
                    value={draft.acquisition?.[key] ?? ''}
                    onChange={(e) => updateCost(key, e.target.value)}
                  />
                </label>
              ))}
              {costs.rows.map(([label, value]) => (
                <div className="rv-decision-part" key={label}>
                  <span>{label}</span>
                  <b>{value === null ? 'לא ידוע' : money(value)}</b>
                </div>
              ))}
            </details>
          </section>
        )}
        {tab === 'chat' && (
          <>
            <p>מה תרצו לבדוק לגבי הנכס{item.city ? ' ב' + item.city : ''}?</p>
            <div className="rv-advisor-topics">
              {topics.filter(([id]) => !plot || id !== 'yield').map(([id, label]) => (
                <button
                  key={id}
                  disabled={busy}
                  onClick={() => local(id, label)}
                >
                  {label}
                </button>
              ))}
            </div>
            <div
              className={styles.response}
              ref={answerRef}
              role="status"
              aria-live="polite"
            >
              {busy
                ? 'מכין תשובה…'
                : answer && (
                    <div className="rv-advisor-scenario">
                      <strong>{answer.question}</strong>
                      <div className="rv-answer-body">
                        {answer.text
                          .split(
                            /\n+|(?<=\.)\s+(?=בדקו|יש לאמת|כדי |לאיזון|לחלופין)/,
                          )
                          .map((part, index) => (
                            <p key={index}>
                              {part
                                .split(
                                  /([+-]?\d[\d,]*(?:\.\d+)?(?:[\s\u200e\u200f]*[₪%])?)/g,
                                )
                                .map((chunk, i) =>
                                  i % 2 ? <b key={i}>{chunk}</b> : chunk,
                                )}
                            </p>
                          ))}
                      </div>
                      {answer.action && (
                        <p>
                          <b>הצעד הבא</b> · {answer.action}
                        </p>
                      )}
                      <small>
                        {!answer.error && !noRent && <>{confidence} · </>}
                        {answer.error
                          ? 'שירות AI'
                          : answer.ai
                            ? 'תשובת AI · יש לאמת'
                            : 'חישוב מקומי'}
                      </small>
                    </div>
                  )}
            </div>
          </>
        )}
        {tab === 'chat' && (
          // The free question: a glass bar with a round send button, the
          // note on the AI service under it
          <form className="rv-advisor-ask" onSubmit={ask}>
            <div className="rv-advisor-askbar">
              <input
                maxLength={350}
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder="מה תרצו לדעת?"
                aria-label="שאלה חופשית"
                aria-describedby="rv-advisor-ask-note"
              />
              <button
                type="submit"
                aria-label="שליחה"
                title="שליחה"
                disabled={busy || question.trim().length < 2}
              >
                <Send size={18} aria-hidden="true" />
              </button>
            </div>
            <small id="rv-advisor-ask-note">
              אם אין מענה מקומי, השאלה ומדדי ההשקעה יישלחו לשירות AI חיצוני. אין
              להזין פרטים מזהים.
            </small>
          </form>
        )}
      </div>
      <footer className={styles.footer}>
        <button
          type="button"
          className="rv-advisor-cta"
          onClick={() =>
            onAnalyze({ ...calculation, rentEdited: edited, rentNote }, subject)
          }
          disabled={busy || +rent < 0 || !funding}
        >
          {metrics?.full ? 'לניתוח ההשקעה המלא' : 'להמשך בדיקת המימון'}
          <ArrowLeft size={18} aria-hidden="true" />
        </button>
        <small>
          נכללות רק עלויות שהוזנו. אין מדובר בייעוץ אישי.
        </small>
      </footer>
    </dialog>
  )
}
