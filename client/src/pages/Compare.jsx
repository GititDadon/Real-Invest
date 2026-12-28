import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import ComparisonChart, {
  ComparisonChartSkeleton,
} from '../components/charts/ComparisonChart'
import ComparisonInsights, {
  ComparisonInsightsSkeleton,
} from '../components/compare/ComparisonInsights'
import ComparisonTable, {
  ComparisonTableSkeleton,
} from '../components/compare/ComparisonTable'
import ComparePropertyCard, {
  ComparePropertyCardSkeleton,
} from '../components/compare/ComparePropertyCard'
import PropertyPicker, {
  PropertyPickerSkeleton,
} from '../components/compare/PropertyPicker'
import Notice, { NoticeLine } from '../components/common/Notice'
import Skeleton, { SkeletonStatus } from '../components/common/Skeleton'
import useAuth from '../hooks/useAuth'
import useSavedProperties from '../hooks/useSavedProperties'
import useRentEstimates from '../hooks/useRentEstimates'
import { calculateInvestment } from '../utils/investmentCalculations'
import { parseYad2AdId } from '../utils/yad2Property'
import { isLand } from '../utils/propertyType'
import { addedMessage } from '../utils/compareMessages'
import { loadYad2Property } from '../services/propertyApi'
import useRevealOnScroll from '../hooks/useRevealOnScroll'
import {
  compareSessionKeys,
  createRentEstimateCache,
  defaultSelection,
  readCompareState,
  restoreSelection,
  writeCompareState,
} from '../utils/compareSession'
import '../styles/compare.css'

const MAX_PROPERTIES = 3

// The red strip's text when the saved list did not load and the error
// itself was cleared meanwhile (by a later save or removal)
const LOAD_ERROR_TEXT = 'משהו השתבש. נסו שוב.'

const chartMetrics = [
  { key: 'grossYield', label: 'תשואה' },
  { key: 'price', label: 'מחיר' },
  { key: 'monthlyRent', label: 'שכירות' },
]

// The page starts from the saved properties, so it waits until they are
// loaded, showing itself with grey bars in place of the data meanwhile.
// It always opens at the top, also when it comes back as it was left.
// When they load after a failure (the refresh icon), the page starts again
// (key), from the kept page or the property saved last.
export default function Compare() {
  const { savedProperties, status } = useSavedProperties()

  useLayoutEffect(() => {
    window.scrollTo(0, 0)
  }, [])

  if (status === 'loading' || status === 'idle') return <CompareSkeleton />

  return (
    <CompareContent
      key={status}
      savedProperties={savedProperties}
      loadFailed={status === 'error'}
    />
  )
}

function CompareContent({ savedProperties, loadFailed }) {
  const { user } = useAuth()
  const navigate = useNavigate()
  const {
    isSaved,
    isPending,
    toggleSaved,
    error: savedError,
    clearError: clearSavedError,
    reload: reloadSaved,
  } = useSavedProperties()
  // The page as the user left it in this tab, if they changed anything
  // (see compareSession.js); otherwise only the property saved last
  const [sessionKeys] = useState(() => compareSessionKeys(user))
  const [kept] = useState(() => readCompareState(sessionKeys.state, {
    maxProperties: MAX_PROPERTIES,
    metrics: chartMetrics.map(metric => metric.key),
  }))
  const [rentCache] = useState(() => createRentEstimateCache(sessionKeys.rent))
  const [selectedIds, setSelectedIds] = useState(() => kept
    ? restoreSelection(kept, savedProperties)
    : defaultSelection(savedProperties))
  const [monthlyInputs, setMonthlyInputs] = useState(() => kept?.monthlyInputs ?? {})
  const [chartMetric, setChartMetric] = useState(() => kept?.chartMetric ?? chartMetrics[0].key)
  const [activeId, setActiveId] = useState(null)
  const [importedProperties, setImportedProperties] = useState(() =>
    kept?.importedProperties ?? [])
  // Kept from the first change. When the saved list failed to load, a kept
  // page is not written over until the user changes something.
  const [changed, setChanged] = useState(() => Boolean(kept) && !loadFailed)
  // Bumped on every attempt to add past the limit, to replay the badge animation
  const [limitPulse, setLimitPulse] = useState(0)
  const pageRef = useRef(null)

  useRevealOnScroll(pageRef, selectedIds.join('|'))

  // A saving error shows only when it happened on this page: one left from
  // another page is cleared on entering. After a failed load the error is
  // the load's, so it stays.
  useEffect(() => {
    if (!loadFailed) clearSavedError()
    // Once, on entering (clearSavedError is a new function every render)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (!changed) return
    writeCompareState(sessionKeys.state, {
      selectedIds,
      monthlyInputs,
      importedProperties,
      chartMetric,
    })
  }, [changed, sessionKeys, selectedIds, monthlyInputs, importedProperties, chartMetric])

  // Saved properties, plus those kept with the page only: added from a Yad2
  // link, or removed from the saved list here. A saved copy comes first.
  const savedIds = new Set(savedProperties.map(property => property.id))
  const allProperties = [
    ...savedProperties,
    ...importedProperties.filter(property => !savedIds.has(property.id)),
  ]

  const selectedProperties = selectedIds
    .map(id => allProperties.find(property => property.id === id))
    .filter(Boolean)
  // Similar rentals are looked up for each property in the comparison,
  // once in this tab: what was found is kept for the next visits
  const estimateFor = useRentEstimates(selectedProperties, { cache: rentCache })

  const properties = selectedProperties
    .map(property => {
      const inputs = monthlyInputs[property.id] || {}
      // The rent is the estimate until the user types an amount (0 is an
      // amount). A field emptied while typing stays empty, and the
      // calculation keeps the estimate meanwhile.
      // A plot gets no estimate (it has no rent); a typed amount still counts.
      const land = isLand(property)
      const found = estimateFor(property)
      const estimate = land ? null : found.estimate
      const searching = land ? false : found.searching
      const touched = inputs.monthlyRent !== undefined
      const typedRent = touched && inputs.monthlyRent !== ''
      const monthlyRentInput = touched
        ? inputs.monthlyRent
        : estimate ? String(estimate.amount) : ''
      const rentValue = typedRent ? Number(inputs.monthlyRent) : estimate?.amount
      // Missing only with no amount and no estimate at all
      const rentMissing = !Number.isFinite(rentValue)
      const monthlyRent = rentMissing ? 0 : rentValue
      const monthlyExpenses = Number(inputs.monthlyExpenses) || 0

      return {
        ...property,
        monthlyRent,
        rentMissing,
        isLand: land,
        monthlyRentInput,
        rentSource: touched ? 'user' : 'estimate',
        rentEstimate: estimate,
        rentSearching: searching,
        // Grey bars in place of the rent and what follows from it, while
        // similar rentals are looked up and the user typed no amount
        rentLoading: searching && !touched,
        monthlyExpenses,
        // 0 until the user types an amount; kept for this visit only
        monthlyExpensesInput: inputs.monthlyExpenses ?? '0',
        metrics: calculateInvestment({
          purchasePrice: property.price,
          equity: property.price,
          monthlyRent,
          monthlyExpenses,
          interestRate: 0,
          mortgageYears: 25,
        }),
      }
    })

  /**
   * Puts a property into the comparison: appended while there is room,
   * or swapped into the place of `replaceId` (keeping its position).
   */
  function placeProperty(propertyId, replaceId = null) {
    setChanged(true)
    setSelectedIds(current => {
      if (!propertyId || current.includes(propertyId)) return current
      if (replaceId && current.includes(replaceId)) {
        return current.map(id => id === replaceId ? propertyId : id)
      }
      return current.length >= MAX_PROPERTIES
        ? current
        : [...current, propertyId]
    })
    if (replaceId) {
      setActiveId(current => current === replaceId ? null : current)
    }
  }

  function addProperty(propertyId) {
    placeProperty(propertyId)
  }

  function replaceProperty(replaceId, propertyId) {
    placeProperty(propertyId, replaceId)
  }

  /**
   * Adds a property from a pasted Yad2 link (optionally in place of
   * `replaceId`). Uses local data when the listing is already known;
   * otherwise fetches it through the server.
   * Resolves to { ok, message, limit? } for the picker to show.
   */
  async function addPropertyFromLink(link, replaceId = null) {
    const adId = parseYad2AdId(link)
    const remainingIds = selectedIds.filter(id => id !== replaceId)

    if (!adId) {
      return {
        ok: false,
        message: 'הקישור לא נראה כמו קישור לנכס ביד 2. העתיקו את הכתובת מדף המודעה.',
      }
    }
    if (remainingIds.includes(adId)) {
      return { ok: false, message: 'הנכס הזה כבר נמצא בהשוואה.' }
    }
    if (remainingIds.length >= MAX_PROPERTIES) {
      return {
        ok: false,
        limit: true,
        message: `ניתן להשוות עד ${MAX_PROPERTIES} נכסים. בחרו נכס להחלפה.`,
      }
    }

    const replaced = replaceId
      ? allProperties.find(property => property.id === replaceId)
      : null
    const successMessage = property => addedMessage(property, replaced)

    const known = allProperties.find(property => property.id === adId)
    if (known) {
      placeProperty(adId, replaceId)
      return { ok: true, message: successMessage(known) }
    }

    // A property from a link is for this visit only: it is not saved
    const result = await loadYad2Property(adId)
    if (!result.ok) return result

    const { property } = result
    setImportedProperties(current => [
      ...current.filter(item => item.id !== adId),
      property,
    ])
    placeProperty(adId, replaceId)
    return { ok: true, message: successMessage(property) }
  }

  /**
   * Saves a property to the user's saved properties, or removes it from them.
   * A property removed here stays in the comparison while the page is kept.
   */
  function toggleSave(propertyId) {
    const property = allProperties.find(item => item.id === propertyId)
    if (!property || isPending(propertyId)) return

    if (isSaved(propertyId)) {
      setChanged(true)
      setImportedProperties(current => [
        ...current.filter(item => item.id !== propertyId),
        { ...property, savedPropertyId: undefined, dataType: 'yad2' },
      ])
    }
    toggleSaved(propertyId)
  }

  function removeProperty(propertyId) {
    setChanged(true)
    setSelectedIds(current => current.filter(id => id !== propertyId))
    setActiveId(current => current === propertyId ? null : current)
    setLimitPulse(0)
  }

  /**
   * Opens the analysis page on this property, as the property pool does.
   * Only the property goes: the rent and expenses typed here stay here.
   */
  function analyzeProperty(propertyId) {
    const property = allProperties.find(item => item.id === propertyId)
    if (!property) return
    // The analysis page knows a property by _id (the Yad2 ad id, as saved ones have)
    navigate('/analysis', {
      state: { property: { ...property, _id: property._id ?? property.id } },
    })
    window.scrollTo(0, 0)
  }

  // A rent field left empty: the rent follows the estimate again
  function applyRentEstimate(propertyId) {
    updateMonthlyInput(propertyId, 'monthlyRent', undefined)
  }

  function changeChartMetric(metric) {
    setChanged(true)
    setChartMetric(metric)
  }

  function updateMonthlyInput(propertyId, field, value) {
    setChanged(true)
    setMonthlyInputs(current => ({
      ...current,
      [propertyId]: {
        ...current[propertyId],
        [field]: value,
      },
    }))
  }

  return (
    <section className="compare-page" ref={pageRef}>
      <PageHeader data-reveal />

      <PropertyPicker
        properties={allProperties}
        selectedIds={selectedIds}
        maxProperties={MAX_PROPERTIES}
        hasSaved={savedProperties.length > 0}
        savedFailed={loadFailed}
        emptyNotice={!loadFailed && !properties.length && (savedProperties.length ? (
          <Notice tone="warning">
            בחרו נכס מהרשימה, או הדביקו קישור מיד 2 להשוואה.
          </Notice>
        ) : (
          <NoticeLine tone="info">
            <span>
              עוד אין נכסים להשוואה. שמרו נכסים <Link to="/dashboard">מהדשבורד</Link> או{' '}
              <Link to="/properties">ממאגר הנכסים</Link>, או הדביקו קישור מיד 2.
            </span>
          </NoticeLine>
        ))}
        onAdd={addProperty}
        onReplace={replaceProperty}
        onAddFromLink={addPropertyFromLink}
        onLimitReached={() => setLimitPulse(count => count + 1)}
      />

      {/* The saved list did not load: the one message about it, with the
          refresh icon (loads the list again, not the whole page) in place
          of a close button, as it stays true until the list loads.
          Otherwise a saving error from this page, which can be closed. */}
      {loadFailed ? (
        <Notice tone="error" role="alert" onRetry={reloadSaved}>
          {savedError || LOAD_ERROR_TEXT}
        </Notice>
      ) : savedError && (
        <Notice tone="error" role="alert" onClose={clearSavedError}>
          {savedError}
        </Notice>
      )}

      {properties.length ? (
        <>
          {/* The count nudges (key) on every attempt to add past the limit */}
          <div className="compare-cards-heading" data-reveal>
            <h2 id="compare-cards-title">{CARDS_TITLE}</h2>
            <span
              key={limitPulse}
              className={[
                'compare-count',
                properties.length >= MAX_PROPERTIES && 'is-full',
                limitPulse > 0 && 'is-pulsing',
              ].filter(Boolean).join(' ')}
            >
              {properties.length} מתוך {MAX_PROPERTIES} נכסים
            </span>
          </div>

          <section
            className="compare-property-grid"
            aria-labelledby="compare-cards-title"
          >
            {properties.map((property, index) => (
              <ComparePropertyCard
                key={property.id}
                property={property}
                revealIndex={index}
                isActive={activeId === property.id}
                onActivate={setActiveId}
                onRemove={removeProperty}
                onMonthlyInputChange={updateMonthlyInput}
                onUseRentEstimate={applyRentEstimate}
                isSaved={isSaved(property.id)}
                isSavePending={isPending(property.id)}
                onToggleSave={toggleSave}
              />
            ))}
            {properties.length === 1 && (
              // Fills the room of the two missing cards; the notice sits in its middle
              <div className="compare-add-more-slot">
                <div className="compare-add-more" role="status">
                  <div>
                    <h3>הוסיפו נכס נוסף כדי להשוות</h3>
                    <p>
                      {savedProperties.some(property => !selectedIds.includes(property.id))
                        ? 'בחרו מהנכסים השמורים או הדביקו קישור מיד 2.'
                        : 'שמרו נכסים בדשבורד או הדביקו קישור מיד 2.'}
                    </p>
                  </div>
                </div>
              </div>
            )}
          </section>

          <section className="compare-panel" data-reveal>
            <FinancialHeading />
            <ComparisonTable
              properties={properties}
              activeId={activeId}
              onActivate={setActiveId}
            />
          </section>

          <section className="compare-panel" data-reveal>
            <ChartHeading>
              <ChartTabs value={chartMetric} onChange={changeChartMetric} />
            </ChartHeading>
            <ComparisonChart
              properties={properties}
              metric={chartMetric}
              activeId={activeId}
              onActivate={setActiveId}
            />
          </section>

          <ComparisonInsights
            properties={properties}
            profile={user?.investorProfile}
            onAnalyze={analyzeProperty}
          />
        </>
      ) : !loadFailed && (
        <ComparePlaceholder />
      )}

      <Disclaimer data-reveal />
    </section>
  )
}

/**
 * The page while the saved properties load: its texts as they are, and
 * grey bars in place of the data, for as many properties as it can show.
 * Screen readers hear that the saved properties are loading.
 */
function CompareSkeleton() {
  return (
    <section className="compare-page" aria-busy="true">
      <SkeletonStatus>טוענים את הנכסים השמורים…</SkeletonStatus>
      <PageHeader />
      <PropertyPickerSkeleton />

      <div className="compare-cards-heading" aria-hidden="true">
        <h2>{CARDS_TITLE}</h2>
        <Skeleton className="compare-count-skeleton" width={92} height={14} />
      </div>

      <div className="compare-property-grid" aria-hidden="true">
        {Array.from({ length: MAX_PROPERTIES }, (_, index) => (
          <ComparePropertyCardSkeleton key={index} />
        ))}
      </div>

      <section className="compare-panel" aria-hidden="true">
        <FinancialHeading />
        <ComparisonTableSkeleton count={MAX_PROPERTIES} />
      </section>

      <section className="compare-panel" aria-hidden="true">
        <ChartHeading>
          <ChartTabs value={chartMetrics[0].key} disabled />
        </ChartHeading>
        <ComparisonChartSkeleton count={MAX_PROPERTIES} />
      </section>

      <ComparisonInsightsSkeleton count={MAX_PROPERTIES} />
      <Disclaimer />
    </section>
  )
}

/**
 * No property to compare: the page as it looks while it loads, lighter and
 * with a softer light (compare.css), under the message beneath the add
 * field. It cannot be clicked, and screen readers skip it.
 */
function ComparePlaceholder() {
  return (
    <div className="compare-placeholder" aria-hidden="true" data-reveal>
      <div className="compare-cards-heading">
        <h2>{CARDS_TITLE}</h2>
        <Skeleton className="compare-count-skeleton" width={92} height={14} />
      </div>

      <div className="compare-property-grid">
        {Array.from({ length: MAX_PROPERTIES }, (_, index) => (
          <ComparePropertyCardSkeleton key={index} />
        ))}
      </div>

      <section className="compare-panel">
        <FinancialHeading />
        <ComparisonTableSkeleton count={MAX_PROPERTIES} />
      </section>

      <section className="compare-panel">
        <ChartHeading>
          <ChartTabs value={chartMetrics[0].key} disabled />
        </ChartHeading>
        <ComparisonChartSkeleton count={MAX_PROPERTIES} />
      </section>

      <ComparisonInsightsSkeleton count={MAX_PROPERTIES} />
    </div>
  )
}

// The parts below are the same on the page and while it loads

const CARDS_TITLE = 'נכסים להשוואה'

function PageHeader(props) {
  return (
    <header className="compare-page-header" {...props}>
      <h1>השוואת הזדמנויות השקעה</h1>
      <p>כל הנתונים החשובים, זה לצד זה.</p>
    </header>
  )
}

function FinancialHeading() {
  return (
    <div className="compare-section-heading">
      <div>
        <h2>השוואה פיננסית</h2>
        <p>השוואת נתוני הנכסים וההערכות שהוזנו</p>
      </div>
    </div>
  )
}

function ChartHeading({ children }) {
  return (
    <div className="compare-section-heading">
      <div>
        <h2>השוואה גרפית</h2>
        <p>בחרו מדד להצגה</p>
      </div>
      {children}
    </div>
  )
}

// The chart's metric buttons; disabled while the page loads
function ChartTabs({ value, onChange, disabled = false }) {
  return (
    <div className="compare-chart-tabs" role="group" aria-label="מדד בגרף">
      {chartMetrics.map(({ key, label }) => (
        <button
          className={value === key ? 'is-active' : ''}
          key={key}
          type="button"
          aria-pressed={value === key}
          disabled={disabled}
          onClick={() => onChange?.(key)}
        >
          {label}
        </button>
      ))}
    </div>
  )
}

function Disclaimer(props) {
  return (
    <p className="compare-disclaimer" {...props}>
      הנתונים מבוססים על הנכסים השמורים שלכם ועל מודעות מיד 2. השכירות מוערכת
      אוטומטית לפי הנכס (סימן השאלה ליד השדה מסביר איך) ואפשר לשנות אותה. את
      ההוצאות יש להזין באופן עצמאי.
    </p>
  )
}
