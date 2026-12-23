import { useEffect, useRef, useState } from 'react'
import {
  ArrowLeft,
  Bookmark,
  Expand,
  X,
  Moon,
  Sun,
  RefreshCw,
  Sparkles,
} from 'lucide-react'
import { useNavigate, useNavigationType } from 'react-router-dom'
import useAuth from '../hooks/useAuth'
import useSavedProperties from '../hooks/useSavedProperties'
import { mockProperties } from '../data/mockProperties'
import api from '../services/api'
import {
  calculateInvestment,
  calculateInvestmentScore,
} from '../utils/investmentCalculations'
import {
  listAnalyses,
  toFormInputs,
  toHistoryProperty,
} from '../services/analysisApi'
import { analysisTitle } from '../utils/analysisDisplay'
import { estimateBaseRent } from '../utils/rentEstimate'
import { RentHint } from '../components/common/RentHint'
import money from '../utils/formatCurrency'
import SmartRecommendations from '../components/dashboard/SmartRecommendations'
import { recommendAlternatives } from '../components/dashboard/recommendations'
import { loadMarket } from '../components/dashboard/market'
import SearchSummary from '../components/dashboard/SearchSummary'
import DashboardHero from '../components/dashboard/DashboardHero'
import DealPreview from '../components/dashboard/DealPreview'
import {
  matchCriteria,
  normalizeListings,
  searchListings,
} from '../components/dashboard/listings'
import '../styles/dashboard-premium.css'

const defaults = {
  monthlyExpenses: 450,
  interestRate: 4.5,
  mortgageYears: 25,
}
const filters = [
  ['all', 'כל הנכסים'],
  ['budget', 'בתקציב שלי'],
  ['preferred', 'ערים מועדפות'],
  ['favorites', 'מסומנים'],
]

function useListings(placesKey) {
  const [source, setSource] = useState({ items: [], status: 'loading', key: null })
  const [attempt, retry] = useState(0)
  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller
    async function load() {
      try {
        const data = await loadMarket(api.get.bind(api), JSON.parse(placesKey), signal)
        if (!signal.aborted)
          setSource({
            items: data.items,
            partial: data.partial,
            key: placesKey,
            status: 'live',
          })
      } catch {
        if (signal.aborted) return
        try {
          if (!signal.aborted)
            setSource({
              items: placesKey === '[]' ? normalizeListings(mockProperties) : [],
              key: placesKey,
              status: placesKey === '[]' ? 'demo' : 'error',
            })
        } catch {
          if (!signal.aborted) setSource({ items: [], status: 'error', key: placesKey })
        }
      }
    }
    load()
    return () => controller.abort()
  }, [attempt, placesKey])
  return {
    ...(source.key === placesKey ? source : { items: [], status: 'loading' }),
    refresh: () => {
      setSource({ items: [], status: 'loading' })
      retry((n) => n + 1)
    },
  }
}

// A listing's deal: its rent is the estimate unless it came with the listing
function listingInputs(terms, item) {
  return {
    ...terms,
    purchasePrice: item.price,
    monthlyRent: item.rent || '',
    rentSource: item.rentSource ?? 'estimate',
    rentEstimate: item.rentEstimate ?? null,
  }
}

/**
 * The values a deal shows and calculates. With rentSource 'estimate' the rent
 * is the estimate (for a deal with no listing, by its price); an amount the
 * user entered stays. Inputs from before the rent source count as the user's.
 */
function withDealRent(inputs) {
  const estimate = inputs.rentByPrice
    ? estimateBaseRent({ price: Number(inputs.purchasePrice) })
    : inputs.rentEstimate ?? null
  const source = inputs.rentSource ??
    (inputs.monthlyRent !== '' && inputs.monthlyRent != null ? 'user' : 'estimate')
  return {
    ...inputs,
    rentSource: source,
    rentEstimate: estimate,
    monthlyRent: source === 'estimate' ? estimate?.amount ?? '' : inputs.monthlyRent,
  }
}

function PropertyCard({
  budget,
  item,
  inputs,
  featured,
  marked,
  pending,
  onMark,
  onOpen,
  onScenario,
}) {
  const result =
    inputs.monthlyRent !== '' && +inputs.equity <= +inputs.purchasePrice
      ? calculateInvestment(inputs)
      : null
  const score = result && calculateInvestmentScore(result)
  const [failed, setFailed] = useState(false)
  const illustration = !item.image || failed
  const photo = illustration
    ? '/realvest-dashboard/hero-reference.jpg'
    : item.image
  const viewer = useRef(null)
  return (
    <article className={'rd-card' + (featured ? ' rd-featured' : '')}>
      <div className="rd-photo">
        <button
          className="rd-zoom"
          aria-label={'הגדלת תמונה · ' + item.title}
          onClick={() => viewer.current.showModal()}
        >
          <img className="rd-photo-fill" src={photo} alt="" loading="lazy" />
          <img
            src={photo}
            alt={illustration ? 'תמונת המחשה' : item.title}
            loading="lazy"
            onError={() => setFailed(true)}
          />
          <Expand size={19} aria-hidden="true" />
        </button>
        <dialog
          ref={viewer}
          className="rd-viewer"
          aria-label={item.title}
          onClick={(event) => {
            if (event.target === viewer.current) viewer.current.close()
          }}
        >
          <button
            aria-label="סגירת תמונה"
            onClick={() => viewer.current.close()}
          >
            <X />
          </button>
          <img
            loading="lazy"
            src={photo}
            alt={illustration ? 'תמונת המחשה' : item.title}
          />
        </dialog>
        {illustration && <small>תמונת המחשה</small>}
        {item.id !== 'manual' && (
          <button
            className="rd-mark"
            aria-pressed={marked}
            aria-busy={pending}
            disabled={pending}
            aria-label={
              (marked ? 'הסרה מהנכסים השמורים · ' : 'שמירת נכס · ') +
              item.title
            }
            title={marked ? 'הסרה מהנכסים השמורים' : 'שמירת נכס'}
            onClick={onMark}
          >
            <Bookmark size={19} fill={marked ? 'currentColor' : 'none'} />
          </button>
        )}
        {item.removed && <span className="rd-removed">הוסר מיד 2</span>}
      </div>
      <div className="rd-info">
        <div className="rd-row">
          <div>
            <h3>
              {item.rooms && item.city
                ? item.rooms + ' חדרים ב' + item.city
                : item.title}
            </h3>
            {item.area && <small>{item.area}</small>}
            <strong>{money(+inputs.purchasePrice)}</strong>
          </div>
          {featured && result && (
            <div
              className="rd-score"
              aria-label={'ציון המחשה ' + score + ' מתוך 100'}
              style={{ '--progress': score + '%' }}
            >
              <b>{score}</b>
            </div>
          )}
        </div>
        <div className="rd-facts">
          {item.size > 0 && <span>{item.size} מ״ר</span>}
          {item.floor != null && item.floor !== '' && (
            <span>
              {Number(item.floor) === 0 ? 'קומת קרקע' : 'קומה ' + item.floor}
            </span>
          )}
          {item.size > 0 && (
            <span>{money(inputs.purchasePrice / item.size)} למ״ר</span>
          )}
          {budget > 0 && (
            <span className="rd-budget">
              {inputs.purchasePrice <= budget ? 'בתקציב שלך' : 'מעל התקציב'}
            </span>
          )}
        </div>
        <p className="rd-rent rent-label">
          {inputs.rentSource === 'estimate' ? 'שכירות משוערת' : 'שכירות'}:{' '}
          {inputs.monthlyRent !== '' ? money(+inputs.monthlyRent) : 'אין מספיק נתונים'}
          <RentHint
            source={inputs.rentSource}
            amount={inputs.monthlyRent}
            estimate={inputs.rentEstimate}
          />
        </p>
        {result ? (
          <div className="rd-values">
            <div>
              תזרים חודשי<b>{money(result.monthlyCashFlow)}</b>
            </div>
            <div>
              תשואה ברוטו<b>{result.grossYield.toFixed(2)}%</b>
            </div>
          </div>
        ) : (
          <p>
            {+inputs.equity > +inputs.purchasePrice
              ? 'יש לעדכן את סכום ההון העצמי לעסקה'
              : 'כדי לחשב תזרים, יש להזין שכירות צפויה'}
          </p>
        )}
        <div className="rd-card-actions">
          <button className="rd-primary" onClick={onOpen}>
            לבדיקת העסקה <ArrowLeft size={18} />
          </button>
          <button onClick={onScenario}>בדיקת תרחיש לנכס</button>
        </div>
      </div>
    </article>
  )
}

// "Last analysis": the analysis updated last in the history on the server
function toRecent(analysis) {
  const [listing] = normalizeListings([toHistoryProperty(analysis)])
  const inputs = toFormInputs(analysis.inputs)
  return {
    // An analysis saved before the estimate was kept shows the listing's
    inputs: { ...inputs, rentEstimate: inputs.rentEstimate ?? listing?.rentEstimate ?? null },
    propertyId: analysis.propertySnapshot?.adId ?? null,
    propertyTitle: analysisTitle(analysis),
    listing,
  }
}

export default function Dashboard() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const navigation = useNavigationType()
  const returnKey =
    'realvest.dashboard.return.' + (user?.email || user?._id || 'guest')
  const [previous] = useState(() => {
    if (navigation === 'POP') {
      try {
        return JSON.parse(sessionStorage.getItem(returnKey))
      } catch {
        return null
      }
    }
    return null
  })
  function analyze(item, dealInputs) {
    const inputs = withDealRent(dealInputs)
    try {
      sessionStorage.setItem(
        returnKey,
        JSON.stringify({ query, filter, limit, ai: ai?.filters ? ai : null }),
      )
    } catch {
      /* optional */
    }
    const property = item && {
      _id: item.id,
      city: item.city,
      neighborhood: item.area,
      address: item.address,
      title: item.title,
      rooms: item.rooms,
      price: item.price || +inputs.purchasePrice,
      imageUrl: item.image,
      // Built area first, like the rest of the app (the rent estimate uses it)
      sizeSqm: item.sizeSqm || item.size,
      propertyType: item.type,
    }
    navigate('/analysis', { state: { dashboardDeal: { property, inputs } } })
    window.scrollTo(0, 0)
  }
  const profile = user?.investorProfile ?? {}
  const [ai, setAi] = useState(previous?.ai || null)
  const { items, status, refresh, partial } = useListings(JSON.stringify(ai?.filters?.places || []))
  const [enabled, setEnabled] = useState(Boolean(previous?.ai?.filters))
  const pending = useRef(null)
  useEffect(() => () => pending.current?.abort(), [])
  const [mode, setMode] = useState('search')
  const [query, setQuery] = useState(previous?.query || '')
  const [draft, setDraft] = useState(previous?.query || '')
  const [recent, setRecent] = useState(null)
  // The history loads after the page, so "last analysis" opens once it arrives
  const [openRecent] = useState(
    () => !previous?.filter || previous.filter === 'recent',
  )
  const [filter, setFilter] = useState(
    previous?.filter === 'recent' ? 'all' : previous?.filter || 'all',
  )
  useEffect(() => {
    let active = true
    listAnalyses(1)
      .then(([latest]) => {
        if (!active || !latest) return
        setRecent((current) => current ?? toRecent(latest))
        if (openRecent)
          setFilter((current) => (current === 'all' ? 'recent' : current))
      })
      .catch(() => {
        /* the dashboard works without it */
      })
    return () => {
      active = false
    }
  }, [openRecent])
  const [limit, setLimit] = useState(previous?.limit || 4)
  const [selection, setSelection] = useState(null)
  const [edited, setEdited] = useState(null)

  // Marked properties are the user's saved properties on the server
  const {
    savedProperties,
    isSaved,
    isPending,
    toggleSaved,
    error: savedError,
    clearError: clearSavedError,
  } = useSavedProperties()
  const favorites = savedProperties.map((property) => property.id)
  // The "marked" filter shows the saved snapshots, even when a property is
  // not in the current search results or was removed from Yad2
  const removedIds = new Set(
    savedProperties.filter((p) => p.isRemoved).map((p) => p.id),
  )
  // A saved property that is also in the search results gets the same rent
  // estimate (the one from similar rentals, when found there)
  const savedListings = normalizeListings(savedProperties).map((item) => {
    const live = items.find((listing) => listing.id === item.id)
    return {
      ...item,
      ...(live && {
        rent: live.rent,
        rentEstimate: live.rentEstimate,
        rentSource: live.rentSource,
      }),
      removed: removedIds.has(item.id),
    }
  })
  const [dark, setDark] = useState(() => {
    try {
      return localStorage.getItem('realvest-theme-v2') === 'dark'
    } catch {
      return false
    }
  })
  const equity = query
    .replaceAll(',', '')
    .match(/(\d+(?:\.\d+)?)\s*(אלף|מיליון)?\s*₪?\s*הון עצמי/)
  const terms = {
    ...defaults,
    equity: equity
      ? +equity[1] * ({ אלף: 1000, מיליון: 1000000 }[equity[2]] || 1)
      : Number(profile.equity) || 0,
  }
  const criteria = ai?.filters
  if (criteria?.equity != null) terms.equity = criteria.equity
  const pool = filter === 'favorites' ? savedListings : items
  const candidates = criteria
    ? pool.filter((item) =>
        matchCriteria(item, criteria, terms, profile.budget),
      )
    : pool
  const matches = searchListings(
    candidates,
    criteria ? '' : query,
    filter,
    profile,
    favorites,
    terms,
  )
  const alternatives = status === 'live' && filter === 'all' && !matches.length
    ? recommendAlternatives(items, criteria, terms, profile.budget)
    : []
  const showRecent = recent && !query && filter === 'recent'
  const last =
    showRecent &&
    (items.find((item) => item.id === recent.propertyId) ||
      savedListings.find((item) => item.id === recent.propertyId) ||
      recent.listing || {
      id: recent.propertyId || recent.id || 'manual',
      title: recent.propertyTitle || 'ניתוח מקומי',
    })
  const visible = showRecent ? [last] : matches.slice(0, limit)
  const manual = {
    ...terms,
    purchasePrice: profile.budget || '',
    monthlyRent: '',
    rentSource: 'estimate',
    // No listing: the rent is estimated by the price entered
    rentByPrice: true,
  }
  const base = selection?.inputs || (showRecent ? recent.inputs : manual)
  function keepPreview(inputs) {
    const next = {
      inputs,
      propertyId: selection
        ? selection.id
        : showRecent
          ? recent.propertyId
          : null,
      propertyTitle:
        selection?.title ||
        (showRecent && recent.propertyTitle) ||
        'עסקה ידנית',
      listing: selection ? undefined : showRecent ? recent.listing : undefined,
    }
    // Shown until the page is left; an analysis is saved in the
    // history from the analysis page
    setRecent(next)
    search('')
    setFilter('recent')
  }
  async function smartSearch(value) {
    if (!enabled || !value) return search(value)
    pending.current?.abort()
    const request = new AbortController()
    pending.current = request
    setAi({ loading: true })
    try {
      const { data } = await api.post(
        '/ai/search',
        { query: value },
        { signal: request.signal, timeout: 12500 },
      )
      if (!Array.isArray(data?.filters?.places)) throw new Error('invalid')
      if (!request.signal.aborted) search(value, data)
    } catch (error) {
      if (!request.signal.aborted)
        search(value, { error: error.response?.data?.error || 'unavailable' })
    }
  }
  function search(value, parsed = null) {
    pending.current?.abort()
    setAi(parsed)
    setMode('search')
    setSelection(null)
    setDraft(value)
    setQuery(value)
    setFilter('all')
    setLimit(4)
  }
  return (
    <div
      className={
        'rd' +
        (mode !== 'search' ? ' rd-checking' : query ? ' rd-searching' : '')
      }
      data-theme={dark ? 'dark' : 'light'}
    >
      <button
        className="rd-theme"
        aria-label={dark ? 'מצב בהיר' : 'מצב כהה'}
        onClick={() => {
          setDark(!dark)
          try {
            localStorage.setItem('realvest-theme-v2', dark ? 'light' : 'dark')
          } catch {
            /* session only */
          }
        }}
      >
        {dark ? <Sun size={18} /> : <Moon size={18} />}
      </button>
      <DashboardHero
        draft={draft}
        onDraft={(value) => {
          if (ai?.loading) {
            pending.current?.abort()
            setAi(null)
          }
          setDraft(value)
          if (!value && query) search('')
        }}
        mode={mode}
        onMode={(next) => {
          if (next === 'deal' && mode === 'scenario') {
            analyze(
              selection?.item || last || { id: 'manual', title: 'עסקה ידנית' },
              edited || base,
            )
            return
          }
          const item = showRecent
            ? last
            : matches.length === 1
              ? matches[0]
              : null
          const inputs = showRecent
            ? recent.inputs
            : item
              ? listingInputs(terms, item)
              : manual
          if (next === 'deal') {
            analyze(item || { id: 'manual', title: 'עסקה ידנית' }, inputs)
            return
          }
          if (next === 'scenario' && mode === 'search') {
            setEdited(null)
            setSelection(
              item ? { item, title: item.title, id: item.id, inputs } : null,
            )
          }
          setMode(next)
        }}
        onSearch={smartSearch}
        busy={ai?.loading}
        enabled={enabled}
        onToggle={() => {
          if (enabled && ai) search(draft.trim())
          setEnabled(!enabled)
        }}
      />
      {mode === 'search' && (
        <SearchSummary
          state={ai}
          clear={() => {
            setEnabled(false)
            search(query)
          }}
        />
      )}
      {mode === 'search' && !ai?.loading && status === 'live' && partial && <p role="status">חלק מבקשות המאגר לא הושלמו או הוגבלו; התוצאות חלקיות.</p>}
      {mode === 'search' && !ai?.loading && (
        <SmartRecommendations options={alternatives} onApply={(filters) => {
          search(query, { ...ai, filters, adjusted: true })
        }} />
      )}
      {ai?.loading ? null : mode !== 'search' ? (
        <DealPreview
          item={selection?.item || last}
          onAnalyze={(inputs) =>
            analyze(
              selection?.item || last || { id: 'manual', title: 'עסקה ידנית' },
              inputs,
            )
          }
          onKeep={keepPreview}
          inputs={withDealRent(edited || base)}
          setInputs={setEdited}
          scenario={mode === 'scenario'}
          title={
            selection?.title ||
            (showRecent && recent.propertyTitle) ||
            (mode === 'deal' ? 'ניתוח עסקה' : 'בדיקת תרחיש')
          }
          onClose={() => setMode('search')}
        />
      ) : (
        <>
          <div className="rd-row rd-heading">
            <h2>
              <Sparkles size={22} />
              {showRecent
                ? 'הניתוח האחרון'
                : query
                  ? 'תוצאות החיפוש'
                  : 'הזדמנויות להשקעה'}
            </h2>
            <div className="rd-source">
              {status === 'loading'
                ? 'טוען נכסים…'
                : status === 'live'
                  ? 'מאגר נכסים'
                  : status === 'demo'
                    ? 'הטעינה נכשלה · נתוני דוגמה'
                    : 'שגיאת טעינה'}
              {status !== 'loading' && (
                <button aria-label="רענון נתונים" onClick={refresh}>
                  <RefreshCw size={15} />
                </button>
              )}
            </div>
          </div>
          <div className="rd-filters">
            {recent && !query && (
              <button
                aria-pressed={showRecent}
                onClick={() => setFilter('recent')}
              >
                אחרון
              </button>
            )}
            {filters.map(([id, label]) => (
              <button
                key={id}
                aria-pressed={id === filter}
                onClick={() => {
                  setFilter(id)
                  setLimit(4)
                }}
              >
                {label}
              </button>
            ))}
            {query && (
              <button
                onClick={() => {
                  search('')
                }}
              >
                ניקוי חיפוש ×
              </button>
            )}
          </div>
          <div className="rd-caption">
            {!showRecent && status !== 'loading' && (
              <p role="status">
                {matches.length === 1
                  ? 'נמצא נכס אחד שמתאים לחיפוש'
                  : matches.length
                    ? 'נמצאו ' + matches.length + ' נכסים ברשימה שנטענה'
                    : 'לא נמצאו נכסים מתאימים ברשימה שנטענה'}
                {query && !ai?.adjusted && ' עבור ״' + query + '״'}
                {ai?.adjusted && ' · לפי התנאים המעודכנים'}
                {(criteria?.positive ||
                  criteria?.minYield != null ||
                  query.includes('תזרים חיובי')) &&
                  ' · התזרים והתשואה לפי השכירות המשוערת של כל נכס'}
              </p>
            )}
            <details>
              <summary>איך מתבצע החיפוש והחישוב?</summary>
              <p>
                חיפוש מקומי ברשימה שנטענה לפי עיר, שכונה, כתובת, חדרים ומחיר
                מרבי. סינון אזורי מכסה ערים נבחרות בדרום ובצפון. כאשר AI פעיל,
                Groq מחלץ תנאים; נשלפים עד שני עמודי מכירה ועמוד שכירות לכל אחת מארבע כתובות חיפוש לכל היותר. הסינון והחישובים מתבצעים מקומית. הערכת השכירות: חציון המחיר המבוקש למ״ר של לפחות שלוש מודעות להשכרה מאותה עיר, שכונה וסוג נכס, בהפרש של עד חצי חדר, כפול שטח הנכס. בלי מספיק מודעות: ממוצע הלמ״ס לעיר ולמספר החדרים, ואם אין, מחיר הנכס כפול תשואת המחוז או התשואה הארצית. זו הערכה, לא מחיר עסקה בפועל.
              </p>
              <p>
                בניתוח שמור מוצגות ההנחות שנשמרו במכשיר. בנכס חדש ההנחות הן הון
                עצמי של {money(terms.equity)}, ריבית {terms.interestRate}% ל־
                {terms.mortgageYears} שנים והוצאות חודשיות של{' '}
                {money(terms.monthlyExpenses)}. אפשר לשנות אותן בבדיקת העסקה.
              </p>
            </details>
          </div>
          {savedError && (
            <p className="rd-saved-error" role="alert">
              {savedError}
              <button
                type="button"
                aria-label="סגירת ההודעה"
                onClick={clearSavedError}
              >
                <X size={16} aria-hidden="true" />
              </button>
            </p>
          )}
          <div className="rd-grid">
            {visible.map((item) => {
              const inputs = showRecent
                ? recent.inputs
                : listingInputs(terms, item)
              return (
                <PropertyCard
                  key={item.id}
                  item={item}
                  inputs={withDealRent(inputs)}
                  budget={profile.budget}
                  featured={visible.length === 1}
                  marked={isSaved(item.id)}
                  pending={isPending(item.id)}
                  onMark={() => toggleSaved(item.id)}
                  onOpen={() => analyze(item, inputs)}
                  onScenario={() => {
                    setEdited(null)
                    setSelection({
                      id: item.id,
                      title: item.title,
                      item,
                      inputs,
                    })
                    setMode('scenario')
                    window.scrollTo(0, 0)
                  }}
                />
              )
            })}
          </div>
          {!showRecent && matches.length > limit && (
            <button className="rd-more" onClick={() => setLimit(limit + 6)}>
              הצגת נכסים נוספים
            </button>
          )}
          {!visible.length && status !== 'loading' && (
            <div className="rd-empty">
              <p>אפשר לשנות את הסינון או להזין עסקה בעצמך.</p>
              <button onClick={() => search('')}>איפוס סינון</button>
              <button
                className="rd-primary"
                onClick={() => {
                  analyze({ id: 'manual', title: 'עסקה ידנית' }, manual)
                }}
              >
                הזנת עסקה
              </button>
            </div>
          )}
        </>
      )}
    </div>
  )
}
