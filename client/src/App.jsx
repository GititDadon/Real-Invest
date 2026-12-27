import {
  Routes,
  Route,
  Navigate,
} from 'react-router-dom'

// Layouts
import DashboardLayout from './components/layout/DashboardLayout'
import PublicLayout from './components/layout/PublicLayout'
import TopNavLayout from './components/layout/TopNavLayout'

// Authentication
import ProtectedRoute from './components/auth/ProtectedRoute'

// Pages
import Dashboard from './pages/Dashboard'
import Properties from './pages/Properties'
import DealAnalyzer from './pages/DealAnalyzer'
import Compare from './pages/Compare'
import SavedAnalyses from './pages/SavedAnalyses'
import InvestorProfile from './pages/InvestorProfile'
import Login from './pages/Login'
import Register from './pages/Register'

export default function App() {
  return (
    <Routes>

      {/* Public Pages */}

      <Route element={<PublicLayout />}>

        <Route path="/login" element={<Login />} />

        <Route path="/register" element={<Register />} />

      </Route>

      {/* Protected Dashboard Pages */}

      <Route element={<ProtectedRoute />}>

        <Route element={<DashboardLayout />}>

          <Route
            index
            element={<Navigate to="/dashboard" replace />}
          />

          <Route path="/dashboard" element={<Dashboard />} />

          <Route path="/profile" element={<InvestorProfile />} />

        </Route>

        {/* Pages with the navigation on top (instead of the sidebar). To
            move a page, move its route here. */}

        <Route element={<TopNavLayout />}>

          <Route path="/properties" element={<Properties />} />

          <Route path="/analysis" element={<DealAnalyzer />} />

          <Route path="/compare" element={<Compare />} />

          <Route path="/saved" element={<SavedAnalyses />} />

        </Route>

      </Route>

      {/* Unknown Route */}

      <Route
        path="*"
        element={<Navigate to="/dashboard" replace />}
      />

    </Routes>
  )
}