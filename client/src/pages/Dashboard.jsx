import { lazy, Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { ArrowLeft, Bookmark, Sparkles } from 'lucide-react'
import { Link, useLocation, useNavigate, useNavigationType } from 'react-router-dom'
import useAuth from '../hooks/useAuth'
import useSavedProperties from '../hooks/useSavedProperties'
import { marketPlaces, parseLocalQuery, validLocation } from '../components/dashboard/localQuery'
import api from '../services/api'
import { calculateInvestment } from '../utils/investmentCalculations'
import { InfoHint } from '../components/common/RentHint'
import Notice, { NoticeLine } from '../components/common/Notice'
import { PLOT_RENT_HINT } from '../utils/compareMessages'
import money from '../utils/formatCurrency'
import SmartRecommendations from '../components/dashboard/SmartRecommendations'
import { recommendAlternatives } from '../components/dashboard/recommendations'
import { cachedMarketGet, loadMarket } from '../components/dashboard/market'
import { describeEmpty, describeStatus } from '../components/dashboard/dashboardStatus'
import { explainRent } from '../utils/rentEstimate'
import { rentConfidence } from '../utils/advisor'
import { listingFit, listingInputs, orderByFit, withAdvisorRent } from '../components/dashboard/fitOrder'
import DashboardHero from '../components/dashboard/DashboardHero'
import DashboardCardSkeleton from '../components/dashboard/DashboardCardSkeleton'
import FitRing from '../components/dashboard/FitRing'
import PropertyImageGallery from '../components/compare/PropertyImageGallery'
import OpportunityMap from '../components/dashboard/OpportunityMap'
import {
  areaWordOf,
  grossYield,
  isResidential,
  isPlot,
  normalizeListings,
  searchListings,
} from '../components/dashboard/listings'
import '../styles/compare.css'
import '../styles/dashboard-premium.css'
import '../components/dashboard/DashboardLayout.css'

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
    areaWord: areaWordOf(item),
  }
}

// Why a plot has no rent, as on the Compare page; here the rent is entered
// in the deal check
const PLOT_HINT = {
  ...PLOT_RENT_HINT,
  note: 'אם ידועה שכירות, אפשר להזין אותה בניתוח ההשקעה, והתשואה תחושב לפיה.',
}

/**
 * The listings of the places (JSON). With fallback, places that have no
 * listings at all are replaced by Yad2 without a city, and fallbackFrom
 * names them.
 */
function useListings(placesKey, paused, fallback = false) {
  const [get] = useState(() => cachedMarketGet(api.get.bind(api)))
  const [source, setSource] = useState({ items: [], status: 'loading', key: null })
  const key = placesKey + (fallback ? '|fallback' : '')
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
        const places = JSON.parse(placesKey)
        let data = await loadMarket(get, places, signal)
        if (fallback && places.length && !data.items.length && !data.failed) {
          data = { ...(await loadMarket(get, [], signal)), fallbackFrom: places }
        }
        if (!signal.aborted) setSource({ ...data, key, status: 'live' })
      } catch {
        if (!signal.aborted) setSource({ items: [], key, status: 'error' })
      }
    }
    load()
    return () => controller.abort()
  }, [attempt, placesKey, key, fallback, get, paused])
  return {
    ...(source.key === key ? source : { items: [], status: 'loading' }),
    refresh: () => {
      setSource({ items: [], status: 'loading' })
      retry((n) => n + 1)
    },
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
  fit,
}) {
  const result =
    inputs.monthlyRent !== '' && Number.isFinite(inputs.equity) && +inputs.equity <= +inputs.purchasePrice
      ? calculateInvestment(inputs)
      : null
  const hasRent = inputs.monthlyRent != null && inputs.monthlyRent !== ''
  const confidence = hasRent && !isPlot(item) ? rentConfidence(inputs) : ''
  const hint = explainRent({ source: inputs.rentSource, amount: inputs.monthlyRent, estimate: inputs.rentEstimate })
  const flow = hasRent ? result?.monthlyCashFlow : null
  const yieldRate = hasRent && !isPlot(item)
    ? result?.grossYield ?? (inputs.equity == null ? grossYield(inputs.monthlyRent, inputs.purchasePrice) : null)
    : null
  return (
    <article
      className={
        'rd-card' + (featured ? ' rd-featured' : '') + (picked ? ' rd-picked' : '')
      }
    >
      {/* The photos as on Compare and the pool: bare white icons, the
          arrows, expand and counter on hover, the dots, a gold mark when
          saved */}
      <div className="compare-property-media">
        <PropertyImageGallery
          images={item.images}
          city={item.city}
        />
        {item.id !== 'manual' && (
          <button
            type="button"
            className={'compare-save-button' + (marked ? ' is-saved' : '')}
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
            <Bookmark size={22} fill={marked ? 'currentColor' : 'none'} aria-hidden="true" />
          </button>
        )}
      </div>
      <div className="rd-info">
        {/* The details on the right, the personal fit ring in a quiet column
            of its own on the left */}
        <div className="rd-card-top">
          <div className="rd-card-main">
            <div className="rd-row">
              <div>
                <h3>
                  {isPlot(item) && item.city
                    ? 'מגרש ב' + item.city
                    : item.rooms && item.city
                      ? item.rooms + ' חדרים ב' + item.city
                      : item.title}
                </h3>
                {item.area && <small>· {item.area}</small>}
              </div>
            </div>
            <div className="rd-facts">
              {item.displaySize ? <span>{item.displaySize} מ״ר {areaWordOf(item)}</span> : <span>שטח —</span>}
              {item.floor != null && item.floor !== '' && (
                <span>
                  {Number(item.floor) === 0 ? 'קומת קרקע' : 'קומה ' + item.floor}
                </span>
              )}
              {item.displaySize > 0 && (
                <span>{money(inputs.purchasePrice / item.displaySize)} למ״ר {areaWordOf(item)}</span>
              )}
            </div>
            {/* The price, and beside it in soft words whether it is within
                the budget */}
            <div className="rd-price-row">
              <strong className="rd-price">{money(+inputs.purchasePrice)}</strong>
              {budget != null && (
                <span className={'rd-budget-note' + (inputs.purchasePrice <= budget ? '' : ' is-over')}>
                  {inputs.purchasePrice <= budget ? 'בתקציב שלך' : 'מעל התקציב'}
                </span>
              )}
            </div>
          </div>
          {fit !== undefined && <FitRing fit={fit} plot={isPlot(item)} />}
        </div>
        {isPlot(item) ? (
          <p className="rd-rent rent-label">
            שכירות: לא רלוונטי למגרש <InfoHint {...PLOT_HINT} />
          </p>
        ) : (
          <>
            <div className="rd-values">
              <div>
                <span className="rent-label">
                  {inputs.rentSource === 'estimate' ? 'שכירות משוערת' : 'שכירות'}
                  <InfoHint {...hint} label="מקור השכירות ורמת האמינות" note={confidence || hint.note} />
                </span>
                <b>{hasRent ? money(+inputs.monthlyRent) : '—'}</b>
              </div>
              <div>
                תשואה ברוטו
                <b>{Number.isFinite(yieldRate) ? yieldRate.toFixed(2) + '%' : '—'}</b>
              </div>
              <div>
                תזרים חודשי
                <b dir="ltr" className={flow < 0 ? 'rd-loss' : undefined}>
                  {Number.isFinite(flow) ? money(flow) : '—'}
                </b>
              </div>
            </div>
            {!result && <small>
              {+inputs.equity > +inputs.purchasePrice
                ? 'יש לעדכן את סכום ההון העצמי להשקעה'
                : hasRent ? 'חסר הון עצמי לחישוב התזרים' : 'כדי לחשב תזרים, יש להזין שכירות צפויה'}
            </small>}
          </>
        )}
        <div className="rd-card-actions">
          {onAdvisor && (
            <button className="rd-advisor-open" aria-haspopup="dialog" onClick={onAdvisor}>
              <Sparkles size={17} aria-hidden="true" /> לייעוץ השקעות חכם
            </button>
          )}
          {/* Light stone, an arrow and a light sweeping across under the
              pointer; the advisor beside it is light green */}
          <button className="rd-analyze" onClick={onOpen}>
            <span>לניתוח ההשקעה</span>
            <ArrowLeft className="rd-analyze-arrow" size={17} aria-hidden="true" />
          </button>
        </div>
      </div>
    </article>
  )
}

export default function Dashboard() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [advisor, setAdvisor] = useState(null)
  const [rentDrafts, setRentDrafts] = useState(() => new Map())
  // The dashboard always opens at the top of the page: from the top nav, on
  // the way back from another page, and on a click on its own nav link
  // (a new location key, the page stays mounted), as Compare does
  const { key: locationKey } = useLocation()
  useLayoutEffect(() => {
    window.scrollTo(0, 0)
  }, [locationKey])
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
  const profile = useMemo(() => user?.investorProfile ?? {}, [user])
  const preferred = [...new Set((profile.preferredCities ?? [])
    .map(city => String(city).trim()).filter(Boolean))]
  // The search, the opportunity map and the list always show one source:
  // the search, or the chosen tab (by default the preferred cities)
  const defaultFilter = preferred.length ? 'preferred' : 'all'
  const [ai, setAi] = useState(previous?.ai || null)
  const [query, setQuery] = useState(previous?.query || '')
  // The field keeps the search while its results are shown
  const [draft, setDraft] = useState(previous?.query || '')
  const input = useRef(null)
  const results = useRef(null)
  // Set by a click on the map: on a narrow screen the list is below the map
  const pickScroll = useRef(false)
  const [clarify, setClarify] = useState(false)
  const [busy, setBusy] = useState(false)
  const [filter, setFilter] = useState(
    previous?.filter && previous.filter !== 'last' ? previous.filter : defaultFilter,
  )
  // A tab the user chose. Only the default tab, when its preferred cities
  // have no listings, falls back to all properties
  const [chosen, setChosen] = useState(Boolean(previous?.filter))
  const criteria = useMemo(() => ai?.filters ?? (query ? parseLocalQuery(query) : null), [ai, query])
  const [sortByFit, setSortByFit] = useState(previous?.sortByFit === true)
  const favoritesOnly = !query && filter === 'favorites'
  // "ערים מועדפות" without preferred cities loads nothing
  const noPreferred = !query && filter === 'preferred' && !preferred.length
  // "כל הנכסים" is Yad2 without a city; "ערים מועדפות" and "בתקציב שלי"
  // load the preferred cities
  const places = criteria
    ? marketPlaces(criteria, preferred)
    : filter === 'all' ? [] : preferred
  const market = useListings(
    JSON.stringify(places),
    favoritesOnly || noPreferred,
    !query && filter === 'preferred' && !chosen,
  )
  const items = useMemo(() => noPreferred ? [] : market.items, [noPreferred, market.items])
  // The tab that is marked: "כל הנכסים" after a fall back
  const shownFilter = !favoritesOnly && market.fallbackFrom ? 'all' : filter
  // The apartment chosen on the opportunity map
  const [mapSelected, setMapSelected] = useState(previous?.picked?.id ?? null)
  // The apartment clicked on the map ({ id, order }): its card first, then
  // the apartments nearest to it on the map. Kept on a return from the deal
  const [picked, setPicked] = useState(previous?.picked || null)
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
    : noPreferred ? 'live' : market.status
  const refresh = favoritesOnly ? () => { clearSavedError(); reload() } : market.refresh
  const partial = !favoritesOnly && Boolean(market.partial)
  const equity = criteria?.equity ?? profile.equity ?? null
  const terms = useMemo(() => ({ ...defaults, equity }), [equity])
  const listFilter = query || filter === 'preferred' ? 'all' : filter
  const sourceListings = useMemo(() => {
    if (!favoritesOnly) return items
    // The "marked" filter shows the saved snapshots, even when a property is
    // not in the current search results (the server leaves out a listing
    // removed from Yad2)
    // A saved property that is also in the search results gets the same rent
    // estimate (the one from similar rentals, when found there)
    return normalizeListings(savedProperties).map((item) => {
      const live = items.find((listing) => listing.id === item.id)
      return {
        ...item,
        ...(live && {
          rent: live.rent,
          rentEstimate: live.rentEstimate,
          rentSource: live.rentSource,
        }),
      }
    })
  }, [items, favoritesOnly, savedProperties])
  const effectiveListings = useMemo(() => rentDrafts.size
    ? sourceListings.map(item => withAdvisorRent(item, rentDrafts.get(item.id)))
    : sourceListings, [sourceListings, rentDrafts])
  const matches = useMemo(() => searchListings(
    effectiveListings, criteria, listFilter, profile,
    favoritesOnly ? savedProperties.map(property => property.id) : [], terms,
  ), [effectiveListings, criteria, listFilter, profile, favoritesOnly, savedProperties, terms])
  // Every card shows its personal fit ring, so the scores are there also
  // when the list keeps its own order; the toggle only sorts by them
  const fits = useMemo(
    () => orderByFit(matches, item => listingFit(item, listingInputs(terms, item), profile)),
    [matches, terms, profile],
  )
  const ranking = sortByFit ? fits : null
  function analyze(item, dealInputs) {
    const inputs = withDealRent(dealInputs)
    try {
      sessionStorage.setItem(
        returnKey,
        JSON.stringify({ query, filter, limit, picked, sortByFit, ai: ai?.filters ? ai : null }),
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
  const alternatives = query && !partial && status === 'live' && !matches.length
    ? recommendAlternatives(effectiveListings, ai?.filters, terms, profile.budget)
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
    : ranking?.items ?? matches
  const visible = ordered.slice(0, limit)
  // On a narrow screen the chosen card is out of sight, under the map
  useEffect(() => {
    if (!pickScroll.current) return
    pickScroll.current = false
    const card = document.querySelector('.rd-card.rd-picked')
    if (!card || !window.matchMedia('(max-width: 900px)').matches) return
    const { top, bottom } = card.getBoundingClientRect()
    if (top >= 0 && bottom <= window.innerHeight) return
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    card.scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: 'start' })
  }, [picked])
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
  /** A new search, or '' to leave it (back to the default tab). */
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
    setDraft(value)
    input.current?.focus({ preventScroll: true })
    setQuery(value)
    setMapSelected(null)
    setFilter(value ? 'all' : defaultFilter)
    setChosen(false)
    setLimit(4)
    setPicked(null)
    if (value) requestAnimationFrame(() => {
      results.current?.scrollIntoView({ block: 'start',
        behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' })
    })
  }
  /** A tab: it leaves the search and a property picked on the map. */
  function chooseFilter(id) {
    if (query) search('')
    setFilter(id)
    setChosen(true)
    setLimit(4)
    setPicked(null)
    setMapSelected(null)
  }

  // Where a search without a city looked (Yad2 is asked for four cities)
  const asked = [...new Set(places)]
  const searchedIn = !criteria || criteria.places.length ? null
    : criteria.region
      ? { kind: 'region', name: criteria.region, places: asked.slice(0, 4), total: asked.length }
      : asked.length ? { kind: 'preferred', places: asked.slice(0, 4) } : { kind: 'default' }
  const line = status === 'error' ? null : describeStatus({
    busy,
    loading: status === 'loading',
    query,
    ai,
    filter: shownFilter,
    count: matches.length,
    preferred,
    failedPlaces: favoritesOnly ? [] : market.failedPlaces ?? [],
    emptyPlaces: favoritesOnly ? [] : market.emptyPlaces ?? [],
    fallbackFrom: favoritesOnly ? null : market.fallbackFrom,
    budget: profile.budget ?? null,
    picked: Boolean(pickedActive),
    // A region names its cities instead
    tooManyPlaces: Boolean(query) && !criteria?.region && asked.length > 4,
    estimatedRent: Boolean(criteria?.positive || criteria?.minYield != null),
    searchedIn,
  })
  const lineActions = {
    retry: ['ניסיון נוסף', refresh],
    unpick: ['ביטול הבחירה', () => {
      setPicked(null)
      setMapSelected(null)
    }],
    profile: ['בחירת ערים בפרופיל', () => navigate('/profile')],
    local: ['מעבר לחיפוש מקומי', () => {
      setEnabled(false)
      search(query)
    }],
  }
  const empty = !busy && !visible.length && status === 'live' && describeEmpty({
    query,
    filter: shownFilter,
    preferred,
    budget: profile.budget ?? null,
    equity: terms.equity,
    criteria,
    failed: Boolean(market.failed) && !favoritesOnly,
    searchedIn,
  })

  return (
    <div className={'rd rd-final' + (query ? ' rd-searching' : '')}>
      {advisor && (
        <Suspense fallback={<p role="status">טוענים את היועץ…</p>}>
          <InvestmentAdvisor
            {...advisor}
            profile={profile}
            searchEquity={criteria?.equity}
            saved={rentDrafts.get(advisor.item.id)}
            onClose={changes => {
              setRentDrafts(old => {
                const saved = old.get(advisor.item.id)
                if ((saved?.manual ?? null) === changes.manual && (saved?.rooms ?? '') === changes.rooms) return old
                return new Map(old).set(advisor.item.id, changes)
              })
              setAdvisor(null)
            }}
            onAnalyze={(inputs, item) => analyze(item, inputs)}
          />
        </Suspense>
      )}
      <DashboardHero
        name={user?.fullName?.trim().split(/\s+/)[0]}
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
        onClear={() => {
          setClarify(false)
          if (query) search('')
          else setDraft('')
          input.current?.focus({ preventScroll: true })
        }}
        busy={busy}
        enabled={enabled}
        onToggle={() => {
          if (busy) { pending.current?.abort(); setBusy(false) }
          if (enabled && ai) search(query)
          setEnabled(!enabled)
        }}
      >
        {clarify && !busy && (
          <NoticeLine tone="error" className="rd-search-error" role="alert">
            לא זיהינו את כל התנאים. נסו לדייק, למשל ״3 חדרים בחיפה עד מיליון וחצי״. התוצאות הקודמות נשארו.
          </NoticeLine>
        )}
      </DashboardHero>
      {/* After a search no option is marked: choosing one leaves the
          search and shows that option */}
      <div className="rd-filters" role="group" aria-label="סינון נכסים">
        {filters.map(([id, label, iconOnly]) => {
          const pressed = !query && id === shownFilter
          return (
            <button
              key={id}
              aria-pressed={pressed}
              aria-label={iconOnly ? label : undefined}
              title={iconOnly ? label : undefined}
              className={iconOnly ? 'rd-filter-icon' : undefined}
              onClick={() => chooseFilter(id)}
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
        {/* The sort, at the far left end of the row, the tabs on the right:
            one press orders the loaded properties by the personal fit
            score, high to low (and cancels a pick on the map); another
            press brings back the original order */}
        <button
          type="button"
          className="rd-sort-toggle"
          aria-pressed={sortByFit && !pickedActive}
          title="מיון הנכסים שנטענו לפי ציון התאמה אישי להשקעה, מהגבוה לנמוך"
          onClick={() => {
            const on = !(sortByFit && !pickedActive)
            setPicked(null)
            setMapSelected(null)
            setSortByFit(on)
          }}
        >
          ציון התאמה
        </button>
      </div>
      <OpportunityMap
        properties={matches.filter(item => !isPlot(item)).map(toMapProperty)}
        plotsHidden={matches.filter(isPlot).length}
        loading={Boolean(busy) || (status === 'loading' && !matches.length)}
        budget={profile.budget ?? null}
        // Under the pointer, else the apartment picked by a click, else the
        // first card of the list (its first apartment on the map)
        selectedId={mapSelected ?? (pickedActive ? picked.id : visible.find(item => !isPlot(item))?.id) ?? null}
        onSelect={setMapSelected}
        pickedId={pickedActive ? picked.id : null}
        onPick={(id, order) => {
          // A second click on the same apartment cancels the choice
          if (pickedActive && picked.id === id) {
            setPicked(null)
            return
          }
          setPicked({ id, order })
          setLimit(4)
          pickScroll.current = true
        }}
      />
      <div ref={results} className="rd-results" role="region" aria-label="רשימת נכסים">
        <div className="rd-row rd-heading">
          <h2>{query ? 'תוצאות החיפוש' : 'הזדמנויות להשקעה'}</h2>
        </div>
        {/* One line: what the search, the map and the list show now */}
        {line && (
          <NoticeLine tone={line.tone} className="rd-status" role="status" aria-live="polite">
            <span>
              {line.text}
              {line.action && (
                <>
                  {' '}
                  <button
                    type="button"
                    className="notice-line-action"
                    onClick={lineActions[line.action][1]}
                  >
                    {lineActions[line.action][0]}
                  </button>
                </>
              )}
            </span>
          </NoticeLine>
        )}
        {status === 'error' && (
          <Notice tone="error" role="alert" className="rd-notice" onRetry={refresh}>
            {favoritesOnly ? 'הנכסים השמורים לא נטענו.' : 'הנכסים לא נטענו.'}
          </Notice>
        )}
      </div>
      {savedError && (
        <Notice tone="error" role="alert" className="rd-notice" onClose={clearSavedError}>
          {savedError}
        </Notice>
      )}
      <div className="rd-grid">
        {busy
          ? skeletonCards()
          : visible.map((item) => {
              const inputs = listingInputs(terms, item)
              return (
                <PropertyCard
                  key={item.id}
                  item={item}
                  inputs={inputs}
                  budget={profile.budget}
                  fit={fits.scores.get(item)}
                  featured={visible.length === 1}
                  picked={pickedActive && item.id === picked.id}
                  marked={isSaved(item.id)}
                  pending={isPending(item.id)}
                  onMark={() => toggleSaved(item.id)}
                  onAdvisor={isResidential(item) || isPlot(item)
                    ? () => setAdvisor({ item, plot: isPlot(item), inputs: listingInputs(terms, item.originalListing ?? item) })
                    : undefined}
                  onOpen={() => analyze(item, inputs)}
                />
              )
            })}
        {!busy && status === 'loading' && !visible.length && skeletonCards()}
      </div>
      {!busy && matches.length > limit && (
        <button type="button" className="rd-more" onClick={() => setLimit(limit + 6)}>
          טען עוד נכסים
        </button>
      )}
      {empty && (
        <div className="rd-empty">
          <h3>{empty.title}</h3>
          <p>
            {empty.text}
            {empty.action === 'profile' && (
              <>
                {' '}
                <Link to="/profile">מעבר לפרופיל</Link>
              </>
            )}
            {empty.action === 'all' && (
              <>
                {' '}
                <button type="button" className="rd-empty-action" onClick={() => chooseFilter('all')}>
                  הצגת כל הנכסים
                </button>
              </>
            )}
          </p>
        </div>
      )}
      <SmartRecommendations options={alternatives} onApply={(filters) => {
        search(query, { ...ai, filters, adjusted: true })
      }} />
    </div>
  )
}
