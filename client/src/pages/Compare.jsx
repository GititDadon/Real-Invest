import { useState } from 'react'
import { ArrowLeftRight, BarChart3 } from 'lucide-react'
import ComparisonChart from '../components/charts/ComparisonChart'
import ComparisonInsights from '../components/compare/ComparisonInsights'
import ComparisonTable from '../components/compare/ComparisonTable'
import ComparePropertyCard from '../components/compare/ComparePropertyCard'
import PropertyPicker from '../components/compare/PropertyPicker'
import { mockProperties } from '../data/mockProperties'
import { mockUser } from '../data/mockUser'
import { calculateInvestment } from '../utils/investmentCalculations'
import '../styles/compare.css'

const initialPropertyIds = mockProperties
  .slice(0, 3)
  .map(property => property._id)

const chartMetrics = [
  { key: 'grossYield', label: 'תשואה' },
  { key: 'price', label: 'מחיר' },
  { key: 'monthlyRent', label: 'שכירות' },
]

export default function Compare() {
  const [selectedIds, setSelectedIds] = useState(initialPropertyIds)
  const [monthlyInputs, setMonthlyInputs] = useState({})
  const [chartMetric, setChartMetric] = useState('grossYield')

  const properties = selectedIds
    .map(id => mockProperties.find(property => property._id === id))
    .filter(Boolean)
    .map(property => {
      const inputs = monthlyInputs[property._id] || {}
      const monthlyRent = Number(inputs.monthlyRent) || 0
      const monthlyExpenses = Number(inputs.monthlyExpenses) || 0

      return {
        ...property,
        monthlyRent,
        monthlyRentInput: inputs.monthlyRent ?? '',
        monthlyExpenses,
        monthlyExpensesInput: inputs.monthlyExpenses ?? '',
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

  function addProperty(propertyId) {
    if (
      !propertyId ||
      selectedIds.includes(propertyId) ||
      selectedIds.length >= 3
    ) {
      return
    }

    setSelectedIds(current => [...current, propertyId])
  }

  function removeProperty(propertyId) {
    setSelectedIds(current => current.filter(id => id !== propertyId))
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
    <section className="compare-page">
      <header className="compare-page-header">
        <div>
          <div className="compare-breadcrumb">
            <ArrowLeftRight size={16} aria-hidden="true" />
            סביבת המשקיע / השוואת נכסים
          </div>
          <h1>השוואת הזדמנויות השקעה</h1>
          <p>כל הנתונים החשובים, זה לצד זה.</p>
        </div>
        <span className="compare-count">
          {properties.length} מתוך 3 נכסים
        </span>
      </header>

      <PropertyPicker
        properties={mockProperties}
        selectedIds={selectedIds}
        onAdd={addProperty}
      />

      {properties.length ? (
        <>
          <section className="compare-property-grid" aria-label="נכסים להשוואה">
            {properties.map(property => (
              <ComparePropertyCard
                key={property._id}
                property={property}
                onRemove={removeProperty}
                onMonthlyInputChange={updateMonthlyInput}
              />
            ))}
          </section>

          <section className="compare-panel">
            <div className="compare-section-heading">
              <div>
                <h2>השוואה פיננסית</h2>
                <p>השוואת נתוני הנכסים וההערכות שהוזנו</p>
              </div>
              <BarChart3 size={21} aria-hidden="true" />
            </div>
            <ComparisonTable properties={properties} />
            <p className="compare-footnote">
              * תשואה תפעולית מחושבת לאחר הוצאות שוטפות בלבד, לפני מימון ומסים.
            </p>
          </section>

          <section className="compare-panel">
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
            />
          </section>

          <ComparisonInsights
            properties={properties}
            investorBudget={mockUser.investorProfile.budget}
          />
        </>
      ) : (
        <section className="compare-empty-state" role="status">
          <h2>בחרו נכסים להשוואה</h2>
          <p>הוסיפו נכס מהרשימה כדי להתחיל להשוות.</p>
        </section>
      )}

      <p className="compare-disclaimer">
        הנתונים מבוססים על קובץ הנכסים המקומי. הערכות שכירות והוצאות לא נכללות
        במקור ויש להזין אותן באופן עצמאי.
      </p>
    </section>
  )
}
