import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import api from '../services/api'
import {
  canSearchComparables,
  estimateBaseRent,
  searchComparableRent,
} from '../utils/rentEstimate'

const propertyKey = property => property?._id ?? property?.id ?? null

// The fields the estimate depends on
const signatureOf = property => [
  propertyKey(property),
  property?.city,
  property?.neighborhood,
  property?.propertyType,
  property?.rooms,
  property?.sizeSqm,
  property?.price,
].join('~')

/**
 * Rent estimates for the properties shown on a page.
 * The CBS / yield estimate is ready at once; similar Yad2 rentals are looked
 * up in the background, once per property per visit, and replace it when at
 * least three are found. A failed search (or a used-up quota) keeps the
 * first estimate, with no error.
 *
 * cache (optional): { get(signature), set(signature, result) }, results
 * kept beyond this visit. A property found there is not looked up again,
 * and every search that came back (not a failure) is put there.
 *
 * Returns estimateFor(property) -> { estimate, searching, failed }.
 * The same estimate keeps the same object between renders.
 */
export default function useRentEstimates(properties, { cache = null } = {}) {
  // property key -> { estimate, failed } from the Yad2 search
  const [found, setFound] = useState(() => new Map())
  const startedRef = useRef(new Set())
  const controllerRef = useRef(null)

  const signature = properties.map(signatureOf).join('|')

  // The CBS / yield estimates, recalculated only when a property changes
  const baseByKey = useMemo(
    () => new Map(properties
      .filter(property => propertyKey(property))
      .map(property => [propertyKey(property), estimateBaseRent(property)])),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [signature]
  )

  // Leaving the page cancels the searches still running (and forgets them,
  // so a remount - e.g. React's development double run - searches again)
  useEffect(() => {
    const controller = new AbortController()
    controllerRef.current = controller
    return () => {
      controller.abort()
      startedRef.current = new Set()
    }
  }, [])

  useEffect(() => {
    const controller = controllerRef.current
    for (const property of properties) {
      const key = propertyKey(property)
      if (!key || startedRef.current.has(key) || !canSearchComparables(property)) continue
      if (cache?.get(signatureOf(property))) continue
      startedRef.current.add(key)

      searchComparableRent(property, api.get.bind(api), { signal: controller?.signal })
        .then(result => {
          if (controller?.signal.aborted) return
          if (!result.failed) cache?.set(signatureOf(property), result)
          setFound(current => new Map(current).set(key, result))
        })
    }
    // The properties are read through their signature, so a new list
    // object with the same properties starts nothing
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signature])

  return useCallback(property => {
    const key = propertyKey(property)
    const result = key
      ? found.get(key) ?? cache?.get(signatureOf(property))
      : undefined
    const searching = Boolean(key) && canSearchComparables(property) && !result
    const base = baseByKey.get(key) ?? null

    return {
      estimate: result?.estimate ?? base,
      searching,
      failed: Boolean(result?.failed),
    }
  }, [found, baseByKey, cache])
}
