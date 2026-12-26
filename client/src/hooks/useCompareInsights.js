import { useCallback, useEffect, useState } from 'react'
import { getCompareInsights } from '../services/compareInsightsApi'
import {
  insightsPayload,
  MIN_INSIGHT_PROPERTIES,
} from '../utils/compareInsightsPayload'

// Asks only after the data stops changing for this long (typing)
const WAIT_MS = 1000
// Answers kept for this visit, so going back to earlier values is instant
const MAX_KEPT = 30

/**
 * AI insights for the properties in the comparison. They follow the data by
 * themselves: every change shows the loading again and asks once typing stops.
 * Waits while rent estimates are still being looked up, so it asks only once.
 * Returns { status: 'idle' | 'loading' | 'ready' | 'error', insights, refresh }.
 */
export default function useCompareInsights(properties) {
  const key = properties.length >= MIN_INSIGHT_PROPERTIES
    ? JSON.stringify(insightsPayload(properties))
    : null
  const waiting = properties.some(property => property.rentSearching)
  const [answers, setAnswers] = useState({})
  const [failedKey, setFailedKey] = useState(null)

  const insights = key ? answers[key] ?? null : null
  const failed = key !== null && failedKey === key

  useEffect(() => {
    if (!key || waiting || insights || failed) return undefined

    const request = new AbortController()
    const timer = setTimeout(() => {
      getCompareInsights(JSON.parse(key), { signal: request.signal })
        .then(answer => {
          setAnswers(current => {
            const kept = Object.entries(current).slice(-(MAX_KEPT - 1))
            return { ...Object.fromEntries(kept), [key]: answer }
          })
        })
        .catch(() => {
          if (!request.signal.aborted) setFailedKey(key)
        })
    }, WAIT_MS)

    return () => {
      clearTimeout(timer)
      request.abort()
    }
  }, [key, waiting, insights, failed])

  // After an error: the same data is asked again
  const refresh = useCallback(() => setFailedKey(null), [])

  const status = !key
    ? 'idle'
    : insights
      ? 'ready'
      : failed ? 'error' : 'loading'

  return { status, insights, refresh }
}
