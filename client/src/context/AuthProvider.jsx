import { useState } from 'react'
import { AuthContext } from './AuthContext'
import { mockUser } from '../data/mockUser'

export default function AuthProvider({ children }) {
  const [user, setUser] = useState(null)

  const isAuthenticated = Boolean(user)

  const login = (email) => {
    setUser({
      ...mockUser,
      email: email.trim(),
    })
  }

  const logout = () => {
    setUser(null)
  }

  const updateInvestorProfile = (profile) => {
    setUser(prevUser => {
      if (!prevUser) return prevUser

      return {
        ...prevUser,
        investorProfile: {
          ...prevUser.investorProfile,
          ...profile,
        },
      }
    })
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated,
        login,
        logout,
        updateInvestorProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}