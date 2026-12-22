import api from './api'
import { isPricedSale, normalizeYad2Property } from '../utils/yad2Property'

/** Fetches a single Yad2 listing (raw ReefAPI shape) by its token. */
export async function fetchYad2Listing(adId) {
  const { data } = await api.get(`/properties/yad2/${encodeURIComponent(adId)}`)
  return data.listing
}

/**
 * Loads a property from Yad2 for one visit only (it is not saved).
 * Used by the compare and analysis pages for a pasted link.
 * Resolves to { ok: true, property } or { ok: false, message }.
 */
export async function loadYad2Property(adId) {
  try {
    const listing = await fetchYad2Listing(adId)

    if (!listing || !isPricedSale(listing)) {
      return {
        ok: false,
        message: 'אפשר להשתמש רק בנכסים למכירה עם מחיר מפורסם.',
      }
    }

    return {
      ok: true,
      property: {
        ...normalizeYad2Property(listing, 'yad2'),
        id: adId,
        _id: adId,
      },
    }
  } catch (error) {
    const status = error?.response?.status
    if (status === 404) {
      return { ok: false, message: 'לא מצאנו נכס בקישור הזה. ייתכן שהמודעה הוסרה.' }
    }
    if (status === 429) {
      return { ok: false, message: 'נשלחו יותר מדי בקשות. נסו שוב בעוד כמה דקות.' }
    }
    return {
      ok: false,
      message: 'לא הצלחנו לטעון את הנכס כרגע. נסו שוב מאוחר יותר.',
    }
  }
}
