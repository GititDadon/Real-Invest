import api from './api'

/**
 * AI insights for the properties in the comparison (see utils/compareInsightsPayload).
 * The server adds the investor profile itself.
 */
export async function getCompareInsights(properties, { signal } = {}) {
  const { data } = await api.post(
    '/ai/compare',
    { properties },
    { signal, timeout: 20000 },
  )
  if (!data?.insights || !Array.isArray(data.insights.properties)) {
    throw new Error('Invalid insights response')
  }
  return data.insights
}
