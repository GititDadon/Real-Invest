import api from './api'

// Every locality in Israel by district ([{ name, cities }]), from the CBS
// list on data.gov.il through the server
export async function getCityRegions() {
  const { data } = await api.get('/cities')
  if (!Array.isArray(data?.regions) || !data.regions.length) {
    throw new Error('Missing city regions')
  }
  return data.regions
}
