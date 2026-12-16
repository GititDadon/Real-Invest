import api from './api'

/** Fetches a single Yad2 listing (raw ReefAPI shape) by its token. */
export async function fetchYad2Listing(adId) {
  const { data } = await api.get(`/properties/yad2/${encodeURIComponent(adId)}`)
  return data.listing
}
