import {
  Routes,
  Route,
  Navigate,
} from 'react-router-dom'

import DashboardLayout from './components/layout/DashboardLayout'

function Placeholder({ title }) {
  return (
    <section className="animate-fade-in">
      <h1>{title}</h1>

      <p className="text-muted">
        המסך נמצא בפיתוח
      </p>
    </section>
  )
}

export default function App() {
  return (
    <Routes>
      <Route element={<DashboardLayout />}>

        <Route
          index
          element={<Navigate to="/dashboard" replace />}
        />

        <Route
          path="dashboard"
          element={<Placeholder title="סקירת השקעות" />}
        />

        <Route
          path="properties"
          element={<Placeholder title="מאגר נכסים" />}
        />

        <Route
          path="analysis"
          element={<Placeholder title="ניתוח השקעה" />}
        />

        <Route
          path="compare"
          element={<Placeholder title="השוואת נכסים" />}
        />

        <Route
          path="saved"
          element={<Placeholder title="ניתוחים שמורים" />}
        />

        <Route
          path="profile"
          element={<Placeholder title="פרופיל משקיע" />}
        />

        <Route
          path="*"
          element={<Placeholder title="העמוד לא נמצא" />}
        />

      </Route>
    </Routes>
  )
}