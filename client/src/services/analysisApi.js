const STORAGE_KEY = 'realvest.saved-analyses'

export function getSavedAnalyses() {
  const storedAnalyses = window.localStorage.getItem(STORAGE_KEY)
  return storedAnalyses ? JSON.parse(storedAnalyses) : []
}

export function saveAnalysis(analysis) {
  const savedAnalyses = getSavedAnalyses()
  const newAnalysis = {
    ...analysis,
    id: globalThis.crypto?.randomUUID?.() || `${Date.now()}`,
    createdAt: new Date().toISOString(),
  }

  window.localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify([newAnalysis, ...savedAnalyses])
  )

  return newAnalysis
}