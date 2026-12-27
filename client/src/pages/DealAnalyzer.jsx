import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router-dom'
import { Download, Loader2, X } from 'lucide-react'
import Notice, { NoticeLine } from '../components/common/Notice'
import PropertySelector from '../components/analysis/PropertySelector'
import InvestmentForm from '../components/analysis/InvestmentForm'
import InvestmentMetrics from '../components/analysis/InvestmentMetrics'
import GrowthProjection from '../components/analysis/GrowthProjection'
import InvestmentScore from '../components/analysis/InvestmentScore'
import ScenarioChecker from '../components/analysis/ScenarioChecker'
import useAuth from '../hooks/useAuth'
import useSavedProperties from '../hooks/useSavedProperties'
import useRentEstimates from '../hooks/useRentEstimates'
import {
  createAnalysis,
  getAnalysis,
  hasSameInputs,
  listAnalyses,
  markAnalysisOpened,
  toFormInputs,
  toHistoryProperty,
  updateAnalysis,
} from '../services/analysisApi'
import { queueAnalysisSave } from '../services/analysisSaveQueue'
import { getApiErrorMessage } from '../services/api'
import { loadYad2Property } from '../services/propertyApi'
import { parseYad2AdId } from '../utils/yad2Property'
import { exportElementToPdf } from '../utils/exportAnalysisPdf'
import { isLand } from '../utils/propertyType'
import {
  applyDepreciation,
  calculateInvestment,
  calculateInvestmentScore,
  calculateProjectedInvestment,
  projectPropertyValue,
} from '../utils/investmentCalculations'
import formatCurrency from '../utils/formatCurrency'
import { scenarioEquityValue } from '../utils/scenarioEquityRange'
import {
  analyzerSessionKey,
  readAnalyzerState,
  removeAnalyzerState,
  writeAnalyzerState,
} from '../utils/analyzerSession'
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
  LISTING_NOT_FOUND: 'המודעה לא נמצאה ביד 2, ולכן הניתוח לא נשמר בהיסטוריית ניתוחים.',
  NOT_FOUND: 'הנכס השמור כבר לא קיים, ולכן הניתוח לא נשמר בהיסטוריית ניתוחים.',
  CONFLICT: 'הניתוח עודכן במקביל. פתחו אותו מחדש ונסו שוב.',
}

// A save that succeeded is shown this long under the box that changed
const SAVED_VISIBLE_MS = 7000
// The holding years the PDF's profit sections start from
const DEFAULT_HOLDING_YEARS = 10
const SCENARIO_RATE_MAX = 10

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

// No property selected: no rent estimate
const NO_RENT = { estimate: null, searching: false, failed: false }

function equityFromProfile(profileEquity, price) {
  const equity = Number(profileEquity) || 0
  return equity > 0 ? Math.min(equity, price || 0) : 0
}

function buildInitialInputs(property, profileEquity) {
  const price = property?.price || 0

  return {
    purchasePrice: price,
    equity: equityFromProfile(profileEquity, price),
    monthlyRent: 0,
    rentSource: 'estimate',
    monthlyExpenses: property?.monthlyOperatingExpenses
      ?? property?.monthlyExpenses
      ?? 450,
    interestRate: 4.5,
    mortgageYears: 25,
  }
}

/**
 * The values the page shows, calculates and saves: the form's inputs with the
 * rent filled in. With rentSource 'estimate' the rent is the estimate; while
 * Yad2 is looked up (or could not be asked), an analysis from the history
 * keeps the estimate saved in it.
 */
function withRent(inputs, { estimate, searching, failed }, savedEstimate) {
  const rentEstimate = (searching || failed) && savedEstimate ? savedEstimate : estimate
  return {
    ...inputs,
    monthlyRent: inputs.rentSource === 'estimate'
      ? rentEstimate?.amount ?? 0
      : inputs.monthlyRent === '' || inputs.monthlyRent == null
        ? 0
        : inputs.monthlyRent,
    monthlyExpenses: inputs.monthlyExpenses === '' || inputs.monthlyExpenses == null
      ? 0
      : inputs.monthlyExpenses,
    rentEstimate,
  }
}

// A rent from the dashboard stays when the user entered it there;
// an estimate (or no rent) is estimated again here
function fromDashboardInputs(inputs = {}) {
  const typed = inputs.rentSource
    ? inputs.rentSource !== 'estimate'
    : inputs.monthlyRent !== '' && inputs.monthlyRent != null
  return { ...inputs, rentSource: typed ? 'user' : 'estimate' }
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
  // Bumped by "refresh" on the history message, to load the history again
  const [historyAttempt, setHistoryAttempt] = useState(0)

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' })
  }, [])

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
  }, [analysisId, historyAttempt])

  const retryHistory = useCallback(() => {
    setHistory(null)
    setHistoryAttempt(count => count + 1)
  }, [])

  if (status === 'loading' || status === 'idle' || !history) {
    return <AnalysisLoading />
  }

  return (
    <DealAnalyzerContent
      // Saved properties that load after a failure start the page again
      key={status}
      savedProperties={savedProperties}
      loadFailed={status === 'error'}
      history={history}
      onRetryHistory={retryHistory}
    />
  )
}

function AnalysisHeader() {
  return (
    <header className="analysis-page-header">
      <h1>ניתוח השקעה</h1>
      <p>קבלו החלטות על בסיס נתונים, לא תחושות.</p>
    </header>
  )
}

const shimmer = extra => `analysis-loading-bar analysis-loading-shimmer ${extra}`

// While loading: the page's frame with grey bars in place of the content
function AnalysisLoading() {
  return (
    <section
      className="analysis-page analysis-loading"
      role="status"
      aria-label="טוענים את דף ניתוח ההשקעה"
    >
      <AnalysisHeader />
      <div className="analysis-layout" aria-hidden="true">
        <div className="analysis-col-in">
          <span className="analysis-loading-input analysis-loading-shimmer" />
          <div className="analysis-property">
            <div className="analysis-loading-property-image analysis-loading-shimmer" />
            <div className="analysis-property-info">
              <span className={shimmer('analysis-loading-bar-title')} />
              <span className={shimmer('analysis-loading-bar-location')} />
              <span className={shimmer('analysis-loading-bar-price')} />
            </div>
          </div>
          <div className="analysis-card">
            <span className={shimmer('analysis-loading-bar-heading')} />
            <span className={shimmer('analysis-loading-bar-copy')} />
            {[0, 1, 2, 3].map(index => (
              <div className="analysis-loading-field" key={index}>
                <span className={shimmer('analysis-loading-bar-label')} />
                <span className="analysis-loading-input analysis-loading-shimmer" />
              </div>
            ))}
          </div>
        </div>
        <div className="analysis-col-out">
          <div className="analysis-metrics">
            {[0, 1, 2, 3].map(index => (
              <div className="analysis-metric" key={index}>
                <span className={shimmer('analysis-loading-bar-small')} />
                <span className={shimmer('analysis-loading-bar-value')} />
              </div>
            ))}
          </div>
          {[0, 1].map(index => (
            <div className="analysis-card" key={index}>
              <span className={shimmer('analysis-loading-bar-heading')} />
              <span className="analysis-loading-chart analysis-loading-shimmer" />
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

const METRIC_LABELS = ['תשואה שנתית ברוטו', 'תזרים חודשי', 'מימון נדרש', 'החזר משכנתה חודשי']
const DEAL_LABELS = ['מחיר רכישה', 'הון עצמי', 'שכירות חודשית', 'הוצאות חודשיות']

// No property yet: the page keeps its frame, empty and quiet, with no numbers
function EmptyDeal() {
  return (
    <section className="analysis-card analysis-deal-card is-placeholder" aria-hidden="true">
      <div className="analysis-card-heading">
        <div><h2>נתוני העסקה</h2></div>
      </div>
      <div className="analysis-fields">
        {DEAL_LABELS.map(label => (
          <div className="analysis-field" key={label}>
            <span className="analysis-field-label">{label}</span>
            <span className="analysis-input" />
          </div>
        ))}
      </div>
    </section>
  )
}

function EmptyResults() {
  return (
    <div className="analysis-col-out is-placeholder" aria-hidden="true">
      <section className="analysis-metrics">
        {METRIC_LABELS.map(label => (
          <article className="analysis-metric" key={label}>
            <div className="analysis-metric-header"><span>{label}</span></div>
            <strong className="financial-number">—</strong>
          </article>
        ))}
      </section>
      {['תחזית שווי הנכס', 'ציון כדאיות', 'בדיקת תרחיש'].map(title => (
        <section className="analysis-card analysis-placeholder-card" key={title}>
          <div className="analysis-section-heading"><h2>{title}</h2></div>
          <span className="analysis-placeholder-body" />
        </section>
      ))}
    </div>
  )
}

function DealAnalyzerContent({ savedProperties, loadFailed, history, onRetryHistory }) {
  const { user } = useAuth()
  const analysisPageRef = useRef(null)
  const [exportingPdf, setExportingPdf] = useState(false)
  const [exportError, setExportError] = useState('')
  const [previewOpen, setPreviewOpen] = useState(false)
  const previewRef = useRef(null)
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' })
  }, [])
  const [pdfSections, setPdfSections] = useState({
    baselineProfit: false,
    scenario: true,
    scenarioProfit: false,
  })
  const [pdfHoldingYears, setPdfHoldingYears] = useState({
    5: false,
    10: false,
    20: false,
    25: false,
    30: false,
  })
  const [pdfScenarioHoldingYears, setPdfScenarioHoldingYears] = useState({
    5: false,
    10: false,
    20: false,
    25: false,
    30: false,
  })
  const {
    isSaved,
    isPending,
    toggleSaved,
    error: savedPropertyError,
    clearError: clearSavedPropertyError,
    reload: reloadSavedProperties,
  } = useSavedProperties()
  // The history message that the user closed
  const [openFailedClosed, setOpenFailedClosed] = useState(false)
  const profile = user?.investorProfile ?? {}
  const { dashboardDeal: deal, property: chosenProperty } = useLocation().state ?? {}

  const sessionKey = analyzerSessionKey(user)

  // What opens first: an analysis from the history page, a deal from the
  // dashboard or a property from the property pool (an explicit opening);
  // otherwise the page as it was left in this tab, or an empty page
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
        inputs: fromDashboardInputs(dealInputs),
      }
    } else if (chosenProperty) {
      // Like choosing it in the list: its analysis from the history, or a new one
      const property = savedItem(chosenProperty._id) || chosenProperty
      const existing = byProperty.get(property._id)
      opening = existing
        ? { ...fromHistory(existing), property }
        : {
          property,
          inputs: buildInitialInputs(property, profile.equity),
        }
    } else {
      // A saved property removed from the saved ones on another page empties
      // the page; one that was never saved (a link, the dashboard, the pool)
      // stays. While the saved properties failed to load, it is not known.
      const kept = readAnalyzerState(sessionKey)
      const savedNow = kept && savedItem(kept.property._id)
      if (kept && (savedNow || !kept.wasSaved || loadFailed)) {
        return {
          property: savedNow || kept.property,
          inputs: kept.inputs,
          kept,
          byProperty,
          explicit: false,
        }
      }
      opening = {
        property: undefined,
        inputs: buildInitialInputs(undefined, profile.equity),
      }
      return { ...opening, kept: null, byProperty, explicit: false }
    }

    return { ...opening, kept: null, byProperty, explicit: true }
  })

  // An explicit opening is used once: a refresh or a return through the
  // browser's back button shows the page as it was left, not the opening
  // again. Only the browser's entry is cleaned, so the router does not
  // load the page again.
  useEffect(() => {
    if (!start.explicit) return
    try {
      const url = new URL(window.location.href)
      url.searchParams.delete('analysisId')
      // The router keeps location.state in the entry's "usr"
      window.history.replaceState({ ...window.history.state, usr: null }, '', url)
    } catch {
      // The entry stays: a refresh opens the same property again
    }
  }, [start])

  // A property from a pasted link: for this analysis only, not saved
  const [linkedProperty, setLinkedProperty] = useState(start.kept?.linkedProperty ?? null)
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
  const keptScenario = start.kept?.scenario
  const [scenarioRateChange, setScenarioRateChange] = useState(keptScenario?.rateChange ?? 0)
  const [scenarioAdditionalEquity, setScenarioAdditionalEquity] = useState(
    keptScenario?.additionalEquity ?? 0
  )
  const [scenarioVacantMonths, setScenarioVacantMonths] = useState(keptScenario?.vacantMonths ?? 0)
  const [scenarioDepreciationPercent, setScenarioDepreciationPercent] = useState(
    keptScenario?.depreciationPercent ?? 0
  )
  // The latest analysis of each property: state for showing, a ref for saving
  const [historyByProperty, setHistoryByProperty] = useState(start.byProperty)
  const historyRef = useRef(new Map(start.byProperty))
  // { status: 'saving' | 'saved' | 'error', propertyId, message, conflict }
  const [save, setSave] = useState({ status: 'idle' })
  // The field or slider the user changed last: its save line is shown under it
  const [lastChange, setLastChange] = useState(null)
  // Values waiting for the save delay
  const pendingRef = useRef(null)

  const selectedProperty = properties.find(
    property => property._id === selectedPropertyId
  )
  const [annualGrowthRate, setAnnualGrowthRate] = useState(start.kept?.annualGrowthRate ?? 3)
  const currentAnalysis = selectedProperty && historyByProperty.get(selectedProperty._id)

  // The page is kept in this tab from the first property it opens; while
  // the saved properties failed to load, the kept answer is carried over
  const selectedWasSaved = Boolean(selectedProperty) && (loadFailed
    ? start.kept?.property._id === selectedProperty._id && start.kept.wasSaved
    : savedProperties.some(property => property._id === selectedProperty._id))
  useEffect(() => {
    if (!selectedProperty) {
      removeAnalyzerState(sessionKey)
      return
    }
    writeAnalyzerState(sessionKey, {
      property: selectedProperty,
      wasSaved: selectedWasSaved,
      linkedProperty,
      inputs,
      scenario: {
        rateChange: scenarioRateChange,
        additionalEquity: scenarioAdditionalEquity,
        vacantMonths: scenarioVacantMonths,
        depreciationPercent: scenarioDepreciationPercent,
      },
      annualGrowthRate,
    })
  }, [
    sessionKey,
    selectedProperty,
    selectedWasSaved,
    linkedProperty,
    inputs,
    scenarioRateChange,
    scenarioAdditionalEquity,
    scenarioVacantMonths,
    scenarioDepreciationPercent,
    annualGrowthRate,
  ])

  // The rent: the user's amount, or the estimate (the default). Similar
  // rentals are looked up for the selected property only, once per visit.
  const estimateFor = useRentEstimates(selectedProperty ? [selectedProperty] : [])
  const rent = selectedProperty ? estimateFor(selectedProperty) : NO_RENT
  const { estimate: liveEstimate, searching: rentSearching, failed: rentFailed } = rent
  const savedEstimate = currentAnalysis?.inputs?.rentEstimate ?? null
  const values = withRent(inputs, rent, savedEstimate)

  const purchasePriceValid =
    Number.isFinite(Number(values.purchasePrice)) && Number(values.purchasePrice) > 0
  const ready = purchasePriceValid && isValidInputs(values)
  const metrics = purchasePriceValid ? calculateInvestment(values) : null
  // The scenario's knobs show absolute values, starting from the deal's rate and
  // the profile's equity, which sits in the middle of its knob
  const baseEquity = Number(values.equity) || 0
  const scenarioEquity = scenarioEquityValue(
    baseEquity,
    scenarioAdditionalEquity,
    purchasePriceValid ? Number(values.purchasePrice) : 0
  )
  const cappedAdditionalEquity = purchasePriceValid ? scenarioEquity - baseEquity : 0
  const scenarioInterestRate = Math.min(
    Math.max(SCENARIO_RATE_MAX, Number(values.interestRate) || 0),
    Math.max(0, Number(values.interestRate) + scenarioRateChange)
  )
  const scenarioMetrics = ready
    ? applyDepreciation(
      calculateInvestment({
        ...values,
        interestRate: scenarioInterestRate,
        equity: baseEquity + cappedAdditionalEquity,
        monthlyRent: (
          Number(values.monthlyRent) *
          (12 - scenarioVacantMonths)
        ) / 12,
      }),
      scenarioDepreciationPercent
    )
    : null
  const hasScenarioChange =
    scenarioRateChange !== 0 ||
    cappedAdditionalEquity !== 0 ||
    scenarioVacantMonths !== 0 ||
    scenarioDepreciationPercent !== 0

  const hasChanges = Boolean(selectedProperty) && ready &&
    !(currentAnalysis && hasSameInputs(currentAnalysis, values))

  // A new property is added to the history; a property already there has its
  // analysis updated, and only when the values changed. Saves run one after
  // another (the app's save queue), so a property is never created twice and
  // the history page waits for a save started on leaving.
  const enqueueSave = useCallback(({ property, inputs: values }) => {
    async function run() {
      const existing = historyRef.current.get(property._id)
      if (existing && hasSameInputs(existing, values)) return

      // created: the property is new to the history, so the lines say "added"
      const created = !existing
      setSave({ status: 'saving', propertyId: property._id, created })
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
        const done = { status: 'saved', propertyId: property._id, created }
        setSave(done)
        // The success line fades after a few seconds, unless a newer save took its place
        setTimeout(() => {
          setSave(current => (current === done ? { status: 'idle' } : current))
        }, SAVED_VISIBLE_MS)
      } catch (error) {
        setSave({
          status: 'error',
          propertyId: property._id,
          message: getApiErrorMessage(error, SAVE_ERROR_MESSAGES),
          conflict: error.response?.status === 409,
        })
      }
    }

    queueAnalysisSave(run)
  }, [])

  // Opening a property that is in the history moves its analysis to the top
  // of the history, also for a quick look (a new property gets there by its
  // first save). A failure only leaves the order as it was.
  useEffect(() => {
    const existing = selectedPropertyId && historyRef.current.get(selectedPropertyId)
    if (!existing) return
    queueAnalysisSave(() => markAnalysisOpened(existing._id)).catch(() => {})
  }, [selectedPropertyId])

  useEffect(() => {
    // Leaving a property before its save delay still saves it, a quick look too
    const previous = pendingRef.current
    if (previous && previous.property._id !== selectedProperty?._id) {
      pendingRef.current = null
      enqueueSave(previous)
    }

    if (!selectedProperty || !ready) return undefined
    const values = withRent(
      inputs,
      { estimate: liveEstimate, searching: rentSearching, failed: rentFailed },
      savedEstimate
    )
    const existing = historyRef.current.get(selectedProperty._id)
    if (existing && hasSameInputs(existing, values)) {
      pendingRef.current = null
      return undefined
    }

    const pending = { property: selectedProperty, inputs: values }
    pendingRef.current = pending
    // While similar rentals are looked up, wait for them, so the history
    // gets the final estimate in one save (leaving first saves the first
    // estimate)
    if (rentSearching) return undefined
    const timer = setTimeout(() => {
      if (pendingRef.current !== pending) return
      pendingRef.current = null
      enqueueSave(pending)
    }, AUTOSAVE_DELAY_MS)

    return () => clearTimeout(timer)
  }, [
    selectedProperty,
    inputs,
    liveEstimate,
    rentSearching,
    rentFailed,
    savedEstimate,
    ready,
    enqueueSave,
  ])

  // Leaving the page before the save delay still saves (a change or a quick look)
  useEffect(() => () => {
    const pending = pendingRef.current
    pendingRef.current = null
    if (pending) enqueueSave(pending)
  }, [enqueueSave])

  // Leaving a field (or pressing Enter) saves at once, with no wait. While
  // similar rentals are looked up the save still waits for the estimate.
  function saveNow() {
    const pending = pendingRef.current
    if (!pending || rentSearching) return
    pendingRef.current = null
    enqueueSave(pending)
  }

  // Typing a rent makes it the user's: it is kept and never replaced.
  // A new rate in the mortgage calculator is the scenario's new starting rate.
  function updateInput(key, value) {
    setLastChange(key)
    if (key === 'interestRate') setScenarioRateChange(0)
    setInputs(current => ({
      ...current,
      [key]: value,
      ...(key === 'monthlyRent' && { rentSource: 'user' }),
    }))
  }

  // A property with an analysis in the history opens it; a new one starts fresh
  function selectProperty(property) {
    if (property._id === selectedPropertyId) return

    const existing = historyRef.current.get(property._id)
    setLastChange(null)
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
      return { ok: true, message: 'הנכס נבחר.' }
    }

    // Analyzed before: open it from the history, with no call to Yad2
    const analyzed = historyRef.current.get(adId)
    if (analyzed) {
      const property = toHistoryProperty(analyzed)
      setLinkedProperty(property)
      selectProperty(property)
      return { ok: true, message: 'הנכס נבחר.' }
    }

    const result = await loadYad2Property(adId)
    if (!result.ok) return result

    setLinkedProperty(result.property)
    selectProperty(result.property)
    return { ok: true, message: 'הנכס נבחר.' }
  }

  const saveForProperty = save.propertyId === selectedProperty?._id ? save : null

  // Closing the tab or refreshing before the save ends: the browser asks first
  // (moving to another page of the app saves on the way, so it does not ask)
  const unsaved = save.status === 'saving' ||
    (hasChanges && saveForProperty?.status !== 'error')
  useEffect(() => {
    if (!unsaved) return undefined
    const warn = event => {
      event.preventDefault()
      event.returnValue = ''
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [unsaved])

  function openPdfPreview() {
    if (!selectedProperty || !ready) return
    setExportError('')
    setPreviewOpen(true)
  }

  function togglePdfSection(section) {
    setPdfSections(current => {
      const next = !current[section]
      if (section === 'baselineProfit' && next) {
        setPdfHoldingYears({
          5: false,
          10: false,
          20: false,
          25: false,
          30: false,
          [DEFAULT_HOLDING_YEARS]: true,
        })
      }
      if (section === 'scenarioProfit' && next) {
        setPdfScenarioHoldingYears({
          5: false,
          10: false,
          20: false,
          25: false,
          30: false,
          [DEFAULT_HOLDING_YEARS]: true,
        })
      }
      return {
        ...current,
        [section]: next,
      }
    })
  }

  function togglePdfHoldingYear(year) {
    setPdfHoldingYears(current => ({
      ...current,
      [year]: !current[year],
    }))
  }

  function togglePdfScenarioHoldingYear(year) {
    setPdfScenarioHoldingYears(current => ({
      ...current,
      [year]: !current[year],
    }))
  }

  async function exportPdf() {
    if (!previewRef.current || exportingPdf) return

    setExportingPdf(true)
    setExportError('')
    try {
      const title = selectedProperty?.title
        || selectedProperty?.address
        || selectedProperty?.city
        || 'ניתוח-עסקה'
      const filename = `${title.replace(/[<>:"/\\|?*\u0000-\u001F]/g, '-').slice(0, 80)}-ניתוח.pdf`
      await exportElementToPdf(previewRef.current, filename)
      setPreviewOpen(false)
    } catch {
      setExportError('לא הצלחנו לייצא את הניתוח לקובץ PDF.')
    } finally {
      setExportingPdf(false)
    }
  }

  function retrySave() {
    if (selectedProperty && ready) enqueueSave({ property: selectedProperty, inputs: values })
  }

  // A save error: a refresh tries again; a conflict can only be closed
  const saveError = saveForProperty?.status === 'error' && (
    <Notice
      tone="error"
      role="alert"
      className="analysis-inline-notice"
      onRetry={saveForProperty.conflict ? undefined : retrySave}
      onClose={saveForProperty.conflict ? () => setSave({ status: 'idle' }) : undefined}
    >
      {saveForProperty.message}
    </Notice>
  )

  // The autosave line: one orange line from the change until the save ends
  // (the wait and the save itself), then a success line that fades. A
  // property new to the history is "added".
  let saveLine = null
  if (saveError) {
    saveLine = saveError
  } else if (saveForProperty?.status === 'saving' || hasChanges) {
    saveLine = (
      <NoticeLine tone="warning" className="analysis-save-line is-saving" role="status">
        <Loader2 className="animate-spin" size={14} aria-hidden="true" />
        <span>
          {currentAnalysis ? 'שומרים את הניתוח' : 'מוסיפים את הניתוח להיסטוריה'},{' '}
          <strong>אל תסגרו את הדף.</strong>
        </span>
      </NoticeLine>
    )
  } else if (saveForProperty?.status === 'saved') {
    saveLine = (
      <NoticeLine tone="success" className="analysis-save-line" role="status">
        {saveForProperty.created
          ? 'הניתוח נוסף להיסטוריית ניתוחים.'
          : 'הניתוח נשמר אוטומטית בהיסטוריית ניתוחים.'}
      </NoticeLine>
    )
  }
  // Under the box the user changed; a save the user did not start (a
  // property just opened) shows under the property card
  const saveMessage = lastChange && saveLine ? { [lastChange]: saveLine } : {}
  const propertyNotice = (
    <>
      {!lastChange && saveLine}
      {savedPropertyError && (
        <Notice
          tone="error"
          role="alert"
          className="analysis-inline-notice"
          onClose={clearSavedPropertyError}
        >
          {savedPropertyError}
        </Notice>
      )}
    </>
  )

  const emptyLine = selectedProperty ? null : loadFailed ? (
    <NoticeLine tone="error" role="alert">
      <span>
        לא הצלחנו לטעון את הנכסים השמורים. בינתיים אפשר לנתח נכס מקישור ביד 2.{' '}
        <button type="button" className="notice-line-action" onClick={reloadSavedProperties}>
          ניסיון נוסף
        </button>
      </span>
    </NoticeLine>
  ) : savedProperties.length ? (
    <NoticeLine tone="info">
      <span>בחרו נכס מהרשימה, או הדביקו קישור מיד 2 לניתוח בלי לשמור.</span>
    </NoticeLine>
  ) : (
    <NoticeLine tone="info">
      <span>
        עוד לא שמרתם נכסים. סמנו נכסים <Link to="/dashboard">בדשבורד</Link> כדי שיופיעו כאן,
        או הדביקו קישור מיד 2 לניתוח בלי לשמור.
      </span>
    </NoticeLine>
  )

  const exportNotice = exportError && (
    <Notice tone="error" role="alert" className="analysis-inline-notice" onRetry={exportPdf}>
      {exportError}
    </Notice>
  )

  return (
    <section className="analysis-page" ref={analysisPageRef}>
      <AnalysisHeader />

      {previewOpen && ready && (
        <div className="analysis-pdf-overlay" role="dialog" aria-modal="true" aria-label="תצוגה מקדימה לפני ייצוא PDF">
          <div className="analysis-pdf-dialog">
            <div className="analysis-pdf-dialog-header">
              <div>
                <h2>תצוגה מקדימה של ה-PDF</h2>
              </div>
              <button
                type="button"
                className="analysis-pdf-close"
                aria-label="סגירת התצוגה המקדימה"
                onClick={() => setPreviewOpen(false)}
                disabled={exportingPdf}
              >
                <X size={20} aria-hidden="true" />
              </button>
            </div>

            <div className="analysis-pdf-section-picker" aria-label="בחירת סקשנים ל-PDF">
              <strong>סקשנים שיופיעו ב-PDF</strong>
              <label>
                <input
                  type="checkbox"
                  checked={pdfSections.baselineProfit}
                  onChange={() => togglePdfSection('baselineProfit')}
                />
                רווח לאחר החזקה בנכס
              </label>
              {pdfSections.baselineProfit && [5, 10, 20, 25, 30].map(years => (
                <label key={years}>
                  <input
                    type="checkbox"
                    checked={pdfHoldingYears[years]}
                    onChange={() => togglePdfHoldingYear(years)}
                  />
                  {years} שנים
                </label>
              ))}
              <label>
                <input
                  type="checkbox"
                  checked={pdfSections.scenario}
                  onChange={() => togglePdfSection('scenario')}
                  disabled={!scenarioMetrics || !hasScenarioChange}
                />
                בדיקת תרחיש
              </label>
              {pdfSections.scenario && scenarioMetrics && hasScenarioChange && (
                <label>
                  <input
                    type="checkbox"
                    checked={pdfSections.scenarioProfit}
                    onChange={() => togglePdfSection('scenarioProfit')}
                  />
                  רווח התרחיש לאחר החזקה
                </label>
              )}
              {pdfSections.scenario && pdfSections.scenarioProfit && scenarioMetrics && hasScenarioChange &&
                [5, 10, 20, 25, 30].map(years => (
                  <label key={years}>
                    <input
                      type="checkbox"
                      checked={pdfScenarioHoldingYears[years]}
                      onChange={() => togglePdfScenarioHoldingYear(years)}
                    />
                    תרחיש · {years} שנים
                  </label>
                ))}
            </div>

            <div className="analysis-pdf-preview" ref={previewRef} dir="rtl">
              <header className="analysis-pdf-preview-header">
                <h2>דוח ניתוח כדאיות השקעה</h2>
                <p>{selectedProperty?.title || selectedProperty?.address || selectedProperty?.city || 'נכס'}</p>
              </header>

              <section className="analysis-pdf-section">
                <h3>פרטי הנכס</h3>
                <div className="analysis-pdf-grid">
                  {[
                    ['כתובת', selectedProperty?.address || selectedProperty?.location || 'לא צוין'],
                    ['עיר', selectedProperty?.city || 'לא צוינה'],
                    ['מחיר הנכס', formatCurrency(metrics.purchasePrice)],
                    ['שטח', selectedProperty?.size ? `${selectedProperty.size} מ"ר` : 'לא צוין'],
                    ['חדרים', selectedProperty?.rooms ? `${selectedProperty.rooms}` : 'לא צוין'],
                    ['קומה', selectedProperty?.floor ? `${selectedProperty.floor}` : 'לא צוינה'],
                  ].map(([label, value]) => (
                    <div key={label}><span>{label}</span><strong>{value}</strong></div>
                  ))}
                </div>
              </section>

              <section className="analysis-pdf-section">
                <h3>נתוני העסקה והחישוב</h3>
                <div className="analysis-pdf-grid">
                  {[
                    ['מחיר רכישה', formatCurrency(metrics.purchasePrice)],
                    ['הון עצמי', formatCurrency(metrics.equity)],
                    ['שכירות חודשית', formatCurrency(metrics.monthlyRent)],
                    ['הוצאות חודשיות', formatCurrency(metrics.monthlyExpenses)],
                    ['ריבית שנתית', `${metrics.interestRate}%`],
                    ['תקופת משכנתה', `ל ${metrics.mortgageYears} שנה`],
                    ['סכום מימון', formatCurrency(metrics.loanAmount)],
                    ['החזר משכנתה חודשי', formatCurrency(metrics.monthlyMortgagePayment)],
                  ].map(([label, value]) => (
                    <div key={label}><span>{label}</span><strong dir="ltr">{value}</strong></div>
                  ))}
                </div>
              </section>

              <section className="analysis-pdf-section">
                <h3>מדדי כדאיות</h3>
                <div className="analysis-pdf-grid">
                  {[
                    ['ציון כדאיות', `${calculateInvestmentScore(metrics)}/100`],
                    ['תשואה שנתית ברוטו', `${metrics.grossYield.toFixed(2)}%`],
                    ['תשואה נטו', `${metrics.netYield.toFixed(2)}%`],
                    ['Cap Rate', `${metrics.capRate.toFixed(2)}%`],
                    ['תזרים חודשי', formatCurrency(metrics.monthlyCashFlow)],
                    ['Cash-on-Cash', `${metrics.cashOnCash.toFixed(2)}%`],
                    ['יחס מימון', `${metrics.loanToValue.toFixed(2)}%`],
                    ['יחס כיסוי חוב', metrics.debtCoverageRatio === Infinity
                      ? 'ללא חוב'
                      : `${metrics.debtCoverageRatio.toFixed(2)}x`],
                  ].map(([label, value]) => (
                    <div key={label}><span>{label}</span><strong dir="ltr">{value}</strong></div>
                  ))}
                </div>
              </section>

              <section className="analysis-pdf-section">
                <h3>תחזית שווי הנכס</h3>
                <p className="analysis-pdf-growth-note">אחוז עליית ערך שנתי: {annualGrowthRate}%</p>
                <div className="analysis-pdf-grid analysis-pdf-growth-grid">
                  {[0, 5, 10, 15].map(year => (
                    <div key={year}>
                      <span>{year === 0 ? 'היום' : `שנה ${year}`}</span>
                      <strong dir="ltr">
                        {formatCurrency(projectPropertyValue(metrics.purchasePrice, annualGrowthRate, year))}
                      </strong>
                    </div>
                  ))}
                </div>
              </section>

              {pdfSections.baselineProfit && (
              <section className="analysis-pdf-section">
                <h3>רווח לאחר החזקה בנכס</h3>
                <p className="analysis-pdf-growth-note">
                  החישוב כולל עליית ערך שנתית של {annualGrowthRate}%,
                  תזרים שכירות והוצאות קבועים, ובניכוי יתרת המשכנתה בסוף התקופה.
                </p>
                {[5, 10, 20, 25, 30].filter(years => pdfHoldingYears[years]).map(years => {
                  const projected = calculateProjectedInvestment(
                    metrics,
                    annualGrowthRate,
                    years
                  )
                  const investedEquity = Number(metrics.equity) || 0
                  const profitPercent = investedEquity > 0
                    ? (projected.netProfit / investedEquity) * 100
                    : null

                  return (
                    <div className="analysis-pdf-projection" key={years}>
                      <h4>{years} שנים</h4>
                      <div className="analysis-pdf-grid">
                        {[
                          ['רווח לאחר החזקה', formatCurrency(projected.netProfit)],
                          ['תשואה על ההון המושקע', profitPercent === null ? '—' : `${profitPercent.toFixed(1)}%`],
                          ['שווי הנכס הצפוי', formatCurrency(projected.projectedPropertyValue)],
                          ['עליית / ירידת ערך הנכס', formatCurrency(projected.propertyValueChange)],
                          ['רווח / הפסד מתזרים השכירות', formatCurrency(projected.cumulativeCashFlow)],
                          ['יתרת המשכנתה בסוף התקופה', formatCurrency(projected.remainingMortgageBalance)],
                          ['הון עצמי שהושקע', formatCurrency(projected.equity)],
                        ].map(([label, value]) => (
                          <div key={label}><span>{label}</span><strong dir="ltr">{value}</strong></div>
                        ))}
                      </div>
                    </div>
                  )
                })}
              </section>
              )}

              {scenarioMetrics && hasScenarioChange && pdfSections.scenario && (
                <>
                  <section className="analysis-pdf-section">
                    <h3>בדיקת תרחיש</h3>
                    <p className="analysis-pdf-growth-note">
                      שינוי בריבית: {scenarioRateChange > 0 ? '+' : ''}{scenarioRateChange}% ·
                      {' '}שינוי בהון העצמי: {cappedAdditionalEquity > 0 ? '+' : ''}{formatCurrency(cappedAdditionalEquity)} ·
                      {' '}חודשים ללא שוכר: {scenarioVacantMonths} ·
                      {' '}ירידת ערך הנכס: {scenarioDepreciationPercent}%
                    </p>
                    <div className="analysis-pdf-grid">
                      {[
                        ['ריבית סופית', `${scenarioInterestRate}%`],
                        ['הון עצמי סופי', formatCurrency(baseEquity + cappedAdditionalEquity)],
                        ['שכירות לתרחיש', formatCurrency(scenarioMetrics.monthlyRent)],
                        ['תזרים חודשי · בסיס', formatCurrency(metrics.monthlyCashFlow)],
                        ['תזרים חודשי · תרחיש', formatCurrency(scenarioMetrics.monthlyCashFlow)],
                        ['שינוי בתזרים', `${scenarioMetrics.monthlyCashFlow - metrics.monthlyCashFlow >= 0 ? '+' : ''}${formatCurrency(scenarioMetrics.monthlyCashFlow - metrics.monthlyCashFlow)}`],
                        ['ציון בתרחיש', `${calculateInvestmentScore(scenarioMetrics)}/100`],
                        ['ערך הנכס בתרחיש', formatCurrency(scenarioMetrics.marketValue)],
                      ].map(([label, value]) => (
                        <div key={label}><span>{label}</span><strong dir="ltr">{value}</strong></div>
                      ))}
                    </div>
                  </section>

                  {pdfSections.scenarioProfit && (
                  <section className="analysis-pdf-section">
                    <h3>רווח לאחר החזקה בנכס · תרחיש</h3>
                    <p className="analysis-pdf-growth-note">
                      החישוב לפי הנתונים המעודכנים בתרחיש, עם עליית ערך שנתית של {annualGrowthRate}%.
                    </p>
                    {[5, 10, 20, 25, 30].filter(years => pdfScenarioHoldingYears[years]).map(years => {
                      const projected = calculateProjectedInvestment(
                        scenarioMetrics,
                        annualGrowthRate,
                        years
                      )
                      const investedEquity = Number(scenarioMetrics.equity) || 0
                      const profitPercent = investedEquity > 0
                        ? (projected.netProfit / investedEquity) * 100
                        : null

                      return (
                        <div className="analysis-pdf-projection" key={years}>
                          <h4>{years} שנים</h4>
                          <div className="analysis-pdf-grid">
                            {[
                              ['רווח לאחר החזקה', formatCurrency(projected.netProfit)],
                              ['תשואה על ההון המושקע', profitPercent === null ? '—' : `${profitPercent.toFixed(1)}%`],
                              ['שווי הנכס הצפוי', formatCurrency(projected.projectedPropertyValue)],
                              ['עליית / ירידת ערך הנכס', formatCurrency(projected.propertyValueChange)],
                              ['רווח / הפסד מתזרים השכירות', formatCurrency(projected.cumulativeCashFlow)],
                              ['יתרת המשכנתה בסוף התקופה', formatCurrency(projected.remainingMortgageBalance)],
                              ['הון עצמי שהושקע', formatCurrency(projected.equity)],
                            ].map(([label, value]) => (
                              <div key={label}><span>{label}</span><strong dir="ltr">{value}</strong></div>
                            ))}
                          </div>
                        </div>
                      )
                    })}
                  </section>
                  )}
                </>
              )}

              <footer className="analysis-pdf-preview-footer">
                החישובים להמחשה בלבד ואינם כוללים מסים, עלויות רכישה או הבטחת תשואה.
              </footer>
            </div>

            {exportNotice}

            <div className="analysis-pdf-dialog-footer">
              <button type="button" className="analysis-pdf-cancel" onClick={() => setPreviewOpen(false)} disabled={exportingPdf}>
                ביטול
              </button>
              <button type="button" className="analysis-pdf-save" onClick={exportPdf} disabled={exportingPdf}>
                {exportingPdf
                  ? <Loader2 className="animate-spin" size={18} aria-hidden="true" />
                  : <Download size={18} aria-hidden="true" />}
                <span>{exportingPdf ? 'מייצא PDF…' : 'הורדת PDF'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {((history.openFailed && !openFailedClosed) || history.failed) && (
        <div className="analysis-page-notices">
          {history.openFailed && !openFailedClosed && (
            <Notice tone="error" role="alert" onClose={() => setOpenFailedClosed(true)}>
              לא מצאנו את הניתוח שביקשתם. ייתכן שהוא נמחק מהיסטוריית ניתוחים.
            </Notice>
          )}
          {history.failed && (
            <Notice tone="error" role="alert" onRetry={onRetryHistory}>
              לא הצלחנו לטעון את היסטוריית ניתוחים. ניתוחים חדשים עדיין יישמרו בה.
            </Notice>
          )}
        </div>
      )}

      <div className={`analysis-layout${selectedProperty ? '' : ' is-empty'}`}>
        <div
          className="analysis-col-in"
          onBlur={saveNow}
          onKeyDown={event => {
            if (event.key === 'Enter') saveNow()
          }}
        >
          <PropertySelector
            properties={savedProperties}
            selectedProperty={selectedProperty ?? null}
            onSelect={selectProperty}
            onAddFromLink={addPropertyFromLink}
            isSaved={isSaved}
            isPending={isPending}
            onToggleSaved={toggleSaved}
            emptyLine={emptyLine}
            pickerInvalid={!selectedProperty && loadFailed}
            propertyNotice={propertyNotice}
          />

          {selectedProperty ? (
            <InvestmentForm
              key={selectedProperty._id}
              values={values}
              onChange={updateInput}
              rent={{
                source: inputs.rentSource,
                estimate: values.rentEstimate,
                searching: rentSearching,
                // A plot has no estimate: the field stays empty until typed
                land: isLand(selectedProperty),
              }}
              interestRate={inputs.interestRate}
              mortgageYears={inputs.mortgageYears}
              equityLocked
              saveMessage={saveMessage}
            />
          ) : <EmptyDeal />}

          <div className="analysis-actions">
            <button
              type="button"
              className="btn analysis-export-button"
              onClick={openPdfPreview}
              disabled={!selectedProperty || !ready || exportingPdf}
            >
              <span>ייצוא ל-PDF</span>
            </button>
            {!previewOpen && exportNotice}
          </div>
        </div>

        {selectedProperty ? (
          <div className="analysis-col-out">
            {ready ? <InvestmentMetrics metrics={metrics} /> : (
              <Notice tone="info" role="status" className="analysis-inline-notice">
                {!purchasePriceValid
                  ? 'הזינו מחיר רכישה תקין כדי להציג את החישובים והניתוחים.'
                  : 'בדקו את נתוני העסקה. ההון העצמי לעסקה לא יכול לעלות על מחיר הרכישה.'}
              </Notice>
            )}

            {ready && (
              <>
                <GrowthProjection
                  purchasePrice={metrics.purchasePrice}
                  annualGrowthRate={annualGrowthRate}
                  onAnnualGrowthRateChange={setAnnualGrowthRate}
                  metrics={metrics}
                />
                <InvestmentScore metrics={metrics} />
              </>
            )}

            {purchasePriceValid && (
              <ScenarioChecker
                inputs={values}
                disabled={!ready}
                rateChange={scenarioRateChange}
                onRateChange={setScenarioRateChange}
                additionalEquity={scenarioAdditionalEquity}
                onAdditionalEquity={setScenarioAdditionalEquity}
                vacantMonths={scenarioVacantMonths}
                onVacantMonths={setScenarioVacantMonths}
                depreciationPercent={scenarioDepreciationPercent}
                onDepreciationPercent={setScenarioDepreciationPercent}
              />
            )}
          </div>
        ) : <EmptyResults />}
      </div>
    </section>
  )
}
