import {
  Check,
  CircleAlert,
  Sparkles,
  Target,
  UserRound,
} from 'lucide-react'
import useCompareInsights from '../../hooks/useCompareInsights'
import formatCurrency from '../../utils/formatCurrency'
import { MIN_INSIGHT_PROPERTIES } from '../../utils/compareInsightsPayload'
import Notice from '../common/Notice'
import Skeleton, { SkeletonStatus } from '../common/Skeleton'

const FIT_LABELS = { good: 'מתאים מאוד', mid: 'מתאים', low: 'פחות מתאים' }
const FIT_ORDER = { good: 0, mid: 1, low: 2 }
const GOAL_LABELS = {
  rental_income: 'הכנסה משכירות',
  value_appreciation: 'עליית ערך',
  both: 'שילוב מטרות',
}
const RISK_LABELS = { low: 'סיכון סולידי', medium: 'סיכון מאוזן', high: 'סיכון דינמי' }

// The city names the box; with two in the same city, a detail tells them apart
function boxTitle(property, properties) {
  const sameCity = properties.filter(item => item.city === property.city)
  if (sameCity.length < 2) return property.city
  const detail = property.neighborhood ||
    (property.rooms ? `${property.rooms} חדרים` : formatCurrency(property.price))
  return `${property.city} · ${detail}`
}

/**
 * The comparison's insights: an AI summary and how each property fits the
 * investor profile. They follow the data on the page by themselves.
 */
export default function ComparisonInsights({ properties, profile, onAnalyze }) {
  const { status, insights, refresh } = useCompareInsights(properties)
  const enough = properties.length >= MIN_INSIGHT_PROPERTIES

  return (
    <InsightsFrame footnote={enough}>
      {!enough ? (
        <Notice tone="info">
          התובנות יופיעו כשיהיו לפחות שני נכסים בהשוואה.
        </Notice>
      ) : status === 'error' ? (
        // The refresh icon asks again for the same data
        <Notice tone="error" role="alert" onRetry={refresh}>
          לא הצלחנו לטעון את ניתוח ה־AI.
        </Notice>
      ) : status === 'ready' ? (
        <InsightsResult
          insights={insights}
          properties={properties}
          profile={profile}
          onAnalyze={onAnalyze}
        />
      ) : (
        <InsightsLoading count={properties.length} />
      )}
    </InsightsFrame>
  )
}

/**
 * The card while the page loads: the same card and loading as while the
 * AI analysis loads. count: the properties expected.
 */
export function ComparisonInsightsSkeleton({ count = 3 }) {
  return (
    <InsightsFrame footnote={count >= MIN_INSIGHT_PROPERTIES} placeholder>
      <InsightsLoading count={count} announce={false} />
    </InsightsFrame>
  )
}

// The card's heading, its body and the footnote. placeholder: shown while
// the page loads, so hidden from screen readers (the page says it loads).
function InsightsFrame({ children, footnote = false, placeholder = false }) {
  return (
    <section
      className="compare-insights"
      aria-labelledby="compare-insights-title"
      aria-hidden={placeholder || undefined}
    >
      <div className="compare-insights-heading">
        <Sparkles size={20} aria-hidden="true" />
        <h2 id="compare-insights-title">תובנות מההשוואה</h2>
      </div>
      <p className="compare-insights-subtitle">
        ניתוח AI של ההשוואה והתאמה לפרופיל המשקיע שלכם.
      </p>

      <div className="compare-insights-body">{children}</div>

      {footnote && (
        <p className="compare-insights-footnote">
          הניתוח נוצר ב־AI מהנתונים וההערכות שבדף, ומתעדכן בכל שינוי. תשואה
          גבוהה אינה מעידה לבדה על כדאיות השקעה, והניתוח אינו ייעוץ השקעות.
        </p>
      )}
    </section>
  )
}

// The same loading the first time and after every change. announce: says
// so to screen readers (not while the whole page loads and says it).
function InsightsLoading({ count, announce = true }) {
  return (
    <div className="compare-insights-loading">
      {announce && <SkeletonStatus>טוענים את התובנות…</SkeletonStatus>}
      <Skeleton height={12} />
      <Skeleton width="88%" height={12} />
      <Skeleton width="58%" height={12} />
      <div
        className="compare-insights-skeleton-row"
        style={{ '--compare-insights-count': count }}
      >
        {Array.from({ length: count }, (_, index) => (
          <Skeleton key={index} height={120} radius="var(--radius-md)" />
        ))}
      </div>
    </div>
  )
}

function InsightsResult({ insights, properties, profile = {}, onAnalyze }) {
  // Best fit first; the comparison's order among equal fits
  const position = id => properties.findIndex(property => String(property.id) === id)
  const rows = insights.properties
    .map(item => ({
      item,
      property: properties.find(property => String(property.id) === item.id),
    }))
    .filter(row => row.property)
    .sort((first, second) =>
      FIT_ORDER[first.item.fit] - FIT_ORDER[second.item.fit] ||
      position(first.item.id) - position(second.item.id))

  const chips = [
    GOAL_LABELS[profile.investmentGoal],
    RISK_LABELS[profile.riskTolerance],
    profile.budget > 0 ? `תקציב ${formatCurrency(profile.budget)}` : null,
  ].filter(Boolean)

  return (
    <div className="compare-insights-result">
      <p className="compare-insights-summary">{insights.summary}</p>

      {chips.length > 0 && (
        <div className="compare-insights-profile">
          <UserRound size={15} aria-hidden="true" />
          לפי הפרופיל שלכם:
          {chips.map(chip => (
            <span className="compare-insights-chip" key={chip}>{chip}</span>
          ))}
        </div>
      )}

      <div
        className="compare-insights-fits"
        style={{ '--compare-insights-count': rows.length }}
      >
        {rows.map(({ item, property }) => {
          const title = boxTitle(property, properties)
          return (
            <article className="compare-insights-fit" key={item.id}>
              <div className="compare-insights-fit-top">
                <h3>{title}</h3>
                <span className={`compare-fit-badge is-${item.fit}`}>
                  {FIT_LABELS[item.fit]}
                </span>
              </div>
              <p>{item.reason}</p>
              <ul className="compare-insights-points">
                {item.pros.map(point => (
                  <li className="is-pro" key={`pro-${point}`}>
                    <Check size={14} aria-hidden="true" />
                    <span>{point}</span>
                  </li>
                ))}
                {item.cons.map(point => (
                  <li className="is-con" key={`con-${point}`}>
                    <CircleAlert size={14} aria-hidden="true" />
                    <span>{point}</span>
                  </li>
                ))}
              </ul>
              <div className="compare-insights-fit-foot">
                <button
                  className="compare-insights-open"
                  type="button"
                  aria-label={`לניתוח הנכס: ${title}`}
                  onClick={() => onAnalyze(property.id)}
                >
                  לניתוח הנכס
                </button>
              </div>
            </article>
          )
        })}
      </div>

      <div className="compare-insights-next">
        <Target size={16} aria-hidden="true" />
        <span><b>הצעד הבא:</b> {insights.nextStep}</span>
      </div>
    </div>
  )
}
