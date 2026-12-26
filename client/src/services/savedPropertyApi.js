import api from './api'

const YAD2_ITEM_URL = 'https://www.yad2.co.il/realestate/item/'

// The server returns at most 50 per request, and a user can save at most 50
// (SAVED_LIMIT_REACHED), so one request brings all of them
const MAX_PAGE_SIZE = 50

export async function listSavedProperties() {
  const { data } = await api.get('/saved-properties', {
    params: { limit: MAX_PAGE_SIZE },
  })
  return data.data
}

// The server reads the listing from Yad2 and keeps a snapshot of it
export async function saveProperty(adId) {
  const { data } = await api.post('/saved-properties', {
    url: YAD2_ITEM_URL + adId,
  })
  return data.data
}

export async function deleteSavedProperty(savedPropertyId) {
  await api.delete(`/saved-properties/${encodeURIComponent(savedPropertyId)}`)
}

/**
 * A saved property in the shape the pages use for a property
 * (the same fields as the local Yad2 properties), plus where it stands on Yad2.
 */
export function toPropertyItem(saved) {
  const status = saved.availability?.status || 'unknown'

  return {
    ...saved.snapshot,
    id: saved.adId,
    _id: saved.adId,
    url: saved.url,
    savedPropertyId: saved._id,
    availability: status,
    isRemoved: status === 'removed',
    dataType: 'saved',
  }
}
