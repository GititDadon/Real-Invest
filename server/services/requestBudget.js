// Process-local UTC daily guard; count attempts, including failed requests.
export function dailyBudget(envName, fallback) {
  let day, used = 0
  return () => {
    const today = new Date().toISOString().slice(0, 10)
    if (today !== day) { day = today; used = 0 }
    const raw = process.env[envName]
    const limit = raw === undefined || raw === '' ? fallback : Number(raw)
    if (!Number.isSafeInteger(limit) || limit < 0 || used >= limit)
      throw Object.assign(new Error('Daily request budget exhausted'), { status: 429 })
    used++
  }
}
export function memoRequests(ttl, max = 100) {
  const cache = new Map(), pending = new Map()
  return async (key, work) => {
    const hit = cache.get(key)
    if (hit && hit.until > Date.now()) return hit.value
    if (pending.has(key)) return pending.get(key)
    const task = Promise.resolve().then(work).then(value => {
      if (cache.size >= max) cache.delete(cache.keys().next().value)
      cache.set(key, { value, until: Date.now() + ttl })
      return value
    }).finally(() => pending.delete(key))
    pending.set(key, task)
    return task
  }
}
