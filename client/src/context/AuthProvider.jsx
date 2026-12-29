import { useCallback, useEffect, useRef, useState } from 'react'
import { AuthContext } from './AuthContext'
import { UNAUTHORIZED_EVENT } from '../services/api'
import * as authApi from '../services/authApi'
import * as userApi from '../services/userApi'
import { getToken } from '../services/tokenStorage'
import { clearPropertiesSessions } from '../utils/propertiesSession'
import { clearCompareSessions } from '../utils/compareSession'
import { clearAnalyzerSessions } from '../utils/analyzerSession'

// A profile saved in one tab is sent to the other tabs of this browser
const PROFILE_CHANNEL = 'realvest:profile'

// The account as it is now, or the same object when nothing changed (the
// pages that depend on it are not computed again)
function sameOr(current, next) {
  return current && JSON.stringify(current) === JSON.stringify(next) ? current : next
}

export default function AuthProvider({ children }) {
  const accountToken = useRef(getToken())
  const [user, setUser] = useState(null)
  // Counts the account updates of this tab: an answer from the server that
  // was asked for before one of them is older, and is dropped
  const updates = useRef(0)
  const channel = useRef(null)
  // With a saved token, wait for the server before deciding who is logged in
  const [isLoading, setIsLoading] = useState(() => Boolean(getToken()))

  const [sessionNotice, setNotice] = useState('')
  const googleLogin = useCallback(async credential => {
    const account = await authApi.googleLogin(credential)
    accountToken.current = getToken()
    setNotice('')
    setUser(account)
  }, [])

  const isAuthenticated = Boolean(user)

  // Restore the session after a page refresh
  useEffect(() => {
    if (!getToken()) return

    let active = true

    userApi.getMe()
      .then(currentUser => {
        if (active && accountToken.current === getToken()) setUser(currentUser)
      })
      .catch(() => {
        if (active && getToken()) setNotice('טעינת החשבון נכשלה. בדקו את החיבור ורעננו את הדף.')
      })
      .finally(() => {
        if (active) setIsLoading(false)
      })

    return () => {
      active = false
    }
  }, [])

  // The server rejected the token (expired or invalid): log out. The
  // comparison and the analysis kept in this tab go too, as on logout.
  useEffect(() => {
    const handleUnauthorized = () => {
      setNotice('פג תוקף ההתחברות. התחברו מחדש ובדקו ששינויי הפרופיל נשמרו.')
      clearCompareSessions()
      clearAnalyzerSessions()
      setUser(null)
    }

    const checkSession = () => {
      if (accountToken.current !== getToken()) handleUnauthorized()
    }
    window.addEventListener('storage', checkSession)
    window.addEventListener(UNAUTHORIZED_EVENT, handleUnauthorized)
    return () => {
      window.removeEventListener('storage', checkSession)
      window.removeEventListener(UNAUTHORIZED_EVENT, handleUnauthorized)
    }
  }, [])

  // A profile changed in another tab shows here too, without a refresh:
  // a tab that saves tells the other tabs of the browser at once, and a
  // tab that comes back into view asks the server (a change made in
  // another browser or on another device). Only the same account is updated.
  const userId = user?._id
  useEffect(() => {
    if (!userId) return undefined

    const take = (next) => {
      updates.current += 1
      setUser((current) => (current?._id === next?._id ? sameOr(current, next) : current))
    }

    if (typeof BroadcastChannel !== 'undefined') {
      channel.current = new BroadcastChannel(PROFILE_CHANNEL)
      channel.current.onmessage = ({ data }) => {
        if (accountToken.current && accountToken.current === getToken() && data?.user) {
          take(data.user)
        }
      }
    }

    const refresh = () => {
      if (document.visibilityState !== 'visible') return
      const session = accountToken.current
      if (!session || session !== getToken()) return
      const seen = updates.current
      userApi.getMe()
        .then((fresh) => {
          if (session === getToken() && seen === updates.current) take(fresh)
        })
        // A failed check changes nothing: the next return tries again
        .catch(() => {})
    }
    document.addEventListener('visibilitychange', refresh)

    return () => {
      document.removeEventListener('visibilitychange', refresh)
      channel.current?.close()
      channel.current = null
    }
  }, [userId])

  const login = async (credentials) => {
    const loggedInUser = await authApi.login(credentials)
    accountToken.current = getToken()
    setNotice('')
    setUser(loggedInUser)
    return loggedInUser
  }

  const register = async (details) => {
    const newUser = await authApi.register(details)
    accountToken.current = getToken()
    setNotice('')
    setUser(newUser)
    return newUser
  }

  // Pages with unsaved changes (the investor profile) save them before logout
  const beforeLogout = useRef(new Set())
  const onBeforeLogout = useCallback((save) => {
    beforeLogout.current.add(save)
    return () => beforeLogout.current.delete(save)
  }, [])

  // The properties page's kept filters, the kept comparison and the kept
  // analysis go too: after a new login they start from their defaults.
  // Waits up to 5 seconds for pending saves, while the token is still valid.
  const logout = async () => {
    const saves = [...beforeLogout.current].map((save) =>
      Promise.resolve().then(save).catch(() => {})
    )
    if (saves.length) {
      await Promise.race([
        Promise.all(saves),
        new Promise((resolve) => setTimeout(resolve, 5000)),
      ])
    }
    setNotice('')
    accountToken.current = null
    authApi.logout()
    clearPropertiesSessions()
    clearCompareSessions()
    clearAnalyzerSessions()
    setUser(null)
  }

  // Never send a previous account’s draft using a new tab’s token.
  const updateInvestorProfile = async (profile) => {
    if (!accountToken.current || accountToken.current !== getToken()) throw new Error('Session changed')
    const updatedUser = await userApi.updateInvestorProfile(profile)
    updates.current += 1
    setUser(updatedUser)
    channel.current?.postMessage({ user: updatedUser })
    return updatedUser
  }

  // The stored account, e.g. after another tab changed the profile
  const reloadUser = async () => {
    const session = accountToken.current
    if (!session || session !== getToken()) throw new Error('Session changed')
    const currentUser = await userApi.getMe()
    if (session !== getToken()) throw new Error('Session changed')
    setUser(currentUser)
    return currentUser
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated,
        isLoading,
        googleLogin,
        sessionNotice,
        login,
        register,
        logout,
        onBeforeLogout,
        updateInvestorProfile,
        reloadUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}
