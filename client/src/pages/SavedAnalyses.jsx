import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Notice from '../components/common/Notice'
import SavedAnalysisFilters from '../components/saved/SavedAnalysisFilters'
import Skeleton, { SkeletonStatus } from '../components/common/Skeleton'
import SavedAnalysisCard, { SavedAnalysisCardSkeleton } from '../components/saved/SavedAnalysisCard'
import DeleteAnalysisDialog from '../components/saved/DeleteAnalysisDialog'
import SavedEmptyState from '../components/saved/SavedEmptyState'
import useCityRegions from '../hooks/useCityRegions'
import useRevealOnScroll from '../hooks/useRevealOnScroll'
import { getApiErrorMessage } from '../services/api'
import { deleteAnalysis, listAnalyses } from '../services/analysisApi'
import { analysisCity, analysisCityMenu, analysisTime } from '../utils/analysisDisplay'
import '../styles/saved.css'

// Loading cards while the list loads: two rows on a wide screen
const SKELETON_CARDS = 6

// The line under the title: how many cards are shown
function countLine(count) {
  if (count === 0) return 'אין ניתוחים להצגה.'
  // One: "ניתוח אחד" (in Hebrew the number comes after the noun)
  if (count === 1) return 'ניתוח אחד, מוכן לפתיחה.'
  return `${count} ניתוחים, מוכנים לפתיחה.`
}

export default function SavedAnalyses() {
  const navigate = useNavigate()
  const pageRef = useRef(null)
  const [analyses, setAnalyses] = useState([])
  const [status, setStatus] = useState('loading')
  const [loadError, setLoadError] = useState('')
  const [deleteError, setDeleteError] = useState('')
  const [selectedCity, setSelectedCity] = useState('')
  const [sortBy, setSortBy] = useState('date')
  const [selectedForDelete, setSelectedForDelete] = useState(null)
  const [isDeleting, setIsDeleting] = useState(false)

  // Every locality by district, for the city menu (as on the property pool)
  const cityRegions = useCityRegions()

  // Bumped by the refresh icon, to load the list again
  const [loadCount, setLoadCount] = useState(0)

  // Coming from another page, the page opens at its top
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [])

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
        setLoadError(getApiErrorMessage(err))
        setStatus('error')
      })

    return () => {
      active = false
    }
  }, [loadCount])

  function handleRetry() {
    setStatus('loading')
    setLoadError('')
    setLoadCount((count) => count + 1)
  }

  // Only the cities that have analyses, by district, with their counts
  const cityItems = useMemo(
    () => analysisCityMenu(analyses, cityRegions),
    [analyses, cityRegions],
  )

  // A chosen city whose last analysis was deleted is no longer a choice
  const city = analyses.some((item) => analysisCity(item) === selectedCity)
    ? selectedCity
    : ''

  const hasActiveFilters = city !== '' || sortBy !== 'date'

  const filteredAnalyses = useMemo(() => {
    const matches = city
      ? analyses.filter((item) => analysisCity(item) === city)
      : analyses

    return [...matches].sort((a, b) => {
      if (sortBy === 'score') {
        return (b.results?.score ?? -Infinity) - (a.results?.score ?? -Infinity)
      }
      if (sortBy === 'yield') {
        return (b.results?.grossYield ?? -Infinity) - (a.results?.grossYield ?? -Infinity)
      }
      // Opened (or changed) last first, as the server lists them
      return (analysisTime(b) || 0) - (analysisTime(a) || 0)
    })
  }, [analyses, city, sortBy])

  // Each part fades in as it scrolls into view, as on the Compare page; a
  // card shown for the first time (another city, a new order) too
  useRevealOnScroll(
    pageRef,
    `${status}|${filteredAnalyses.map((item) => item._id).join('|')}`,
  )

  function handleResetFilters() {
    setSelectedCity('')
    setSortBy('date')
  }

  function handleOpenFullAnalysis(item) {
    navigate(`/analysis?analysisId=${encodeURIComponent(item._id)}`)
  }

  async function handleConfirmDelete(analysisId) {
    if (isDeleting) return

    setIsDeleting(true)
    setSelectedForDelete(null)
    setDeleteError('')

    try {
      await deleteAnalysis(analysisId)
      setAnalyses((prev) => prev.filter((item) => item._id !== analysisId))
    } catch (err) {
      if (err.response?.status === 404) {
        setAnalyses((prev) => prev.filter((item) => item._id !== analysisId))
      } else {
        setDeleteError(getApiErrorMessage(err))
      }
    } finally {
      setIsDeleting(false)
    }
  }

  if (status === 'loading') return <SavedAnalysesSkeleton />

  return (
    <section
      className="saved-analyses-page"
      ref={pageRef}
      aria-labelledby="saved-analyses-heading"
    >
      <header className="saved-page-header" data-reveal>
        <h1 id="saved-analyses-heading">היסטוריית ניתוחים</h1>
        {/* With no analyses at all the green box says so: no count line */}
        <p role="status">
          {status === 'ready' && analyses.length > 0
            ? countLine(filteredAnalyses.length)
            : ''}
        </p>
      </header>

      {status === 'ready' && analyses.length > 0 && (
        <SavedAnalysisFilters
          data-reveal
          city={city}
          cityItems={cityItems}
          onCityChange={setSelectedCity}
          sortBy={sortBy}
          onSortChange={setSortBy}
          onReset={handleResetFilters}
          hasActiveFilters={hasActiveFilters}
        />
      )}

      {deleteError && (
        <Notice
          tone="error"
          role="alert"
          className="saved-notice"
          onClose={() => setDeleteError('')}
        >
          {deleteError}
        </Notice>
      )}

      {status === 'error' ? (
        <Notice tone="error" role="alert" className="saved-notice" onRetry={handleRetry}>
          {loadError}
        </Notice>
      ) : filteredAnalyses.length > 0 ? (
        <div className="saved-grid">
          {filteredAnalyses.map((item, index) => (
            <SavedAnalysisCard
              key={item._id}
              analysis={item}
              revealIndex={index}
              onOpenFullAnalysis={handleOpenFullAnalysis}
              onRequestDelete={setSelectedForDelete}
            />
          ))}
        </div>
      ) : (
        <SavedEmptyState
          hasCityFilter={city !== ''}
          onResetFilters={handleResetFilters}
        />
      )}

      <DeleteAnalysisDialog
        analysis={selectedForDelete}
        isDeleting={isDeleting}
        onCancel={() => setSelectedForDelete(null)}
        onConfirm={handleConfirmDelete}
      />
    </section>
  )
}

/**
 * The page while the analyses load: the title as it is, grey bars in place
 * of the count line and the filter bar, and loading cards. Screen readers
 * hear that the analyses are loading.
 */
function SavedAnalysesSkeleton() {
  return (
    <section className="saved-analyses-page" aria-busy="true">
      <SkeletonStatus>טוענים את הניתוחים…</SkeletonStatus>
      <header className="saved-page-header">
        <h1>ניתוחים שמורים</h1>
        <Skeleton width={180} height={15} />
      </header>

      <div className="saved-filters" aria-hidden="true">
        <Skeleton className="saved-city-select" height={48} radius={12} />
        <Skeleton width={250} height={48} radius={12} />
      </div>

      <div className="saved-grid">
        {Array.from({ length: SKELETON_CARDS }, (_, index) => (
          <SavedAnalysisCardSkeleton key={index} />
        ))}
      </div>
    </section>
  )
}
