import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import {
  ArrowLeft,
  Bookmark,
  X,
  RefreshCw,
} from 'lucide-react'
import { useNavigate, useNavigationType } from 'react-router-dom'
import useAuth from '../hooks/useAuth'
import useSavedProperties from '../hooks/useSavedProperties'
import { marketPlaces, parseLocalQuery, validLocation } from '../components/dashboard/localQuery'
import api from '../services/api'
import {
  calculateInvestment,
  calculateInvestmentScore,
} from '../utils/investmentCalculations'
import { RentHint } from '../components/common/RentHint'
import money from '../utils/formatCurrency'
import SmartRecommendations from '../components/dashboard/SmartRecommendations'
import { recommendAlternatives } from '../components/dashboard/recommendations'
import { cachedMarketGet, loadMarket, resultsInfo } from '../components/dashboard/market'
import SearchSummary from '../components/dashboard/SearchSummary'
import DashboardHero from '../components/dashboard/DashboardHero'
import DashboardCardSkeleton from '../components/dashboard/DashboardCardSkeleton'
import DashboardCardGallery from '../components/dashboard/DashboardCardGallery'
import OpportunityMap from '../components/dashboard/OpportunityMap'
import {
  grossYield,
  isResidential,
  isPlot,
  normalizeListings,
  searchListings,
} from '../components/dashboard/listings'
import '../styles/dashboard-premium.css'

const InvestmentAdvisor = lazy(() => import('../components/dashboard/InvestmentAdvisor'))

const defaults = {
  monthlyExpenses: 450,
  interestRate: 4.5,
  mortgageYears: 25,
}
const filters = [
  ['all', 'כל הנכסים'],
  ['preferred', 'ערים מועדפות'],
  ['budget', 'בתקציב שלי'],
  // Shown as the cards' bookmark icon; the name is for the tooltip and
  // screen readers
  ['favorites', 'שמורים', true],
]

// Loading cards while properties load, as many as the dashboard shows first
function skeletonCards() {
  return Array.from({ length: 4 }, (_, index) => (
    <DashboardCardSkeleton key={'skeleton-' + index} />
  ))
}

// A dashboard listing in the opportunity map's names
function toMapProperty(item) {
  return {
    adId: item.id,
    title: item.title,
    city: item.city,
    neighborhood: item.area,
    price: item.price,
    sizeSqm: item.displaySize,
    rooms: item.rooms,
    sizeLabel: item.sizeLabel,
  }
}

function useListings(placesKey, paused) {
  const [get] = useState(() => cachedMarketGet(api.get.bind(api)))
  const [source, setSource] = useState({ items: [], status: 'loading', key: null })
  const [attempt, retry] = useState(0)
  useEffect(() => {
    if (paused) return
    const controller = new AbortController()
    const { signal } = controller
    async function load() {
      // Let an immediate cleanup (including StrictMode) cancel before dispatch.
      await Promise.resolve()
      if (signal.aborted) return
      try {
        const data = await loadMarket(get, JSON.parse(placesKey), signal)
        if (!signal.aborted) setSource({ ...data, key: placesKey, status: 'live' })
      } catch {
        if (!signal.aborted) setSource({ items: [], key: placesKey, status: 'error' })
      }
    }
    load()
    return () => controller.abort()
  }, [attempt, placesKey, get, paused])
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
 * is the estimate; an amount the user entered stays. Inputs from before the
 * rent source count as the user's.
 */
function withDealRent(inputs) {
  const estimate = inputs.rentEstimate ?? null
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
  picked,
  marked,
  pending,
  onMark,
  onOpen,
  onAdvisor,
}) {
  const result =
    inputs.monthlyRent !== '' && Number.isFinite(inputs.equity) && +inputs.equity <= +inputs.purchasePrice
      ? calculateInvestment(inputs)
      : null
  const score = result && calculateInvestmentScore(result)
  return (
    <article
      className={
        'rd-card' + (featured ? ' rd-featured' : '') + (picked ? ' rd-picked' : '')
      }
    >
      <DashboardCardGallery
        images={item.images}
        title={item.title}
        removed={item.removed}
      >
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
      </DashboardCardGallery>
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
          {item.displaySize ? <span>{item.displaySize} מ״ר · {item.sizeLabel}</span> : <span>שטח —</span>}
          {item.floor != null && item.floor !== '' && (
            <span>
              {Number(item.floor) === 0 ? 'קומת קרקע' : 'קומה ' + item.floor}
            </span>
          )}
          {item.displaySize > 0 && (
            <span>{money(inputs.purchasePrice / item.displaySize)} למ״ר</span>
          )}
          {budget != null && (
            <span className="rd-budget">
              {inputs.purchasePrice <= budget ? 'בתקציב שלך' : 'מעל התקציב'}
            </span>
          )}
        </div>
        {isPlot(item) ? (
          <p className="rd-rent">מגרש · ניתוח שכירות למגורים אינו חל על נכס זה.</p>
        ) : (
          <>
            <p className="rd-rent rent-label">
              {inputs.rentSource === 'estimate' ? 'שכירות משוערת' : 'שכירות'}:{' '}
              {inputs.monthlyRent !== '' ? money(+inputs.monthlyRent) : 'אין מספיק נתונים'}
              <RentHint
                source={inputs.rentSource}
                amount={inputs.monthlyRent}
                estimate={inputs.rentEstimate}
              />
            </p>
            {inputs.equity == null && inputs.monthlyRent !== '' ? (
              <div className="rd-values">
                <div>תזרים חודשי<b>חסר הון עצמי</b></div>
                <div>תשואה ברוטו<b>{grossYield(inputs.monthlyRent, inputs.purchasePrice).toFixed(2)}%</b></div>
              </div>
            ) : result ? (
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
              {onAdvisor && (
                <button className="rd-advisor-open" aria-haspopup="dialog" onClick={onAdvisor}>
                  לייעוץ השקעות חכם
                </button>
              )}
              <button className="rd-primary" onClick={onOpen}>
                לבדיקת העסקה <ArrowLeft size={18} />
              </button>
            </div>
          </>
        )}
      </div>
    </article>
  )
}

export default function Dashboard() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [advisor, setAdvisor] = useState(null)
  const [rentDrafts, setRentDrafts] = useState(() => new Map())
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
      // Every photo, so the analysis gallery can browse them too
      images: item.images,
      // Built area first, like the rest of the app (the rent estimate uses it)
      sizeSqm: item.sizeSqm || item.size,
      propertyType: item.type,
    }
    navigate('/analysis', { state: { dashboardDeal: { property, inputs } } })
    window.scrollTo(0, 0)
  }
  const profile = user?.investorProfile ?? {}
  const [ai, setAi] = useState(previous?.ai || null)
  const [query, setQuery] = useState(previous?.query || '')
  const [draft, setDraft] = useState('')
  const input = useRef(null)
  const results = useRef(null)
  const [clarify, setClarify] = useState(false)
  const [busy, setBusy] = useState(false)
  const [filter, setFilter] = useState(
    previous?.filter === 'last' ? 'all' : previous?.filter || 'all',
  )
  const criteria = ai?.filters ?? (query ? parseLocalQuery(query) : null)
  const preferred = [...new Set((profile.preferredCities ?? [])
    .map(city => String(city).trim()).filter(Boolean))]
  const places = marketPlaces(criteria, preferred)
  const favoritesOnly = filter === 'favorites'
  const market = useListings(JSON.stringify(places), favoritesOnly)
  const { items } = market
  // The apartment chosen on the opportunity map
  const [mapSelected, setMapSelected] = useState(null)
  // The apartment clicked on the map ({ id, order }): its card first, then
  // the apartments nearest to it on the map
  const [picked, setPicked] = useState(null)
  const [enabled, setEnabled] = useState(Boolean(previous?.ai?.filters))
  const pending = useRef(null)
  useEffect(() => () => pending.current?.abort(), [])
  const [limit, setLimit] = useState(previous?.limit || 4)

  // Marked properties are the user's saved properties on the server
  const {
    savedProperties,
    status: savedStatus,
    reload,
    isSaved,
    isPending,
    toggleSaved,
    error: savedError,
    clearError: clearSavedError,
  } = useSavedProperties()
  const status = favoritesOnly
    ? savedStatus === 'ready' ? 'live' : savedStatus === 'error' ? 'error' : 'loading'
    : market.status
  const refresh = favoritesOnly ? () => { clearSavedError(); reload() } : market.refresh
  const partial = !favoritesOnly && market.partial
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
  const terms = {
    ...defaults,
    equity: criteria?.equity ?? profile.equity ?? null,
  }
  const matches = searchListings(
    favoritesOnly ? savedListings : items, criteria, filter, profile, favorites, terms,
  )
  const alternatives = !partial && status === 'live' && filter === 'all' && !matches.length
    ? recommendAlternatives(items, ai?.filters, terms, profile.budget)
    : []
  // After a click on the map: the order the map gave, while that apartment is
  // in the list. Properties not on the map (no price or size, or new to the
  // list after a filter change) follow, in their usual order.
  const pickedActive = picked && matches.some((item) => item.id === picked.id)
  const ordered = pickedActive
    ? [...matches].sort((a, b) => {
        const rank = (item) => {
          const index = picked.order.indexOf(item.id)
          return index === -1 ? Infinity : index
        }
        return rank(a) === rank(b) ? 0 : rank(a) < rank(b) ? -1 : 1
      })
    : matches
  const visible = ordered.slice(0, limit)
  async function smartSearch(value) {
    if (!value || busy) return input.current?.focus()
    if (enabled && value === query && ai?.filters && !ai.adjusted) return search(value, ai)
    if (!enabled) return search(value)
    pending.current?.abort()
    const request = new AbortController()
    pending.current = request
    setBusy(true)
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
  function editSearch(value) {
    setDraft(value)
    input.current?.focus({ preventScroll: true })
    input.current?.scrollIntoView({ block: 'center' })
  }
  function search(value, parsed = null) {
    const next = parsed?.filters ?? (value ? parseLocalQuery(value) : null)
    if (next?.unclear || next?.places.some(place => !validLocation(place))) {
      setBusy(false)
      setClarify(true)
      editSearch(value)
      return
    }
    setClarify(false)
    pending.current?.abort()
    setAi(parsed)
    setBusy(false)
    setDraft('')
    input.current?.focus({ preventScroll: true })
    setQuery(value)
    setMapSelected(null)
    setFilter('all')
    setLimit(4)
    setPicked(null)
    if (value) requestAnimationFrame(() => {
      results.current?.scrollIntoView({ block: 'start',
        behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' })
    })
  }
  return (
    <div className={'rd' + (query ? ' rd-searching' : '')}>
      {advisor && (
        <Suspense fallback={<p role="status">טוענים את היועץ…</p>}>
          <InvestmentAdvisor
            {...advisor}
            profile={profile}
            searchEquity={criteria?.equity}
            saved={rentDrafts.get(advisor.item.id)}
            onClose={changes => {
              setRentDrafts(old => new Map(old).set(advisor.item.id, changes))
              setAdvisor(null)
            }}
            onAnalyze={(inputs, item) => analyze(item, inputs)}
          />
        </Suspense>
      )}
      <DashboardHero
        draft={draft}
        inputRef={input}
        onDraft={(value) => {
          if (busy) {
            pending.current?.abort()
            setBusy(false)
          }
          setClarify(false)
          setDraft(value)
        }}
        onSearch={smartSearch}
        busy={busy}
        enabled={enabled}
        onToggle={() => {
          if (busy) { pending.current?.abort(); setBusy(false) }
          if (enabled && ai) search(query)
          setEnabled(!enabled)
        }}
      />
      {clarify && !busy && (
        <p role="status">לא זיהינו את כל התנאים. נא לדייק את החיפוש, למשל ״בעיר קצרין עד מיליון וחצי״. התוצאות הקודמות נשמרו.</p>
      )}
      {query && !busy && (
        <div className="rd-ai-summary">
          <b>חיפוש פעיל</b> <bdi>{query}</bdi>
          <button type="button" onClick={() => search('')}>איפוס חיפוש</button>
        </div>
      )}
      <SearchSummary
        state={busy ? { loading: true } : ai}
        clear={() => {
          setEnabled(false)
          search(query)
        }}
      />
      <OpportunityMap
        properties={matches.map(toMapProperty)}
        loading={Boolean(busy) || (status === 'loading' && !matches.length)}
        budget={profile.budget ?? null}
        searching={Boolean(query) && status === 'live' && !partial}
        selectedId={mapSelected}
        onSelect={setMapSelected}
        pickedId={pickedActive ? picked.id : null}
        onPick={(id, order) => {
          setPicked({ id, order })
          setLimit(4)
        }}
      />
      {busy ? (
        <div className="rd-grid">{skeletonCards()}</div>
      ) : (
        <>
          <div ref={results} className="rd-results" role="region" aria-label="רשימת נכסים">
            <div className="rd-row rd-heading">
              <h2>{query ? 'תוצאות החיפוש' : 'הזדמנויות להשקעה'}</h2>
              {status === 'loading' && (
                <p role="status">טוענים נכסים…</p>
              )}
              {status === 'error' && (
                <div className="rd-source" role="alert">
                  {favoritesOnly ? 'טעינת השמורים נכשלה' : 'טעינת הנכסים נכשלה'}
                  <button title="ניסיון נוסף" aria-label="ניסיון נוסף" onClick={refresh}>
                    <RefreshCw size={15} />
                  </button>
                </div>
              )}
              {/* After a search no option is marked: choosing one leaves the
                  search and shows that option */}
              <div className="rd-filters" role="group" aria-label="סינון נכסים">
                {filters.map(([id, label, iconOnly]) => {
                  const pressed = !query && id === filter
                  return (
                    <button
                      key={id}
                      aria-pressed={pressed}
                      aria-label={iconOnly ? label : undefined}
                      title={iconOnly ? label : undefined}
                      className={iconOnly ? 'rd-filter-icon' : undefined}
                      onClick={() => {
                        if (query) search('')
                        setFilter(id)
                        setLimit(4)
                      }}
                    >
                      {iconOnly ? (
                        <Bookmark
                          size={17}
                          fill={pressed ? 'currentColor' : 'none'}
                          aria-hidden="true"
                        />
                      ) : (
                        label
                      )}
                    </button>
                  )
                })}
              </div>
            </div>
            <div className="rd-results-meta">
              {status === 'live' && (
                <span role="status">{resultsInfo({
                  saved: favoritesOnly,
                  locations: favoritesOnly
                    ? [...new Set(savedListings.map(item => item.city).filter(Boolean))]
                    : market.locations,
                  matches: matches.length,
                  total: favoritesOnly ? savedListings.length : items.length,
                  partial,
                })}</span>
              )}
              {query && <button type="button" onClick={() => editSearch(query)}>עריכת החיפוש</button>}
              {partial && market.failed && (
                <span>חלק מהנתונים לא נטענו עבור {market.failedPlaces.join(', ')}. <button onClick={refresh}>ניסיון נוסף</button></span>
              )}
              {partial && places.length > 4 && <span>החיפוש מוגבל לארבעה מקומות.</span>}
              {(criteria?.positive || criteria?.minYield != null) &&
                <span>התזרים והתשואה מבוססים על שכירות משוערת.</span>}
            </div>
          </div>
          <SmartRecommendations options={alternatives} onApply={(filters) => {
            search(query, { ...ai, filters, adjusted: true })
          }} />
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
              const inputs = listingInputs(terms, item)
              return (
                <PropertyCard
                  key={item.id}
                  item={item}
                  inputs={withDealRent(inputs)}
                  budget={profile.budget}
                  featured={visible.length === 1}
                  picked={pickedActive && item.id === picked.id}
                  marked={isSaved(item.id)}
                  pending={isPending(item.id)}
                  onMark={() => toggleSaved(item.id)}
                  onAdvisor={isResidential(item)
                    ? () => setAdvisor({ item, inputs: withDealRent(inputs) })
                    : undefined}
                  onOpen={() => analyze(item, inputs)}
                />
              )
            })}
            {status === 'loading' && !visible.length && skeletonCards()}
          </div>
          {matches.length > limit && (
            <button className="rd-more" onClick={() => setLimit(limit + 6)}>
              הצגת נכסים נוספים
            </button>
          )}
          {!visible.length && status === 'live' && (
            <div className="rd-empty">
              <p>{criteria?.positive && terms.equity == null ? 'לסינון לפי תזרים יש להשלים הון עצמי.'
                : (criteria?.myBudget || filter === 'budget') && profile.budget == null ? 'יש להשלים תקציב השקעה בפרופיל.'
                : partial ? 'אין התאמות בנתונים שנטענו.'
                : favoritesOnly ? 'אין נכסים שמורים להצגה.'
                : filter === 'preferred' && !preferred.length ? 'עדיין לא נבחרו ערים מועדפות.'
                : 'לא נמצאו נכסים מתאימים ברשימה שנטענה.'}</p>
            </div>
          )}
        </>
      )}
    </div>
  )
}
