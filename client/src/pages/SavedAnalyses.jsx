import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Loader2 } from 'lucide-react'
import SavedAnalysisFilters from '../components/saved/SavedAnalysisFilters'
import SavedAnalysisTable from '../components/saved/SavedAnalysisTable'
import AnalysisDetailsDialog from '../components/saved/AnalysisDetailsDialog'
import DeleteAnalysisDialog from '../components/saved/DeleteAnalysisDialog'
import SavedEmptyState from '../components/saved/SavedEmptyState'
import { getApiErrorMessage } from '../services/api'
import { deleteAnalysis, listAnalyses } from '../services/analysisApi'
import { analysisLocation, analysisTitle } from '../utils/analysisDisplay'
import '../styles/saved.css'

export default function SavedAnalyses() {
  const navigate = useNavigate()
  const [analyses, setAnalyses] = useState([])
  const [status, setStatus] = useState('loading')
  const [pageError, setPageError] = useState('')
  const [searchQuery, setSearchQuery] = useState('')
  const [riskFilter, setRiskFilter] = useState('all')
  const [sortBy, setSortBy] = useState('date')
  const [selectedDetails, setSelectedDetails] = useState(null)
  const [selectedForDelete, setSelectedForDelete] = useState(null)
  const [isDeleting, setIsDeleting] = useState(false)

  useEffect(() => {
    let active = true

    listAnalyses()
      .then((items) => {
        if (!active) return
        setAnalyses(items)
        setStatus('ready')
      })
      .catch((err) => {
        if (!active) return
        setPageError(getApiErrorMessage(err))
        setStatus('error')
      })

    return () => {
      active = false
    }
  }, [])

  const hasActiveFilters =
    searchQuery.trim().length > 0 || riskFilter !== 'all' || sortBy !== 'date'
  const hasSearchQuery = searchQuery.trim().length > 0

  function normalizeSearchText(value) {
    return String(value || '')
      .toLowerCase()
      .replace(/[^\u0590-\u05ff0-9a-z]+/gi, ' ')
      .replace(/\s+/g, ' ')
      .trim()
  }

  function normalizeSearchTokens(value) {
    const stopWords = new Set([
      'דירה',
      'דירת',
      'דירות',
      'נכס',
      'נכסים',
      'של',
    ])

    return normalizeSearchText(value)
      .split(' ')
      .filter(Boolean)
      .map((token) => {
        if (token.startsWith('בב') && token.length > 2) return token.slice(1)
        if (token.startsWith('לב') && token.length > 2) return token.slice(1)
        if (token.startsWith('מב') && token.length > 2) return token.slice(1)
        if (token.startsWith('ה') && token.length > 3) return token.slice(1)
        return token
      })
      .filter((token) => !stopWords.has(token))
  }

  const filteredAnalyses = useMemo(() => {
    const queryTokens = normalizeSearchTokens(searchQuery)

    const matches = analyses.filter((item) => {
      const matchesRisk =
        riskFilter === 'all' || item.results?.riskLevel === riskFilter

      if (!matchesRisk) return false
      if (queryTokens.length === 0) return true

      const searchableText = [
        analysisTitle(item),
        analysisLocation(item),
        item.propertySnapshot?.title,
        item.propertySnapshot?.adId,
        item._id,
      ]
        .filter(Boolean)
        .join(' ')

      const searchableNormalized = normalizeSearchText(searchableText)
      const searchableTokens = normalizeSearchTokens(searchableText)

      return queryTokens.every((token) =>
        searchableNormalized.includes(token) ||
        searchableTokens.some((candidate) =>
          candidate.includes(token) || token.includes(candidate)
        )
      )
    })

    return [...matches].sort((a, b) => {
      if (sortBy === 'yield') {
        return (b.results?.grossYield ?? -Infinity) - (a.results?.grossYield ?? -Infinity)
      }
      if (sortBy === 'cashFlow') {
        return (b.results?.monthlyCashFlow ?? -Infinity) - (a.results?.monthlyCashFlow ?? -Infinity)
      }
      const dateA = new Date(a.updatedAt || a.createdAt || 0).getTime()
      const dateB = new Date(b.updatedAt || b.createdAt || 0).getTime()
      return dateB - dateA
    })
  }, [analyses, searchQuery, riskFilter, sortBy])

  const averageYield = useMemo(() => {
    if (analyses.length === 0) return '0.00%'
    const sum = analyses.reduce((acc, item) => acc + (item.results?.grossYield || 0), 0)
    return `${(sum / analyses.length).toFixed(2)}%`
  }, [analyses])

  const totalCashFlow = useMemo(() => {
    return analyses.reduce((acc, item) => acc + (item.results?.monthlyCashFlow || 0), 0)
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
    if (isDeleting) return

    setIsDeleting(true)
    setSelectedForDelete(null)
    setPageError('')

    try {
      await deleteAnalysis(analysisId)
      setAnalyses((prev) => prev.filter((item) => item._id !== analysisId))
    } catch (err) {
      if (err.response?.status === 404) {
        setAnalyses((prev) => prev.filter((item) => item._id !== analysisId))
      } else {
        setPageError(getApiErrorMessage(err))
      }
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
            היסטוריית ניתוחים
          </h1>
        </div>

        <button
          type="button"
          className="saved-btn saved-btn--primary btn"
          onClick={handleNewAnalysis}
        >
          לניתוח השקעה
        </button>
      </header>

      <div className="saved-summary-grid">
        <div className="saved-summary-card">
          {hasSearchQuery ? (
            <div className="saved-summary-card__text" dir="rtl">
              <span className="saved-num">{filteredAnalyses.length}</span>
              {' מתוך '}
              <span className="saved-num">{analyses.length}</span>
              {' ניתוחים'}
            </div>
          ) : (
            <div className="saved-summary-card__text" dir="rtl">
              <span className="saved-num">{analyses.length}</span>
              {' ניתוחים בהיסטוריה'}
            </div>
          )}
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

      {pageError && (
        <p className="saved-page-error" role="alert">
          {pageError}
        </p>
      )}

      {status === 'loading' ? (
        <div className="saved-loading" role="status">
          <Loader2 className="animate-spin" size={28} aria-hidden="true" />
          <span>טוענים את הניתוחים…</span>
        </div>
      ) : status === 'error' ? null : filteredAnalyses.length > 0 ? (
        <SavedAnalysisTable
          analyses={filteredAnalyses}
          onViewDetails={(item) => setSelectedDetails(item)}
          onOpenFullAnalysis={handleOpenFullAnalysis}
          onRequestDelete={(item) => setSelectedForDelete(item)}
        />
      ) : (
        <SavedEmptyState
          hasActiveFilters={hasActiveFilters}
          hasSearchQuery={hasSearchQuery}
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
        onCancel={() => setSelectedForDelete(null)}
        onConfirm={handleConfirmDelete}
      />
    </section>
  )
}
