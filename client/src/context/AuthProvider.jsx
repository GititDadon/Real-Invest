import { useCallback, useEffect, useRef, useState } from 'react'
import { AuthContext } from './AuthContext'
import { UNAUTHORIZED_EVENT } from '../services/api'
import * as authApi from '../services/authApi'
import * as userApi from '../services/userApi'
import { getToken } from '../services/tokenStorage'
import { clearPropertiesSessions } from '../utils/propertiesSession'
import { clearCompareSessions } from '../utils/compareSession'
import { clearAnalyzerSessions } from '../utils/analyzerSession'

export default function AuthProvider({ children }) {
  const accountToken = useRef(getToken())
  const [user, setUser] = useState(null)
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
    setUser(updatedUser)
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
