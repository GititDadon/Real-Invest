import { useEffect, useState } from 'react'
import { AuthContext } from './AuthContext'
import { UNAUTHORIZED_EVENT } from '../services/api'
import * as authApi from '../services/authApi'
import * as userApi from '../services/userApi'
import { getToken } from '../services/tokenStorage'
import { clearPropertiesSessions } from '../utils/propertiesSession'
import { clearCompareSessions } from '../utils/compareSession'

export default function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  // With a saved token, wait for the server before deciding who is logged in
  const [isLoading, setIsLoading] = useState(() => Boolean(getToken()))

  const isAuthenticated = Boolean(user)

  // Restore the session after a page refresh
  useEffect(() => {
    if (!getToken()) return

    let active = true

    userApi.getMe()
      .then(currentUser => {
        if (active) setUser(currentUser)
      })
      .catch(() => {
        // An invalid token was already cleared by the API layer.
        // If the server is unreachable, the user simply logs in again.
      })
      .finally(() => {
        if (active) setIsLoading(false)
      })

    return () => {
      active = false
    }
  }, [])

  // The server rejected the token (expired or invalid): log out. The
  // comparison kept in this tab goes too, as on logout.
  useEffect(() => {
    const handleUnauthorized = () => {
      clearCompareSessions()
      setUser(null)
    }

    window.addEventListener(UNAUTHORIZED_EVENT, handleUnauthorized)
    return () => window.removeEventListener(UNAUTHORIZED_EVENT, handleUnauthorized)
  }, [])

  const login = async (credentials) => {
    const loggedInUser = await authApi.login(credentials)
    setUser(loggedInUser)
    return loggedInUser
  }

  const register = async (details) => {
    const newUser = await authApi.register(details)
    setUser(newUser)
    return newUser
  }

  // The properties page's kept filters and the kept comparison go too:
  // after a new login both start from their defaults
  const logout = () => {
    authApi.logout()
    clearPropertiesSessions()
    clearCompareSessions()
    setUser(null)
  }

  // Saves the whole investor profile; every page sees the saved version at once
  const updateInvestorProfile = async (profile) => {
    const updatedUser = await userApi.updateInvestorProfile(profile)
    setUser(updatedUser)
    return updatedUser
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated,
        isLoading,
        login,
        register,
        logout,
        updateInvestorProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}
