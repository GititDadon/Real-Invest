import { useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Loader2, Plus, X } from 'lucide-react'
import ComparisonChart from '../components/charts/ComparisonChart'
import ComparisonInsights from '../components/compare/ComparisonInsights'
import ComparisonTable from '../components/compare/ComparisonTable'
import ComparePropertyCard from '../components/compare/ComparePropertyCard'
import PropertyPicker from '../components/compare/PropertyPicker'
import useAuth from '../hooks/useAuth'
import useSavedProperties from '../hooks/useSavedProperties'
import useRentEstimates from '../hooks/useRentEstimates'
import { calculateInvestment } from '../utils/investmentCalculations'
import { parseYad2AdId } from '../utils/yad2Property'
import { isLand } from '../utils/propertyType'
import { loadYad2Property } from '../services/propertyApi'
import useRevealOnScroll from '../hooks/useRevealOnScroll'
import '../styles/compare.css'

const MAX_PROPERTIES = 3

const chartMetrics = [
  { key: 'grossYield', label: 'תשואה' },
  { key: 'price', label: 'מחיר' },
  { key: 'monthlyRent', label: 'שכירות' },
]

// The page starts from the saved properties, so it waits until they are loaded
export default function Compare() {
  const { savedProperties, status } = useSavedProperties()

  if (status === 'loading' || status === 'idle') {
    return (
      <div className="route-loading" role="status">
        <Loader2 className="animate-spin" size={32} aria-hidden="true" />
        <span>טוענים את הנכסים השמורים…</span>
      </div>
    )
  }

  return (
    <CompareContent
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
  } = useSavedProperties()
  // Starts with up to three saved properties
  const [selectedIds, setSelectedIds] = useState(() =>
    savedProperties.slice(0, MAX_PROPERTIES).map(property => property.id)
  )
  const [monthlyInputs, setMonthlyInputs] = useState({})
  const [chartMetric, setChartMetric] = useState('grossYield')
  const [activeId, setActiveId] = useState(null)
  const [importedProperties, setImportedProperties] = useState([])
  // Bumped on every attempt to add past the limit, to replay the badge animation
  const [limitPulse, setLimitPulse] = useState(0)
  const pageRef = useRef(null)

  useRevealOnScroll(pageRef, selectedIds.join('|'))

  // Saved properties, plus those kept for this visit only: added from a Yad2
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
  // once per visit
  const estimateFor = useRentEstimates(selectedProperties)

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
        message: 'ניתן להשוות עד שלושה נכסים. בחרו נכס להחלפה.',
      }
    }

    const successMessage = city => replaceId
      ? `${city} הוחלף בהשוואה.`
      : `${city} נוסף להשוואה.`

    const known = allProperties.find(property => property.id === adId)
    if (known) {
      placeProperty(adId, replaceId)
      return { ok: true, message: successMessage(known.city) }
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
    return { ok: true, message: successMessage(property.city) }
  }

  /**
   * Saves a property to the user's saved properties, or removes it from them.
   * A property removed here stays in the comparison for the rest of the visit.
   */
  function toggleSave(propertyId) {
    const property = allProperties.find(item => item.id === propertyId)
    if (!property || isPending(propertyId)) return

    if (isSaved(propertyId)) {
      setImportedProperties(current => [
        ...current.filter(item => item.id !== propertyId),
        { ...property, savedPropertyId: undefined, dataType: 'yad2' },
      ])
    }
    toggleSaved(propertyId)
  }

  function removeProperty(propertyId) {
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

  function updateMonthlyInput(propertyId, field, value) {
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
      <header className="compare-page-header" data-reveal>
        <h1>השוואת הזדמנויות השקעה</h1>
        <p>כל הנתונים החשובים, זה לצד זה.</p>
      </header>

      <PropertyPicker
        properties={allProperties}
        selectedIds={selectedIds}
        maxProperties={MAX_PROPERTIES}
        onAdd={addProperty}
        onReplace={replaceProperty}
        onAddFromLink={addPropertyFromLink}
        onLimitReached={() => setLimitPulse(count => count + 1)}
      />

      {savedError && (
        <p className="compare-saved-error" role="alert">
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

      {properties.length ? (
        <>
          {/* The count nudges (key) on every attempt to add past the limit */}
          <div className="compare-cards-heading" data-reveal>
            <h2 id="compare-cards-title">נכסים להשוואה</h2>
            <span
              key={limitPulse}
              className={[
                'compare-count',
                properties.length >= MAX_PROPERTIES && 'is-full',
                limitPulse > 0 && 'is-pulsing',
              ].filter(Boolean).join(' ')}
            >
              {properties.length} מתוך 3 נכסים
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
                  <span className="compare-add-more-icon" aria-hidden="true">
                    <Plus size={18} />
                  </span>
                  <div>
                    <h3>הוסיפו נכס נוסף כדי להשוות</h3>
                    <p>
                      {savedProperties.some(property => !selectedIds.includes(property.id))
                        ? 'בחרו מהנכסים השמורים או הדביקו קישור מיד 2'
                        : 'שמרו נכסים בדשבורד או הדביקו קישור מיד 2'}
                    </p>
                  </div>
                </div>
              </div>
            )}
          </section>

          <section className="compare-panel" data-reveal>
            <div className="compare-section-heading">
              <div>
                <h2>השוואה פיננסית</h2>
                <p>השוואת נתוני הנכסים וההערכות שהוזנו</p>
              </div>
            </div>
            <ComparisonTable
              properties={properties}
              activeId={activeId}
              onActivate={setActiveId}
            />
          </section>

          <section className="compare-panel" data-reveal>
            <div className="compare-section-heading">
              <div>
                <h2>השוואה גרפית</h2>
                <p>בחרו מדד להצגה</p>
              </div>
              <div className="compare-chart-tabs" role="group" aria-label="מדד בגרף">
                {chartMetrics.map(({ key, label }) => (
                  <button
                    className={chartMetric === key ? 'is-active' : ''}
                    key={key}
                    type="button"
                    aria-pressed={chartMetric === key}
                    onClick={() => setChartMetric(key)}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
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
      ) : (
        <section className="compare-empty-state" role="status" data-reveal>
          {savedProperties.length ? (
            <>
              <h2>בחרו נכסים להשוואה</h2>
              <p>הוסיפו נכס מהרשימה כדי להתחיל להשוות.</p>
            </>
          ) : loadFailed ? (
            <>
              <h2>לא הצלחנו לטעון את הנכסים השמורים</h2>
              <p>נסו לרענן את הדף. בינתיים אפשר להדביק קישור מיד 2 להשוואה.</p>
            </>
          ) : (
            <>
              <h2>עוד לא שמרתם נכסים</h2>
              <p>
                סמנו נכסים <Link to="/dashboard">בדשבורד</Link> כדי שיופיעו כאן,
                או הדביקו קישור מיד 2 להשוואה בלי לשמור.
              </p>
            </>
          )}
        </section>
      )}

      <p className="compare-disclaimer" data-reveal>
        הנתונים מבוססים על הנכסים השמורים שלכם ועל מודעות מיד 2. השכירות מוערכת
        אוטומטית לפי הנכס (סימן השאלה ליד השדה מסביר איך) ואפשר לשנות אותה. את
        ההוצאות יש להזין באופן עצמאי.
      </p>
    </section>
  )
}
