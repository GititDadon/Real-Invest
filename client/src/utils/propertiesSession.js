// The properties page's filters, list and place, kept in this tab only
// (sessionStorage), so a return to the page shows it as it was left.
// Closing the tab forgets them, and logging out clears them.
// Storage can throw (private mode, storage disabled or full), so every
// access is guarded: without it the page simply starts from its defaults.
const KEY_PREFIX = 'realvest.properties.'

/** The storage key of one user's properties page. */
export function propertiesSessionKey(user) {
  return KEY_PREFIX + (user?._id || user?.id || user?.email || 'guest')
}

/** The kept page, or null. */
export function readPropertiesSession(key) {
  try {
    const value = JSON.parse(window.sessionStorage.getItem(key))
    return value && typeof value === 'object' ? value : null
  } catch {
    return null
  }
}

export function writePropertiesSession(key, value) {
  try {
    window.sessionStorage.setItem(key, JSON.stringify(value))
  } catch {
    // Not kept: the next visit starts from the defaults
  }
}

/** Forgets the properties page of every user in this tab (on logout). */
export function clearPropertiesSessions() {
  try {
    const storage = window.sessionStorage
    for (let index = storage.length - 1; index >= 0; index -= 1) {
      const key = storage.key(index)
      if (key?.startsWith(KEY_PREFIX)) storage.removeItem(key)
    }
  } catch {
    // Storage is unavailable, so nothing was kept
  }
}
