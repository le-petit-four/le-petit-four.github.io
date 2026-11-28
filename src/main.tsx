import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { loadVisualSettings } from './hooks/useVisualSettings'

// Apply the theme before the first render so no page flashes the wrong one.
document.documentElement.setAttribute('data-theme', loadVisualSettings().theme)

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
