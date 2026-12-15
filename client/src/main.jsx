import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'

import '@fontsource-variable/heebo'
import '@fontsource-variable/inter'

import './styles/global.css'
import './styles/components.css'
import './styles/animations.css'
import './styles/layout.css'

import AuthProvider from './context/AuthProvider'
import App from './App.jsx'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <App />
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>
)