import { useEffect, useState } from 'react'
import { cityRegions } from '../data/cities'
import { getCityRegions } from '../services/cityApi'

// Loaded once per visit and shared by the pages that ask for it
let loaded = null
let request = null

export function loadRegions() {
  request ??= getCityRegions()
    .then((regions) => {
      loaded = regions
      return regions
    })
    .catch(() => {
      // The next page that asks tries again
      request = null
      return null
    })
  return request
}

/**
 * Every locality in Israel by district ([{ name, cities }]). Until the list
 * arrives, or when it fails, the app's own short list of cities.
 */
export default function useCityRegions() {
  const [regions, setRegions] = useState(() => loaded ?? cityRegions)

  useEffect(() => {
    if (loaded) return undefined
    let active = true
    loadRegions().then((result) => {
      if (active && result) setRegions(result)
    })
    return () => {
      active = false
    }
  }, [])

  return regions
}
