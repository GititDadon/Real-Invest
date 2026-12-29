import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'

import '@fontsource-variable/heebo'
import '@fontsource-variable/inter'

import './styles/tailwind.css'
import './styles/global.css'
import './styles/components.css'
import './styles/animations.css'
import './styles/layout.css'

import AuthProvider from './context/AuthProvider'
import SavedPropertiesProvider from './context/SavedPropertiesProvider'
import App from './App.jsx'
import SiteBackground from './components/layout/SiteBackground'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    {/* The moving background, behind every page */}
    <SiteBackground />
    <BrowserRouter>
      <AuthProvider>
        <SavedPropertiesProvider>
          <App />
        </SavedPropertiesProvider>
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>
)