import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router-dom'
import { AlertCircle, Calculator, History, Info, Loader2 } from 'lucide-react'
import PropertySelector from '../components/analysis/PropertySelector'
import PropertyLinkForm from '../components/analysis/PropertyLinkForm'
import InvestmentForm from '../components/analysis/InvestmentForm'
import InvestmentMetrics from '../components/analysis/InvestmentMetrics'
import GrowthProjection from '../components/analysis/GrowthProjection'
import InvestmentScore from '../components/analysis/InvestmentScore'
import ScenarioChecker from '../components/analysis/ScenarioChecker'
import useAuth from '../hooks/useAuth'
import useSavedProperties from '../hooks/useSavedProperties'
import {
  createAnalysis,
  getAnalysis,
  hasSameInputs,
  listAnalyses,
  toFormInputs,
  toHistoryProperty,
  updateAnalysis,
} from '../services/analysisApi'
import { getApiErrorMessage } from '../services/api'
import { loadYad2Property } from '../services/propertyApi'
import { parseYad2AdId } from '../utils/yad2Property'
import {
  calculateInvestment,
} from '../utils/investmentCalculations'
import '../styles/analysis.css'

// The history is saved once the values stay unchanged this long,
// so a quick look through the property list does not fill it up
const AUTOSAVE_DELAY_MS = 1500

const INPUT_KEYS = [
  'purchasePrice',
  'equity',
  'monthlyRent',
  'monthlyExpenses',
  'interestRate',
  'mortgageYears',
]

const SAVE_ERROR_MESSAGES = {
  LISTING_NOT_FOUND: 'המודעה לא נמצאה ביד 2, ולכן הניתוח לא נשמר בהיסטוריה.',
  NOT_FOUND: 'הנכס השמור כבר לא קיים, ולכן הניתוח לא נשמר בהיסטוריה.',
}

// The saved property closest to the profile budget; without a budget, the first one
function pickDefaultProperty(properties, budget) {
  if (!properties.length) return undefined
  if (!(budget > 0)) return properties[0]

  return properties.reduce((nearest, property) => (
    Math.abs(property.price - budget) <
      Math.abs(nearest.price - budget)
      ? property
      : nearest
  ), properties[0])
}

function equityFromProfile(profileEquity, price) {
  const equity = Number(profileEquity) || 0
  return equity > 0 ? Math.min(equity, price || 0) : 0
}

function buildInitialInputs(property, profileEquity) {
  const price = property?.price || 0

  return {
    purchasePrice: price,
    equity: equityFromProfile(profileEquity, price),
    monthlyRent: property?.estimatedMonthlyRent
      ?? property?.monthlyRent
      ?? 5200,
    monthlyExpenses: property?.monthlyOperatingExpenses
      ?? property?.monthlyExpenses
      ?? 450,
    interestRate: 4.5,
    mortgageYears: 25,
  }
}

// The same limits as the server, so only values it accepts are saved
function isValidInputs(inputs) {
  const complete = INPUT_KEYS.every(key =>
    inputs[key] !== '' && inputs[key] != null &&
    Number.isFinite(+inputs[key]) && +inputs[key] >= 0
  )

  return complete &&
    +inputs.purchasePrice > 0 &&
    +inputs.equity <= +inputs.purchasePrice &&
    +inputs.interestRate <= 30 &&
    Number.isInteger(+inputs.mortgageYears) &&
    +inputs.mortgageYears >= 1 &&
    +inputs.mortgageYears <= 40
}

// One analysis per property: the history comes updated-last first
function latestByProperty(analyses) {
  const byProperty = new Map()
  for (const analysis of analyses) {
    const adId = analysis.propertySnapshot?.adId
    if (adId && !byProperty.has(adId)) byProperty.set(adId, analysis)
  }
  return byProperty
}

// Every visit (from the menu, the dashboard or the history) starts fresh
export default function DealAnalyzer() {
  const location = useLocation()
  return <DealAnalyzerPage key={location.key} />
}

// The page starts from the history and the saved properties, so it waits for both
function DealAnalyzerPage() {
  const { savedProperties, status } = useSavedProperties()
  const [searchParams] = useSearchParams()
  const analysisId = searchParams.get('analysisId')
  const [history, setHistory] = useState(null)

  useEffect(() => {
    let active = true

    Promise.all([
      listAnalyses().catch(() => null),
      analysisId ? getAnalysis(analysisId).catch(() => null) : null,
    ]).then(([analyses, opened]) => {
      if (!active) return
      setHistory({
        analyses: analyses ?? [],
        failed: analyses === null,
        opened,
        openFailed: Boolean(analysisId) && !opened,
      })
    })

    return () => {
      active = false
    }
  }, [analysisId])

  if (status === 'loading' || status === 'idle' || !history) {
    return (
      <div className="route-loading" role="status">
        <Loader2 className="animate-spin" size={32} aria-hidden="true" />
        <span>טוענים את הניתוח…</span>
      </div>
    )
  }

  return (
    <DealAnalyzerContent
      savedProperties={savedProperties}
      loadFailed={status === 'error'}
      history={history}
    />
  )
}

function DealAnalyzerContent({ savedProperties, loadFailed, history }) {
  const { user } = useAuth()
  const {
    isSaved,
    isPending,
    toggleSaved,
    error: savedPropertyError,
    clearError: clearSavedPropertyError,
  } = useSavedProperties()
  const profile = user?.investorProfile ?? {}
  const deal = useLocation().state?.dashboardDeal

  // What opens first: an analysis from the history page, a deal from the
  // dashboard, the last analysis in the history, or a new one for the saved
  // property closest to the budget
  const [start] = useState(() => {
    const byProperty = latestByProperty(history.analyses)
    if (history.opened) {
      byProperty.set(history.opened.propertySnapshot.adId, history.opened)
    }
    const savedItem = id => savedProperties.find(property => property._id === id)
    const fromHistory = analysis => ({
      property: savedItem(analysis.propertySnapshot.adId) || toHistoryProperty(analysis),
      inputs: {
        ...toFormInputs(analysis.inputs),
        equity: equityFromProfile(
          profile.equity,
          analysis.propertySnapshot?.price || analysis.inputs?.purchasePrice || 0,
        ),
      },
      edited: false,
    })

    let opening
    if (history.opened) {
      opening = fromHistory(history.opened)
    } else if (deal) {
      const incoming = deal.property
      const dealInputs = incoming
        ? {
            ...deal.inputs,
            equity: equityFromProfile(
              profile.equity,
              incoming.price || +deal.inputs.purchasePrice,
            ),
          }
        : deal.inputs
      opening = {
        property: incoming
          ? savedItem(incoming._id) || incoming
          : pickDefaultProperty(savedProperties, profile.budget),
        inputs: dealInputs,
        // The deal was set up on the dashboard, so it is kept like an edit
        edited: true,
      }
    } else if (history.analyses[0]) {
      opening = fromHistory(history.analyses[0])
    } else {
      const property = pickDefaultProperty(savedProperties, profile.budget)
      opening = {
        property,
        inputs: buildInitialInputs(property, profile.equity),
        edited: false,
      }
    }

    return { ...opening, byProperty }
  })

  // A property from a pasted link: for this analysis only, not saved
  const [linkedProperty, setLinkedProperty] = useState(null)
  const [selectedPropertySnapshot, setSelectedPropertySnapshot] = useState(start.property)

  // The list: a property that is not saved (from a link, the dashboard or the
  // history) first, then the saved ones
  const extraProperties = [linkedProperty, start.property, selectedPropertySnapshot]
    .filter(Boolean)
    .filter((property, index, list) =>
      list.findIndex(item => item._id === property._id) === index &&
      !savedProperties.some(saved => saved._id === property._id)
    )
  const properties = [...extraProperties, ...savedProperties]

  const [selectedPropertyId, setSelectedPropertyId] = useState(
    start.property?._id || ''
  )
  const [inputs, setInputs] = useState(start.inputs)
  // The latest analysis of each property: state for showing, a ref for saving
  const [historyByProperty, setHistoryByProperty] = useState(start.byProperty)
  const historyRef = useRef(new Map(start.byProperty))
  // { status: 'saving' | 'saved' | 'error', propertyId, message }
  const [save, setSave] = useState({ status: 'idle' })
  // Whether the values of the current property were changed by the user
  const editedRef = useRef(start.edited)
  // Values waiting for the save delay
  const pendingRef = useRef(null)
  // Saves run one after another, so a property is never created twice
  const queueRef = useRef(Promise.resolve())

  const selectedProperty = properties.find(
    property => property._id === selectedPropertyId
  )
  const ready = isValidInputs(inputs)
  const metrics = useMemo(
    () => calculateInvestment(inputs),
    [inputs]
  )
  const [annualGrowthRate, setAnnualGrowthRate] = useState(3)

  const currentAnalysis = selectedProperty && historyByProperty.get(selectedProperty._id)
  const hasChanges = Boolean(selectedProperty) && ready &&
    !(currentAnalysis && hasSameInputs(currentAnalysis, inputs))

  // A new property is added to the history; a property already there has its
  // analysis updated, and only when the values changed
  const enqueueSave = useCallback(({ property, inputs: values }) => {
    async function run() {
      const existing = historyRef.current.get(property._id)
      if (existing && hasSameInputs(existing, values)) return

      setSave({ status: 'saving', propertyId: property._id })
      try {
        let saved
        try {
          saved = existing
            ? await updateAnalysis(existing._id, values)
            : await createAnalysis(property, values)
        } catch (error) {
          // Deleted from the history in the meantime: start it again
          if (!existing || error.response?.status !== 404) throw error
          saved = await createAnalysis(property, values)
        }

        historyRef.current.set(property._id, saved)
        setHistoryByProperty(current => new Map(current).set(property._id, saved))
        setSave({ status: 'saved', propertyId: property._id })
      } catch (error) {
        setSave({
          status: 'error',
          propertyId: property._id,
          message: getApiErrorMessage(error, SAVE_ERROR_MESSAGES),
        })
      }
    }

    queueRef.current = queueRef.current.then(run)
  }, [])

  useEffect(() => {
    // Leaving a property before its save: changes are kept, a quick look is not
    const previous = pendingRef.current
    if (previous && previous.property._id !== selectedProperty?._id) {
      pendingRef.current = null
      if (previous.edited) enqueueSave(previous)
    }

    if (!selectedProperty || !ready) return undefined
    const existing = historyRef.current.get(selectedProperty._id)
    if (existing && hasSameInputs(existing, inputs)) {
      pendingRef.current = null
      return undefined
    }

    const pending = {
      property: selectedProperty,
      inputs,
      edited: editedRef.current,
    }
    pendingRef.current = pending
    const timer = setTimeout(() => {
      if (pendingRef.current !== pending) return
      pendingRef.current = null
      enqueueSave(pending)
    }, AUTOSAVE_DELAY_MS)

    return () => clearTimeout(timer)
  }, [selectedProperty, inputs, ready, enqueueSave])

  // Leaving the page right after a change still saves it
  useEffect(() => () => {
    const pending = pendingRef.current
    pendingRef.current = null
    if (pending?.edited) enqueueSave(pending)
  }, [enqueueSave])

  function updateInput(key, value) {
    editedRef.current = true
    setInputs(current => ({ ...current, [key]: value }))
  }

  // A property with an analysis in the history opens it; a new one starts fresh
  function selectProperty(property) {
    if (property._id === selectedPropertyId) return

    const existing = historyRef.current.get(property._id)
    editedRef.current = false
    setSelectedPropertySnapshot(property)
    setSelectedPropertyId(property._id)
    setInputs(existing
      ? {
          ...toFormInputs(existing.inputs),
          equity: equityFromProfile(profile.equity, property.price || property.purchasePrice),
        }
      : buildInitialInputs(property, profile.equity))
  }

  // Loads a property from a Yad2 link into the list (not saved). Resolves to { ok, message }.
  async function addPropertyFromLink(link) {
    const adId = parseYad2AdId(link)
    if (!adId) {
      return {
        ok: false,
        message: 'הקישור לא נראה כמו קישור לנכס ביד 2. העתיקו את הכתובת מדף המודעה.',
      }
    }

    const known = properties.find(property => property._id === adId)
    if (known) {
      selectProperty(known)
      return { ok: true, message: 'הנכס נבחר' }
    }

    // Analyzed before: open it from the history, with no call to Yad2
    const analyzed = historyRef.current.get(adId)
    if (analyzed) {
      const property = toHistoryProperty(analyzed)
      setLinkedProperty(property)
      selectProperty(property)
      return { ok: true, message: 'הנכס נבחר' }
    }

    const result = await loadYad2Property(adId)
    if (!result.ok) return result

    setLinkedProperty(result.property)
    selectProperty(result.property)
    return { ok: true }
  }

  const saveForProperty = save.propertyId === selectedProperty?._id ? save : null
  let saveStatus = null
  if (saveForProperty?.status === 'saving') {
    saveStatus = {
      tone: 'saving',
      icon: <Loader2 className="animate-spin" size={18} aria-hidden="true" />,
      text: 'שומרים בהיסטוריה…',
    }
  } else if (saveForProperty?.status === 'error') {
    saveStatus = {
      tone: 'error',
      icon: <AlertCircle size={18} aria-hidden="true" />,
      text: 'לא נשמר בהיסטוריה',
    }
  } else if (hasChanges) {
    saveStatus = {
      tone: 'pending',
      icon: <History size={18} aria-hidden="true" />,
      text: 'יישמר בהיסטוריה אוטומטית',
    }
  }

  return (
    <section className="analysis-page">
      <header className="analysis-page-header">
        <div>
          <div className="analysis-breadcrumb">
            <Calculator size={15} aria-hidden="true" />
            סביבת המשקיע / ניתוח השקעה
          </div>
          <h1>ניתוח כדאיות השקעה</h1>
          <p>קבלו החלטות על בסיס נתונים, לא תחושות. כל ניתוח נשמר אוטומטית בהיסטוריה.</p>
        </div>
        {currentAnalysis && (
          <Link className="analysis-history-link" to="/saved">היסטוריה</Link>
        )}
        {saveStatus && (
          <div
            className={`analysis-autosave is-${saveStatus.tone}`}
            role="status"
            aria-live="polite"
          >
            {saveStatus.icon}
            <span>{saveStatus.text}</span>
          </div>
        )}
      </header>

      {saveForProperty?.status === 'error' && (
        <p className="analysis-feedback is-error" role="alert">
          {saveForProperty.message}
        </p>
      )}
      {history.openFailed && (
        <p className="analysis-feedback is-error" role="alert">
          לא מצאנו את הניתוח שביקשתם. ייתכן שהוא נמחק מההיסטוריה.
        </p>
      )}
      {history.failed && (
        <p className="analysis-feedback is-error" role="alert">
          לא הצלחנו לטעון את היסטוריית הניתוחים. ניתוחים חדשים עדיין יישמרו בה.
        </p>
      )}

      {selectedProperty ? (
        <>
          <PropertySelector
            properties={savedProperties}
            selectedProperty={selectedProperty}
            purchasePrice={metrics.purchasePrice}
            onSelect={selectProperty}
            onAddFromLink={addPropertyFromLink}
            isSaved={isSaved}
            isPending={isPending}
            onToggleSaved={toggleSaved}
          />

          {savedPropertyError && (
            <p className="analysis-feedback is-error" role="alert">
              {savedPropertyError}
              <button
                type="button"
                aria-label="סגירת הודעת השמירה"
                onClick={clearSavedPropertyError}
              >
                ×
              </button>
            </p>
          )}

          {ready ? <InvestmentMetrics metrics={metrics} /> : (
            <p className="analysis-feedback" role="status">
              {inputs.monthlyRent === ''
                ? 'השלימו שכירות חודשית צפויה כדי לחשב תזרים, תשואה וציון לנכס.'
                : 'בדקו את נתוני העסקה. ההון העצמי לעסקה לא יכול לעלות על מחיר הרכישה.'}
            </p>
          )}

          <InvestmentForm
            values={inputs}
            onChange={updateInput}
            interestRate={inputs.interestRate}
            mortgageYears={inputs.mortgageYears}
            loanAmount={metrics.loanAmount}
            equityLocked
          />

          {ready && <div className="analysis-two-column">
            <GrowthProjection
              purchasePrice={metrics.purchasePrice}
              annualGrowthRate={annualGrowthRate}
              onAnnualGrowthRateChange={setAnnualGrowthRate}
            />
            <InvestmentScore
              metrics={metrics}
              annualGrowthRate={annualGrowthRate}
            />
          </div>}

          <p className="analysis-disclaimer">
            <Info size={15} aria-hidden="true" />
            החישובים להמחשה בלבד ואינם כוללים מסים. התחזית אינה הבטחת
            תשואה.
          </p>
          <ScenarioChecker
            inputs={inputs}
            disabled={!ready}
            annualGrowthRate={annualGrowthRate}
          />
        </>
      ) : (
        <section className="analysis-empty-state" role="status">
          {loadFailed ? (
            <>
              <h2>לא הצלחנו לטעון את הנכסים השמורים</h2>
              <p>נסו לרענן את הדף. בינתיים אפשר לנתח נכס מקישור ביד 2.</p>
            </>
          ) : (
            <>
              <h2>עוד לא שמרתם נכסים</h2>
              <p>
                סמנו נכסים <Link to="/dashboard">בדשבורד</Link> כדי שיופיעו כאן,
                או הדביקו קישור מיד 2 לניתוח בלי לשמור.
              </p>
            </>
          )}
          <PropertyLinkForm onSubmit={addPropertyFromLink} />
        </section>
      )}
    </section>
  )
}
