import { deleteAnalysis } from '../services/analysisApi'
import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { mockAnalyses } from '../data/mockAnalyses'
import { mockProperties } from '../data/mockProperties'
import SavedAnalysisFilters from '../components/saved/SavedAnalysisFilters'
import SavedAnalysisTable from '../components/saved/SavedAnalysisTable'
import AnalysisDetailsDialog from '../components/saved/AnalysisDetailsDialog'
import DeleteAnalysisDialog from '../components/saved/DeleteAnalysisDialog'
import SavedEmptyState from '../components/saved/SavedEmptyState'
import '../styles/saved.css'

function buildEnrichedAnalyses(analysesList, propertiesList) {
  const propertyMap = new Map(
    (propertiesList || []).map((prop) => [prop._id, prop])
  )

  return (analysesList || []).map((item) => {
    const prop = propertyMap.get(item.propertyId)
    const propertyTitle = prop
      ? `דירת ${prop.rooms} חדרים — ${prop.city}${prop.neighborhood ? `, ${prop.neighborhood}` : ''}`
      : `נכס ${item.propertyId}`

    const propertyLocation = prop
      ? `${prop.city}${prop.neighborhood ? `, ${prop.neighborhood}` : ''}${prop.address ? ` · ${prop.address}` : ''}`
      : '—'

    return {
      ...item,
      city: prop?.city || '',
      propertyTitle,
      propertyLocation,
    }
  })
}

export default function SavedAnalyses() {
  const navigate = useNavigate()

  const [analyses, setAnalyses] = useState(() =>
    buildEnrichedAnalyses(mockAnalyses, mockProperties)
  )
  const [searchQuery, setSearchQuery] = useState('')
  const [riskFilter, setRiskFilter] = useState('all')
  const [sortBy, setSortBy] = useState('date')
  const [selectedDetails, setSelectedDetails] = useState(null)
  const [selectedForDelete, setSelectedForDelete] = useState(null)
  const [isDeleting, setIsDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState('')

  const hasActiveFilters =
    searchQuery.trim().length > 0 || riskFilter !== 'all' || sortBy !== 'date'

  const filteredAnalyses = useMemo(() => {
    const normalizedQuery = searchQuery.trim().toLowerCase()

    const matches = analyses.filter((item) => {
      const matchesRisk =
        riskFilter === 'all' || item.riskLevel === riskFilter

      if (!matchesRisk) return false
      if (!normalizedQuery) return true

      const searchableText = [
        item.propertyTitle,
        item.propertyLocation,
        item.city,
        item._id,
        item.propertyId,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()

      return searchableText.includes(normalizedQuery)
    })

    const sorted = [...matches].sort((a, b) => {
      if (sortBy === 'yield') {
        return (b.grossYield ?? -Infinity) - (a.grossYield ?? -Infinity)
      }
      if (sortBy === 'cashFlow') {
        return (b.monthlyCashFlow ?? -Infinity) - (a.monthlyCashFlow ?? -Infinity)
      }
      const dateA = new Date(a.createdAt || 0).getTime()
      const dateB = new Date(b.createdAt || 0).getTime()
      return dateB - dateA
    })

    return sorted
  }, [analyses, searchQuery, riskFilter, sortBy])

  const averageYield = useMemo(() => {
    if (analyses.length === 0) return '0.00%'
    const sum = analyses.reduce((acc, item) => acc + (item.grossYield || 0), 0)
    return `${(sum / analyses.length).toFixed(2)}%`
  }, [analyses])

  const totalCashFlow = useMemo(() => {
    return analyses.reduce((acc, item) => acc + (item.monthlyCashFlow || 0), 0)
  }, [analyses])

  function handleResetFilters() {
    setSearchQuery('')
    setRiskFilter('all')
    setSortBy('date')
  }

  function handleOpenFullAnalysis(item) {
    setSelectedDetails(null)
    navigate(`/analysis?analysisId=${encodeURIComponent(item._id)}`)
  }

  function handleNewAnalysis() {
    navigate('/analysis')
  }

  async function handleConfirmDelete(analysisId) {
    if (!analysisId || isDeleting) return

    setIsDeleting(true)
    setDeleteError('')

    try {
      await deleteAnalysis(analysisId)
      setAnalyses((prev) =>
        prev.filter((item) => (item._id || item.id) !== analysisId)
      )
      setSelectedForDelete(null)
    } catch (err) {
      setDeleteError(err?.message || 'שגיאה במחיקת הניתוח')
    } finally {
      setIsDeleting(false)
    }
  }

  return (
    <section
      className="saved-analyses-page animate-fade-in"
      aria-labelledby="saved-analyses-heading"
    >
      <header className="saved-header">
        <div>
          <h1 id="saved-analyses-heading" className="saved-header__title">
            ניתוחים שמורים
          </h1>
          <p className="saved-header__subtitle">
            צפייה, השוואה וניהול של ניתוחי ההשקעה השמורים שלך
          </p>
        </div>

        <button
          type="button"
          className="saved-btn saved-btn--primary btn"
          onClick={handleNewAnalysis}
        >
          ניתוח חדש
        </button>
      </header>

      <div className="saved-summary-grid">
        <div className="saved-summary-card">
          <div className="saved-summary-card__label">ניתוחים שמורים</div>
          <div className="saved-summary-card__value saved-num">
            {analyses.length}
          </div>
        </div>

        <div className="saved-summary-card">
          <div className="saved-summary-card__label">תשואה ברוטו ממוצעת</div>
          <div className="saved-summary-card__value saved-num">
            {averageYield}
          </div>
        </div>

        <div className="saved-summary-card">
          <div className="saved-summary-card__label">תזרים חודשי מצרפי</div>
          <div
            className={`saved-summary-card__value saved-num ${
              totalCashFlow >= 0
                ? 'saved-cashflow--positive'
                : 'saved-cashflow--negative'
            }`}
          >
            {totalCashFlow.toLocaleString('he-IL')} ₪
          </div>
        </div>
      </div>

      <SavedAnalysisFilters
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        riskFilter={riskFilter}
        onRiskFilterChange={setRiskFilter}
        sortBy={sortBy}
        onSortChange={setSortBy}
        onReset={handleResetFilters}
        hasActiveFilters={hasActiveFilters}
      />

      {deleteError && (
        <p className="saved-error" role="alert">
          {deleteError}
        </p>
      )}

      {filteredAnalyses.length > 0 ? (
        <SavedAnalysisTable
          analyses={filteredAnalyses}
          onViewDetails={(item) => setSelectedDetails(item)}
          onOpenFullAnalysis={handleOpenFullAnalysis}
          onRequestDelete={(item) => {
            setDeleteError('')
            setSelectedForDelete(item)
          }}
        />
      ) : (
        <SavedEmptyState
          hasActiveFilters={hasActiveFilters}
          onResetFilters={handleResetFilters}
          onNewAnalysis={handleNewAnalysis}
        />
      )}

      <AnalysisDetailsDialog
        analysis={selectedDetails}
        onClose={() => setSelectedDetails(null)}
        onOpenFullAnalysis={handleOpenFullAnalysis}
      />

      <DeleteAnalysisDialog
        analysis={selectedForDelete}
        isDeleting={isDeleting}
        onCancel={() => {
          if (!isDeleting) {
            setDeleteError('')
            setSelectedForDelete(null)
          }
        }}
        onConfirm={handleConfirmDelete}
      />
    </section>
  )
}