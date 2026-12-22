// Keeps the login token (JWT) in the browser between visits.
// localStorage can throw (private mode, storage disabled), so every access is guarded.

const TOKEN_KEY = 'realvest.token'

export function getToken() {
  try {
    return window.localStorage.getItem(TOKEN_KEY)
  } catch {
    return null
  }
}

export function setToken(token) {
  try {
    window.localStorage.setItem(TOKEN_KEY, token)
  } catch {
    /* the user stays logged in for this tab only */
  }
}

export function clearToken() {
  try {
    window.localStorage.removeItem(TOKEN_KEY)
  } catch {
    /* nothing to clear */
  }
}
