import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowLeft, RefreshCcw, Search } from 'lucide-react'
import FilterSelect from '../components/common/FilterSelect'
import Notice, { NoticeLine } from '../components/common/Notice'
import PropertyCard from '../components/common/PropertyCard'
import PropertyCardSkeleton from '../components/common/PropertyCardSkeleton'
import useAuth from '../hooks/useAuth'
import useCityRegions from '../hooks/useCityRegions'
import useSavedProperties from '../hooks/useSavedProperties'
import api from '../services/api'
import { getToken } from '../services/tokenStorage'
import {
  createFeed,
  emptyPlaces,
  feedSnapshot,
  fillFeed,
  hasMorePages,
  restoreFeed,
} from '../utils/propertyFeed'
import {
  propertiesSessionKey,
  readPropertiesSession,
  writePropertiesSession,
} from '../utils/propertiesSession'
import '../styles/properties.css'

// Properties shown at first and added by each "load more"
const SHOW_STEP = 12
// Loading cards under the grid while "load more" waits for a new page
const SKELETONS_ON_MORE = 4
// Without preferred cities (or none with properties) the list is region 1
const DEFAULT_REGION = 1
// The profile keeps up to 4 preferred cities; a profile saved before that
// limit may hold more, and only its first 4 are loaded (as on the dashboard)
const MAX_PREFERRED_CITIES = 4
// The server's search address field accepts up to 100 characters
const SEARCH_MAX_LENGTH = 100
const LOADING_VIEW = {
  items: [],
  visible: 0,
  status: 'loading',
  failure: '',
  hasMore: false,
  limited: false,
  loadingMore: false,
  emptyPlaces: [],
}
const SORT_OPTIONS = ['default', 'price_asc', 'price_desc']
// The city menu: "כל הערים" is the usual list (the preferred cities, else
// region 1), then every locality by district (from data.gov.il, as on the
// profile page). A chosen city that is not in the list (kept from before,
// under an older name) stays a choice, so it is not lost.
function cityMenu(regions, selectedCity) {
  const listed = regions.some((region) => region.cities.includes(selectedCity))
  return [
    { value: '', label: 'כל הערים' },
    ...(selectedCity && !listed
      ? [{ value: selectedCity, label: selectedCity }]
      : []),
    ...regions.map((region) => ({
      group: region.name,
      options: region.cities.map((city) => ({ value: city, label: city })),
    })),
  ]
}
// Grouped like the city menu; closed, a price choice shows in full
const SORT_MENU = [
  { value: 'default', label: 'מיון ברירת מחדל' },
  {
    group: 'לפי מחיר',
    options: [
      { value: 'price_asc', label: 'מהנמוך לגבוה', display: 'מחיר: מהנמוך לגבוה' },
      { value: 'price_desc', label: 'מהגבוה לנמוך', display: 'מחיר: מהגבוה לנמוך' },
    ],
  },
]
// A kept list is shown again for this long; after it only the filters return
const KEPT_LIST_MAX_AGE_MS = 30 * 60 * 1000

// The messages follow docs/MESSAGES_DESIGN.md ("try again" is the refresh
// icon, so no text says it)
const FIRST_PAGE_LIMIT_MESSAGE = 'הגענו למגבלת החיפושים להיום. נסו שוב מחר.'
const MORE_LIMIT_MESSAGE =
  'הגענו למגבלת החיפושים להיום. הנכסים שכבר נטענו נשארים כאן. נסו שוב מחר.'

/**
 * Why a request has nothing to show: 'unknownPlace' (Yad2 knows no such
 * place), 'limit' (the day's searches are used up) or 'failed' (any other
 * failure, a lost connection too). A list with no properties is 'empty'.
 */
function failureOf(error) {
  if (error?.response?.data?.code === 'LOCATION_NOT_FOUND') return 'unknownPlace'
  if (error?.response?.status === 429) return 'limit'
  return 'failed'
}

// A place Yad2 does not know: a typed search can be fixed; a city from the
// menu can only be swapped for another
function unknownPlaceMessage(search, city) {
  return search
    ? `״${search}״ לא מוכר לנו כמקום. נסו שם של עיר, שכונה או רחוב.`
    : `אין ביד 2 נכסים בשם ״${city}״. בחרו יישוב אחר.`
}

const keptText = (value) => (typeof value === 'string' ? value : '')

/**
 * What a return to the page starts from: the kept filters, and the kept
 * list and place while they are recent. Null when nothing was kept.
 */
function readKeptPage(sessionKey) {
  const kept = readPropertiesSession(sessionKey)
  if (!kept) return null
  const saved = kept.filters ?? {}
  const filters = {
    submittedSearch: keptText(saved.submittedSearch),
    selectedCity: keptText(saved.selectedCity),
    emptyPreferred: keptText(saved.emptyPreferred),
  }
  const recent =
    Number.isFinite(kept.savedAt) &&
    Date.now() - kept.savedAt < KEPT_LIST_MAX_AGE_MS
  const feed =
    recent && typeof kept.list?.sourcesKey === 'string'
      ? restoreFeed(kept.list.feed)
      : null
  if (feed) {
    feed.key = kept.list.sourcesKey
    feed.meta = filters
    feed.visible = Math.min(
      Number(kept.list.visible) || SHOW_STEP,
      feed.items.length,
    )
  }
  return {
    ...filters,
    searchTerm: keptText(saved.searchTerm),
    sortBy: SORT_OPTIONS.includes(saved.sortBy) ? saved.sortBy : 'default',
    list: feed?.items.length
      ? { feed, scrollY: Number(kept.list.scrollY) || 0 }
      : null,
  }
}

// What the page shows of a feed (its key, meta and visible are set on it)
function viewOf(feed, failure = '') {
  return {
    key: feed.key,
    items: [...feed.items],
    visible: feed.visible,
    status: 'ready',
    failure,
    // After the day's searches ran out, no more pages are asked for
    hasMore: hasMorePages(feed) && !feed.limited,
    limited: Boolean(feed.limited),
    loadingMore: false,
    // Places with nothing to show (unknown to Yad2, or no properties)
    emptyPlaces: emptyPlaces(feed),
  }
}

/**
 * The properties of the searches in `sourcesKey` (a JSON array of
 * GET /api/properties params), SHOW_STEP at a time. showMore() shows the
 * next SHOW_STEP and, when the loaded ones run out, asks for the next page.
 *
 * `meta` (the page's filters for this search) travels with its list. The
 * last list that had properties is remembered (at first `keptFeed`, from a
 * return to the page): going back to its search shows it with no request.
 * When a new search has nothing to show, onFirstPageFailed({ failure,
 * meta }) is told; 'handled' means the page asks for another search,
 * anything else shows the failure in place of a list.
 */
function usePropertyPages(sourcesKey, { keptFeed, meta, onFirstPageFailed }) {
  const feedRef = useRef(null)
  // Cancels the shown search's requests when the search changes
  const signalRef = useRef(null)
  const lastGoodRef = useRef(keptFeed?.key === sourcesKey ? keptFeed : null)
  const metaRef = useRef(meta)
  const failedRef = useRef(onFirstPageFailed)
  const [view, setView] = useState(() =>
    keptFeed?.key === sourcesKey
      ? viewOf(keptFeed)
      : { key: null, ...LOADING_VIEW },
  )

  // Runs before the feed effect below, so a new feed gets this render's meta
  useEffect(() => {
    metaRef.current = meta
    failedRef.current = onFirstPageFailed
  })

  const load = useCallback(async (feed, target, signal) => {
    const first = feed.items.length === 0
    feed.loading = true
    let failure = ''
    try {
      await fillFeed(feed, target, api.get.bind(api), signal)
    } catch (error) {
      if (signal.aborted) return
      failure = failureOf(error)
    } finally {
      feed.loading = false
    }
    if (feedRef.current !== feed) return

    if (first && (failure || !feed.items.length)) {
      const answer = failedRef.current?.({
        failure: failure || 'empty',
        meta: feed.meta,
      })
      if (answer !== 'handled') {
        setView({ ...viewOf(feed, failure || 'empty'), status: 'error' })
      }
      return
    }

    // "Load more" would fail the same way until tomorrow
    if (failure === 'limit') feed.limited = true
    feed.visible = Math.min(target, feed.items.length)
    if (feed.items.length) lastGoodRef.current = feed
    setView(viewOf(feed, failure))
  }, [])

  // A new search starts a new list from page 1; the old request is canceled.
  // The remembered list comes back as it was, with no request.
  useEffect(() => {
    const good = lastGoodRef.current
    const reuse = good?.key === sourcesKey
    // The usual list (the preferred cities) skips a place Yad2 does not
    // know; a search or a chosen city shows that it is unknown
    const usualList =
      !metaRef.current?.submittedSearch && !metaRef.current?.selectedCity
    const feed = reuse
      ? good
      : Object.assign(
          createFeed(JSON.parse(sourcesKey), { skipUnknown: usualList }),
          {
            key: sourcesKey,
            meta: metaRef.current,
            visible: 0,
          },
        )
    const controller = new AbortController()
    feedRef.current = feed
    signalRef.current = controller.signal
    if (!reuse) load(feed, SHOW_STEP, controller.signal)
    return () => controller.abort()
  }, [sourcesKey, load])

  const current =
    view.key === sourcesKey ? view : { key: sourcesKey, ...LOADING_VIEW }

  const showMore = () => {
    const feed = feedRef.current
    if (!feed || feed.loading || feed.key !== sourcesKey) return
    const target = feed.visible + SHOW_STEP
    if (target <= feed.items.length || !hasMorePages(feed)) {
      feed.visible = Math.min(target, feed.items.length)
      setView(viewOf(feed))
      return
    }
    setView({ ...viewOf(feed), loadingMore: true })
    load(feed, target, signalRef.current)
  }

  // After a failed first page: the same page again
  const retry = () => {
    const feed = feedRef.current
    if (!feed || feed.loading) return
    setView({ key: feed.key, ...LOADING_VIEW })
    load(feed, SHOW_STEP, signalRef.current)
  }

  // The list to keep for a return to the page; null while none is shown
  const keptListNow = () => {
    const feed = feedRef.current
    if (!feed || current.status !== 'ready' || !feed.items.length) return null
    return {
      sourcesKey: feed.key,
      feed: feedSnapshot(feed),
      visible: feed.visible,
    }
  }

  return { ...current, showMore, retry, keptListNow }
}

function skeletonCards(count) {
  return Array.from({ length: count }, (_, index) => (
    <PropertyCardSkeleton key={`skeleton-${index}`} />
  ))
}

export default function Properties() {
  const navigate = useNavigate()
  const { user } = useAuth()
  // Every locality by district, for the city menu
  const cityRegions = useCityRegions()
  const {
    status: savedStatus,
    reload: reloadSaved,
    isSaved,
    isPending,
    toggleSaved,
    error: savedError,
    clearError: clearSavedError,
  } = useSavedProperties()
  const savedLoadFailed = savedStatus === 'error'

  // A saving error shows only when it happened on this page: one left from
  // another page is cleared on entering. After a failed load the error is
  // the load's, and its own notice shows it.
  useEffect(() => {
    if (!savedLoadFailed) clearSavedError()
    // Once, on entering (clearSavedError is a new function every render)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // The saved list again, without reloading the page
  const handleReloadSaved = () => {
    clearSavedError()
    reloadSaved()
  }

  // The filters, list and place this tab kept when the page was last left
  const sessionKey = propertiesSessionKey(user)
  const [kept] = useState(() => readKeptPage(sessionKey))

  // searchTerm is the text in the box; submittedSearch was sent to the API
  const [searchTerm, setSearchTerm] = useState(kept?.searchTerm ?? '')
  const [submittedSearch, setSubmittedSearch] = useState(
    kept?.submittedSearch ?? '',
  )
  const [selectedCity, setSelectedCity] = useState(kept?.selectedCity ?? '')
  // The preferred cities (as JSON) found with no properties for sale: while
  // they are the profile's, the usual list is region 1
  const [emptyPreferred, setEmptyPreferred] = useState(
    kept?.emptyPreferred ?? '',
  )
  const [sortBy, setSortBy] = useState(kept?.sortBy ?? 'default')

  const preferredCities = [
    ...new Set(
      (user?.investorProfile?.preferredCities ?? [])
        .map((city) => String(city).trim())
        .filter(Boolean),
    ),
  ].slice(0, MAX_PREFERRED_CITIES)
  const preferredKey = JSON.stringify(preferredCities)
  const preferredEmpty =
    preferredCities.length > 0 && emptyPreferred === preferredKey

  // What the API is asked for: the search, else the chosen city, else the
  // preferred cities in turn, else region 1
  const sources = submittedSearch
    ? [{ location: submittedSearch }]
    : selectedCity
      ? [{ location: selectedCity }]
      : preferredCities.length && !preferredEmpty
        ? preferredCities.map((city) => ({ location: city }))
        : [{ region: DEFAULT_REGION }]
  const sourcesKey = JSON.stringify(sources)

  // A new search with nothing to show. No properties in any preferred city:
  // region 1 instead. Otherwise only the red message is shown, and a search
  // goes back in the box, to fix or send again.
  const handleFirstPageFailed = ({ failure, meta }) => {
    const usualList = !meta.submittedSearch && !meta.selectedCity
    if (
      failure === 'empty' &&
      usualList &&
      preferredCities.length &&
      meta.emptyPreferred !== preferredKey
    ) {
      setEmptyPreferred(preferredKey)
      return 'handled'
    }
    if (meta.submittedSearch) {
      setSearchTerm((typed) => typed || meta.submittedSearch)
    }
    return 'show'
  }

  const {
    items,
    status,
    failure,
    hasMore,
    limited,
    loadingMore,
    showMore,
    retry,
    keptListNow,
    visible,
    emptyPlaces: placesWithNothing,
  } = usePropertyPages(sourcesKey, {
    keptFeed: kept?.list?.feed,
    meta: { submittedSearch, selectedCity, emptyPreferred },
    onFirstPageFailed: handleFirstPageFailed,
  })

  // Back to the kept place, when the kept list is the one shown (not when,
  // say, the preferred cities changed in the profile meanwhile)
  const [keptScrollY] = useState(() =>
    kept?.list?.feed.key === sourcesKey ? kept.list.scrollY : null,
  )
  const scrollRef = useRef(keptScrollY ?? 0)
  useLayoutEffect(() => {
    if (keptScrollY) window.scrollTo(0, keptScrollY)
  }, [keptScrollY])

  // Kept on leaving the page (another page, a refresh): the filters, the
  // list and the place. Not after logout, which clears what was kept.
  const keepRef = useRef(null)
  useEffect(() => {
    keepRef.current = {
      filters: {
        searchTerm,
        submittedSearch,
        selectedCity,
        emptyPreferred,
        sortBy,
      },
      list: keptListNow(),
    }
  })
  useEffect(() => {
    const trackScroll = () => {
      scrollRef.current = window.scrollY
    }
    const keepPage = () => {
      if (!getToken() || !keepRef.current) return
      const { filters, list } = keepRef.current
      writePropertiesSession(sessionKey, {
        savedAt: Date.now(),
        filters,
        list: list && { ...list, scrollY: scrollRef.current },
      })
    }
    window.addEventListener('scroll', trackScroll, { passive: true })
    window.addEventListener('pagehide', keepPage)
    return () => {
      window.removeEventListener('scroll', trackScroll)
      window.removeEventListener('pagehide', keepPage)
      keepPage()
    }
  }, [sessionKey])

  const searchedPlace = submittedSearch || selectedCity
  // The preferred cities named: not one that is unknown to Yad2 or has no
  // properties (a city not asked yet is still named)
  const shownPreferred = preferredCities.filter(
    (city) => !placesWithNothing.includes(city),
  )
  // One sentence, with a period. Region 1 in place of the preferred cities
  // is explained ('info', with its "i").
  const sourceLabel = submittedSearch
    ? `תוצאות חיפוש עבור ״${submittedSearch}״.`
    : selectedCity
      ? `נכסים בעיר ${selectedCity}.`
      : preferredEmpty
        ? 'אין כרגע נכסים למכירה בערים המועדפות שלך, ולכן מוצגים נכסים באזור מרכז והשרון.'
        : preferredCities.length
          ? `נכסים בערים המועדפות שלך: ${
            (shownPreferred.length ? shownPreferred : preferredCities).join(', ')
          }.`
          : 'נכסים באזור מרכז והשרון.'

  const hasActiveFilter =
    searchTerm.trim() !== '' ||
    searchedPlace !== '' ||
    sortBy !== 'default'

  // The sort applies to the properties loaded so far
  const sortedProperties = useMemo(() => {
    if (sortBy === 'price_asc') {
      return [...items].sort((a, b) => a.price - b.price)
    }
    if (sortBy === 'price_desc') {
      return [...items].sort((a, b) => b.price - a.price)
    }
    return items
  }, [items, sortBy])

  const shownProperties = sortedProperties.slice(0, visible)
  const canShowMore = visible < items.length || hasMore

  // The search goes to the API on Enter or the search button, not while
  // typing. The box empties at once: the line above the results says what
  // was searched. An empty box does nothing, so a second Enter keeps them.
  const handleSearchSubmit = (event) => {
    event.preventDefault()
    const value = searchTerm.trim()
    if (!value) return
    setSearchTerm('')
    if (value === submittedSearch) {
      // The same search after it failed: ask again
      if (status === 'error') retry()
      return
    }
    setSubmittedSearch(value)
    setSelectedCity('')
  }

  // The ✕ in the box clears only what is typed there
  const handleClearTyped = () => {
    setSearchTerm('')
  }

  const handleCityChange = (city) => {
    setSelectedCity(city)
    setSearchTerm('')
    setSubmittedSearch('')
  }

  // The menus show the choice, so no message repeats it
  const handleResetFilters = () => {
    setSearchTerm('')
    setSubmittedSearch('')
    setSelectedCity('')
    setSortBy('default')
  }

  // Opens the analysis page on this property; the place here is kept first
  const handleAnalyze = (property) => {
    scrollRef.current = window.scrollY
    navigate('/analysis', { state: { property } })
    window.scrollTo(0, 0)
  }

  const nothingToShow = status === 'error' || (status === 'ready' && !items.length)
  const shownFailure = nothingToShow ? failure || 'empty' : ''

  // In place of the list when it has nothing: a failure is a red notice
  // (with the refresh icon when trying again can help); no properties is
  // the dashed box, as on the dashboard and Compare
  const nothingNotice =
    shownFailure === 'empty' ? (
      <div className="properties-empty" role="status">
        {searchedPlace ? (
          <>
            <p className="properties-empty-title">
              לא נמצאו נכסים למכירה ב״{searchedPlace}״.
            </p>
            <p>אפשר לבחור עיר אחרת או לחפש שכונה.</p>
          </>
        ) : (
          <p className="properties-empty-title">לא נמצאו נכסים למכירה כרגע.</p>
        )}
      </div>
    ) : shownFailure === 'unknownPlace' ? (
      <Notice tone="error" role="alert">
        {unknownPlaceMessage(submittedSearch, selectedCity)}
      </Notice>
    ) : shownFailure === 'limit' ? (
      <Notice tone="error" role="alert">{FIRST_PAGE_LIMIT_MESSAGE}</Notice>
    ) : (
      <Notice tone="error" role="alert" onRetry={retry}>
        הנכסים לא נטענו.
      </Notice>
    )

  // Under the grid, one thing at a time: a failed "load more" (with the
  // refresh icon), the button, the day's limit, or the end of the list
  const loadMoreArea =
    failure && failure !== 'limit' ? (
      <Notice tone="error" role="alert" onRetry={showMore}>
        נכסים נוספים לא נטענו.
      </Notice>
    ) : canShowMore ? (
      <button
        type="button"
        className="properties-more-btn"
        onClick={showMore}
        disabled={loadingMore}
        aria-busy={loadingMore}
      >
        {loadingMore ? 'טוען…' : 'טען עוד נכסים'}
      </button>
    ) : limited ? (
      <Notice tone="error" role="alert">{MORE_LIMIT_MESSAGE}</Notice>
    ) : (
      <NoticeLine>אין נכסים נוספים.</NoticeLine>
    )

  return (
    <section className="properties-page" dir="rtl">
      <header className="properties-header">
        <div>
          <h1>מאגר נכסים</h1>
          <p className="properties-subtitle">דירות ונכסים למכירה לניתוח השקעה</p>
        </div>
      </header>

      <div className="properties-controls">
        <form
          className="properties-search-form"
          role="search"
          onSubmit={handleSearchSubmit}
        >
          <div className="properties-search-wrapper">
            <button
              type="submit"
              className="properties-search-icon"
              aria-label="חיפוש"
              title="חיפוש"
            >
              <Search size={18} aria-hidden="true" />
            </button>
            <input
              type="text"
              className="properties-input"
              placeholder="חיפוש לפי כותרת, עיר, שכונה או רחוב..."
              value={searchTerm}
              maxLength={SEARCH_MAX_LENGTH}
              enterKeyHint="search"
              onChange={(e) => setSearchTerm(e.target.value)}
              aria-label="חיפוש נכסים"
            />
            {searchTerm && (
              <button
                type="button"
                className="properties-clear-btn"
                onClick={handleClearTyped}
                aria-label="ניקוי הטקסט בתיבה"
                title="ניקוי הטקסט בתיבה"
              >
                ✕
              </button>
            )}
          </div>
        </form>

        <FilterSelect
          className="properties-select-wrap"
          label="סינון לפי עיר"
          value={selectedCity}
          items={cityMenu(cityRegions, selectedCity)}
          searchLabel="חיפוש יישוב..."
          searchEmpty="לא נמצא יישוב בשם הזה"
          onChange={handleCityChange}
        />

        <FilterSelect
          className="properties-select-wrap"
          label="מיון לפי מחיר"
          value={sortBy}
          items={SORT_MENU}
          onChange={setSortBy}
        />

        {hasActiveFilter && (
          <button
            type="button"
            className="properties-reset-btn"
            onClick={handleResetFilters}
            aria-label="איפוס סינונים"
            title="איפוס סינונים"
          >
            <RefreshCcw size={18} aria-hidden="true" />
          </button>
        )}
      </div>

      <NoticeLine
        tone={preferredEmpty && !searchedPlace ? 'info' : 'help'}
        className="properties-results-count"
        role="status"
      >
        {sourceLabel}
      </NoticeLine>

      {savedLoadFailed ? (
        <Notice
          tone="error"
          role="alert"
          className="properties-notice"
          title="הנכסים השמורים לא נטענו"
          onRetry={handleReloadSaved}
        >
          לכן לא מוצג אילו נכסים כבר שמרתם.
        </Notice>
      ) : savedError && (
        <Notice
          tone="error"
          role="alert"
          className="properties-notice"
          onClose={clearSavedError}
        >
          {savedError}
        </Notice>
      )}

      {status === 'loading' ? (
        <>
          <p className="properties-sr-only" role="status">
            טוען נכסים…
          </p>
          <div className="properties-grid">{skeletonCards(SHOW_STEP)}</div>
        </>
      ) : nothingToShow ? (
        nothingNotice
      ) : (
        <>
          <div className="properties-grid">
            {shownProperties.map((property) => (
              <PropertyCard
                key={property._id}
                property={property}
                className="properties-card"
                isSaved={isSaved(property.id)}
                isSavePending={isPending(property.id)}
                onToggleSave={toggleSaved}
              >
                <button
                  type="button"
                  className="property-analyze-btn"
                  onClick={() => handleAnalyze(property)}
                >
                  <span>ניתוח השקעה</span>
                  <ArrowLeft
                    className="property-analyze-arrow"
                    size={17}
                    aria-hidden="true"
                  />
                </button>
              </PropertyCard>
            ))}
            {loadingMore && skeletonCards(SKELETONS_ON_MORE)}
          </div>

          <div className="properties-load-more">{loadMoreArea}</div>
        </>
      )}
    </section>
  )
}
