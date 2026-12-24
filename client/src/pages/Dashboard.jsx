import { useEffect, useRef, useState } from 'react'
import {
  ArrowLeft,
  Bookmark,
  X,
  RefreshCw,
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
import { RentHint } from '../components/common/RentHint'
import money from '../utils/formatCurrency'
import { areaWord, isLand } from '../utils/propertyType'
import SmartRecommendations from '../components/dashboard/SmartRecommendations'
import { recommendAlternatives } from '../components/dashboard/recommendations'
import { loadMarket } from '../components/dashboard/market'
import SearchSummary from '../components/dashboard/SearchSummary'
import DashboardHero from '../components/dashboard/DashboardHero'
import DashboardCardSkeleton from '../components/dashboard/DashboardCardSkeleton'
import DashboardCardGallery from '../components/dashboard/DashboardCardGallery'
import OpportunityMap from '../components/dashboard/OpportunityMap'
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
    sizeSqm: item.sizeSqm,
    rooms: item.rooms,
    isBuiltSize: item.isBuiltSize,
    // For the map's area word (built, total or land)
    propertyType: item.type,
  }
}

/**
 * The properties for the places. demoOnError: when loading fails, the sample
 * properties are shown. regionWhenEmpty: when the places (the preferred
 * cities) have no properties, region 1 is loaded instead, in the same
 * loading, and regionFallback says so.
 */
function useListings(placesKey, demoOnError, regionWhenEmpty) {
  const [source, setSource] = useState({ items: [], status: 'loading', key: null })
  const [attempt, retry] = useState(0)
  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller
    async function load() {
      try {
        const get = api.get.bind(api)
        const places = JSON.parse(placesKey)
        let data = await loadMarket(get, places, signal)
        // No places: the server's default, region 1
        const regionFallback =
          regionWhenEmpty && places.length > 0 && !data.items.length
        if (regionFallback) data = await loadMarket(get, [], signal)
        if (!signal.aborted)
          setSource({
            items: data.items,
            // The places with properties, when not all of them have
            shownPlaces: data.allPlacesShown ? null : data.shownPlaces,
            key: placesKey,
            status: 'live',
            regionFallback,
          })
      } catch {
        if (signal.aborted) return
        try {
          if (!signal.aborted)
            setSource({
              items: demoOnError ? normalizeListings(mockProperties) : [],
              key: placesKey,
              status: demoOnError ? 'demo' : 'error',
            })
        } catch {
          if (!signal.aborted) setSource({ items: [], status: 'error', key: placesKey })
        }
      }
    }
    load()
    return () => controller.abort()
  }, [attempt, placesKey, demoOnError, regionWhenEmpty])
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
}) {
  const result =
    inputs.monthlyRent !== '' && +inputs.equity <= +inputs.purchasePrice
      ? calculateInvestment(inputs)
      : null
  const score = result && calculateInvestmentScore(result)
  const land = isLand({ propertyType: item.type })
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
          {/* The same area as the map (built first), and which one it is */}
          {item.sizeSqm > 0 && <span>{item.sizeSqm} מ״ר {areaWord(item)}</span>}
          {item.floor != null && item.floor !== '' && (
            <span>
              {Number(item.floor) === 0 ? 'קומת קרקע' : 'קומה ' + item.floor}
            </span>
          )}
          {item.sizeSqm > 0 && (
            <span>{money(inputs.purchasePrice / item.sizeSqm)} למ״ר {areaWord(item)}</span>
          )}
          {budget > 0 && (
            <span className="rd-budget">
              {inputs.purchasePrice <= budget ? 'בתקציב שלך' : 'מעל התקציב'}
            </span>
          )}
        </div>
        <p className="rd-rent rent-label">
          {/* A plot has no rent estimate */}
          {land && inputs.monthlyRent === '' ? (
            'שכירות: לא רלוונטי למגרש'
          ) : (
            <>
              {inputs.rentSource === 'estimate' ? 'שכירות משוערת' : 'שכירות'}:{' '}
              {inputs.monthlyRent !== '' ? money(+inputs.monthlyRent) : 'אין מספיק נתונים'}
            </>
          )}
          <RentHint
            source={inputs.rentSource}
            amount={inputs.monthlyRent}
            estimate={inputs.rentEstimate}
            land={land}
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
        </div>
      </div>
    </article>
  )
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
      // Every photo, so the analysis gallery can browse them too
      images: item.images,
      // Built area first, like the rest of the app (the rent estimate uses it)
      sizeSqm: item.sizeSqm,
      isBuiltSize: item.isBuiltSize,
      builtSizeSqm: item.builtSizeSqm,
      totalSizeSqm: item.totalSizeSqm,
      propertyType: item.type,
    }
    navigate('/analysis', { state: { dashboardDeal: { property, inputs } } })
    window.scrollTo(0, 0)
  }
  const profile = user?.investorProfile ?? {}
  const [ai, setAi] = useState(previous?.ai || null)
  // Without an AI search: the preferred cities (the first four, as in an AI
  // search), else region 1 (the server's default without a location)
  const preferredCities = [
    ...new Set(
      (profile.preferredCities ?? [])
        .map((city) => String(city).trim())
        .filter(Boolean),
    ),
  ].slice(0, 4)
  const preferredKey = JSON.stringify(preferredCities)
  // Preferred cities found with no properties are kept until the end of the
  // visit (as on the properties page): the next time, region 1 at once.
  // Other preferred cities are tried again.
  const emptyKey =
    'realvest.dashboard.emptyPreferred.' + (user?.email || user?._id || 'guest')
  const [emptyPreferred] = useState(() => {
    try {
      return sessionStorage.getItem(emptyKey)
    } catch {
      return null
    }
  })
  const loadPreferred =
    preferredCities.length > 0 && emptyPreferred !== preferredKey
  const aiPlaces = ai?.filters?.places
  const { items, status, refresh, shownPlaces, regionFallback } = useListings(
    JSON.stringify(aiPlaces || (loadPreferred ? preferredCities : [])),
    // As before: the sample properties only when no city was asked for
    !aiPlaces?.length,
    !aiPlaces && loadPreferred,
  )
  useEffect(() => {
    if (!regionFallback) return
    try {
      sessionStorage.setItem(emptyKey, preferredKey)
    } catch {
      /* tried again on the next visit */
    }
  }, [regionFallback, emptyKey, preferredKey])
  // The apartment chosen on the opportunity map
  const [mapSelected, setMapSelected] = useState(null)
  // The apartment clicked on the map ({ id, order }): its card first, then
  // the apartments nearest to it on the map
  const [picked, setPicked] = useState(null)
  const [enabled, setEnabled] = useState(Boolean(previous?.ai?.filters))
  const pending = useRef(null)
  useEffect(() => () => pending.current?.abort(), [])
  const [query, setQuery] = useState(previous?.query || '')
  const [draft, setDraft] = useState(previous?.query || '')
  // A return saved while "last" was still a filter goes back to all
  const [filter, setFilter] = useState(
    previous?.filter === 'recent' ? 'all' : previous?.filter || 'all',
  )
  const [limit, setLimit] = useState(previous?.limit || 4)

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
    setDraft(value)
    setQuery(value)
    setFilter('all')
    setLimit(4)
    setPicked(null)
  }
  return (
    <div className={'rd' + (query ? ' rd-searching' : '')}>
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
        onSearch={smartSearch}
        busy={ai?.loading}
        enabled={enabled}
        onToggle={() => {
          if (enabled && ai) search(draft.trim())
          setEnabled(!enabled)
        }}
      />
      <SearchSummary
        state={ai}
        clear={() => {
          setEnabled(false)
          search(query)
        }}
      />
      <OpportunityMap
        properties={matches.map(toMapProperty)}
        loading={Boolean(ai?.loading) || (status === 'loading' && !matches.length)}
        searching={Boolean(query)}
        selectedId={mapSelected}
        onSelect={setMapSelected}
        pickedId={pickedActive ? picked.id : null}
        onPick={(id, order) => {
          setPicked({ id, order })
          setLimit(4)
        }}
      />
      {/* Only some places have properties (a failed search, or none for sale): the ones shown */}
      {!ai?.loading && status === 'live' && shownPlaces?.length > 0 && (
        <p role="status">מוצגים נכסים מהערים: {shownPlaces.join(', ')}</p>
      )}
      {!ai?.loading && (
        <SmartRecommendations options={alternatives} onApply={(filters) => {
          search(query, { ...ai, filters, adjusted: true })
        }} />
      )}
      {ai?.loading ? (
        <div className="rd-grid">{skeletonCards()}</div>
      ) : (
        <>
          <div className="rd-row rd-heading">
            <h2>{query ? 'תוצאות החיפוש' : 'הזדמנויות להשקעה'}</h2>
            {status === 'loading' && (
              <p className="rd-sr-only" role="status">
                טוען נכסים…
              </p>
            )}
            {(status === 'demo' || status === 'error') && (
              <div className="rd-source">
                {status === 'demo'
                  ? 'הטעינה נכשלה · נתוני דוגמה'
                  : 'שגיאת טעינה'}
                <button aria-label="רענון נתונים" onClick={refresh}>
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
          {/* Read by screen readers only, after every search */}
          {status !== 'loading' && (
            <p className="rd-sr-only" role="status">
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
          {!visible.length && status !== 'loading' && (
            <div className="rd-empty">
              <p>לא נמצאו נכסים מתאימים.</p>
            </div>
          )}
        </>
      )}
    </div>
  )
}
