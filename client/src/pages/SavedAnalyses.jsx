import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { deleteAnalysis, getSavedAnalyses } from '../services/analysisApi'
import SavedAnalysisFilters from '../components/saved/SavedAnalysisFilters'
import SavedAnalysisTable from '../components/saved/SavedAnalysisTable'
import DeleteAnalysisDialog from '../components/saved/DeleteAnalysisDialog'
import SavedEmptyState from '../components/saved/SavedEmptyState'
import '../styles/saved.css'

function buildEnrichedAnalyses(analysesList, propertiesList = []) {
  const propertyMap = new Map(
    (propertiesList || []).flatMap((prop) => {
      const keys = [prop?._id, prop?.id].filter(Boolean)
      return keys.map((key) => [String(key), prop])
    })
  )

  return (analysesList || []).map((item) => {
    const rawPropertyId = item?.propertyId ?? item?.property_id ?? ''
    const prop = propertyMap.get(String(rawPropertyId)) || item?.property

    const propertyTitle =
      prop?.title ||
      prop?.name ||
      item?.propertyTitle ||
      `נכס ${rawPropertyId || item?._id || ''}`.trim()

    const propertyLocation = prop
      ? `${prop.city || ''}${prop.neighborhood ? `, ${prop.neighborhood}` : ''}${prop.address ? ` · ${prop.address}` : ''}` || '—'
      : item?.propertyLocation || '—'

    return {
      ...item,
      city: prop?.city || item?.city || '',
      propertyTitle,
      propertyLocation,
    }
  })
}

export default function SavedAnalyses() {
  const navigate = useNavigate()

  const [analyses, setAnalyses] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [searchQuery, setSearchQuery] = useState('')
  const [sortBy, setSortBy] = useState('date')
  const [selectedForDelete, setSelectedForDelete] = useState(null)
  const [isDeleting, setIsDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState('')

  useEffect(() => {
    let isCancelled = false

    async function loadSavedAnalyses() {
      setIsLoading(true)
      setLoadError('')

      try {
        const response = await getSavedAnalyses()
        const list = Array.isArray(response)
          ? response
          : response?.analyses || response?.data || []

        if (!isCancelled) {
          setAnalyses(buildEnrichedAnalyses(list))
        }
      } catch (err) {
        if (!isCancelled) {
          setLoadError(err?.message || 'שגיאה בטעינת היסטוריית הניתוחים')
          setAnalyses([])
        }
      } finally {
        if (!isCancelled) {
          setIsLoading(false)
        }
      }
    }

    loadSavedAnalyses()

    return () => {
      isCancelled = true
    }
  }, [])

  const trimmedQuery = searchQuery.trim()
  const hasActiveFilters = trimmedQuery.length > 0 || sortBy !== 'date'

  const filteredAnalyses = useMemo(() => {
    const normalizedQuery = trimmedQuery.toLowerCase()

    const matches = analyses.filter((item) => {
      if (!normalizedQuery) return true

      const prop = item.property || item.propertySnapshot || {}
      const searchableText = [
        item.propertyTitle,
        item.propertyName,
        item.propertyLocation,
        item.city,
        item.address,
        prop.title,
        prop.name,
        prop.city,
        prop.address,
        item.title,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()

      return searchableText.includes(normalizedQuery)
    })

    return [...matches].sort((a, b) => {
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
  }, [analyses, trimmedQuery, sortBy])

  function handleResetFilters() {
    setSearchQuery('')
    setSortBy('date')
  }

  function handleOpenFullAnalysis(item) {
    const id = item?._id || item?.id
    if (!id) return
    navigate(`/analysis?analysisId=${encodeURIComponent(id)}`)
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
      setDeleteError(err?.message || 'שגיאה במחיקת הניתוח מההיסטוריה')
    } finally {
      setIsDeleting(false)
    }
  }

  const totalCount = filteredAnalyses.length
  const baseCountText =
    totalCount === 0
      ? '0 ניתוחים בהיסטוריה'
      : totalCount === 1
        ? 'ניתוח אחד בהיסטוריה'
        : `${totalCount} ניתוחים בהיסטוריה`

  const countText = trimmedQuery
    ? `${baseCountText} עבור "${trimmedQuery}"`
    : baseCountText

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
          <p className="saved-header__subtitle">
            צפייה, השוואה וניהול של היסטוריית ניתוחי ההשקעה שלך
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

      {!isLoading && (
        <div className="saved-results-count" aria-live="polite">
          <span className="saved-results-count__pill">{countText}</span>
        </div>
      )}

      <SavedAnalysisFilters
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        sortBy={sortBy}
        onSortChange={setSortBy}
        onReset={handleResetFilters}
        hasActiveFilters={hasActiveFilters}
      />

      {(loadError || deleteError) && (
        <p className="saved-error" role="alert">
          {deleteError || loadError}
        </p>
      )}

      {isLoading ? (
        <p className="saved-loading">טוען היסטוריית ניתוחים...</p>
      ) : filteredAnalyses.length > 0 ? (
        <SavedAnalysisTable
          analyses={filteredAnalyses}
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