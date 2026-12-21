import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import './theme.css'
import App from './App.tsx'
import { PublicSiteProvider } from './publicSite'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <PublicSiteProvider>
      <App />
    </PublicSiteProvider>
  </StrictMode>,
)
