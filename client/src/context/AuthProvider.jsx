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

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated,
        login,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}