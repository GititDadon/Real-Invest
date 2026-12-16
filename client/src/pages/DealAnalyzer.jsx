import { useMemo, useState } from 'react'
import { Bookmark, BookmarkCheck, Calculator, Info } from 'lucide-react'
import PropertySelector from '../components/analysis/PropertySelector'
import InvestmentForm from '../components/analysis/InvestmentForm'
import MortgageCalculator from '../components/analysis/MortgageCalculator'
import InvestmentMetrics from '../components/analysis/InvestmentMetrics'
import CashFlowChart from '../components/charts/CashFlowChart'
import GrowthProjection from '../components/analysis/GrowthProjection'
import InvestmentScore from '../components/analysis/InvestmentScore'
import { mockProperties } from '../data/mockProperties'
import { mockUser } from '../data/mockUser'
import { saveAnalysis } from '../services/analysisApi'
import {
  calculateInvestment,
} from '../utils/investmentCalculations'
import '../styles/analysis.css'

const investorBudget = mockUser.investorProfile.budget
const defaultProperty = mockProperties.reduce((nearest, property) => (
  Math.abs(property.price - investorBudget) <
    Math.abs(nearest.price - investorBudget)
    ? property
    : nearest
), mockProperties[0])

const initialInputs = {
  purchasePrice: defaultProperty?.price || 0,
  equity: Math.min(
    mockUser.investorProfile.equity,
    defaultProperty?.price || 0
  ),
  monthlyRent: 5200,
  monthlyExpenses: 450,
  interestRate: 4.5,
  mortgageYears: 25,
}

export default function DealAnalyzer() {
  const [selectedPropertyId, setSelectedPropertyId] = useState(
    defaultProperty?._id || ''
  )
  const [inputs, setInputs] = useState(initialInputs)
  const [savedMessage, setSavedMessage] = useState('')
  const [saveError, setSaveError] = useState('')

  const selectedProperty = mockProperties.find(
    property => property._id === selectedPropertyId
  )
  const metrics = useMemo(
    () => calculateInvestment(inputs),
    [inputs]
  )

  function updateInput(key, value) {
    setInputs(current => ({ ...current, [key]: value }))
    setSavedMessage('')
    setSaveError('')
  }

  function selectProperty(property) {
    setSelectedPropertyId(property._id)
    updateInput('purchasePrice', property.price)
  }

  function handleSave() {
    setSavedMessage('')
    setSaveError('')

    try {
      saveAnalysis({
        propertyId: selectedProperty?._id || null,
        propertyTitle: selectedProperty?.title || 'ניתוח ידני',
        inputs,
        metrics,
      })
      setSavedMessage('הניתוח נשמר במכשיר הזה בלבד.')
    } catch (error) {
      setSaveError(
        error instanceof Error
          ? `לא ניתן לשמור את הניתוח: ${error.message}`
          : 'לא ניתן לשמור את הניתוח בדפדפן.'
      )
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
          <p>קבלו החלטות על בסיס נתונים, לא תחושות.</p>
        </div>
        <button
          className="analysis-save-button"
          type="button"
          onClick={handleSave}
          aria-label="שמירת הניתוח במכשיר"
        >
          {savedMessage
            ? <BookmarkCheck size={19} aria-hidden="true" />
            : <Bookmark size={19} aria-hidden="true" />}
          <span>{savedMessage ? 'נשמר מקומית' : 'שמירת ניתוח'}</span>
        </button>
      </header>

      {savedMessage && (
        <p className="analysis-feedback is-success" role="status">
          {savedMessage}
        </p>
      )}
      {saveError && (
        <p className="analysis-feedback is-error" role="alert">
          {saveError}
        </p>
      )}

      {selectedProperty ? (
        <>
          <PropertySelector
            properties={mockProperties}
            selectedProperty={selectedProperty}
            purchasePrice={metrics.purchasePrice}
            onSelect={selectProperty}
          />

          <InvestmentMetrics metrics={metrics} />

          <div className="analysis-two-column">
            <InvestmentForm values={inputs} onChange={updateInput} />
            <MortgageCalculator
              interestRate={inputs.interestRate}
              mortgageYears={inputs.mortgageYears}
              loanAmount={metrics.loanAmount}
              onChange={updateInput}
            />
          </div>

          <div className="analysis-two-column">
            <CashFlowChart metrics={metrics} />
            <InvestmentScore metrics={metrics} />
          </div>

          <GrowthProjection purchasePrice={metrics.purchasePrice} />

          <p className="analysis-disclaimer">
            <Info size={15} aria-hidden="true" />
            החישובים להמחשה בלבד, ללא מסים ועלויות רכישה. התחזית אינה הבטחת
            תשואה.
          </p>
        </>
      ) : (
        <section className="analysis-empty-state" role="status">
          <h2>לא נמצאו נכסים לניתוח</h2>
          <p>בדקו שקובץ הנתונים המקומי כולל נכסים למכירה עם מחיר תקין.</p>
        </section>
      )}
    </section>
  )
}
