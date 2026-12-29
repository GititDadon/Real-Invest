import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { Loader2 } from 'lucide-react'
import useAuth from '../../hooks/useAuth'
import { missingRequired } from '../profile/profileDraft'

export default function ProtectedRoute() {
  const { user, isAuthenticated, isLoading } = useAuth()
  const location = useLocation()

  // Restoring the session: don't send a logged-in user to the login page
  if (isLoading) {
    return (
      <div className="route-loading" role="status">
        <Loader2 className="animate-spin" size={32} aria-hidden="true" />
        <span>טוען…</span>
      </div>
    )
  }

  if (!isAuthenticated) {
    // Remember the requested page, so login can return to it
    return <Navigate to="/login" replace state={{ from: location }} />
  }

  // Until the required profile fields are saved, every page leads to the profile
  if (
    location.pathname !== '/profile' &&
    missingRequired(user?.investorProfile).length
  ) {
    return <Navigate to="/profile" replace />
  }

  return <Outlet />
}
