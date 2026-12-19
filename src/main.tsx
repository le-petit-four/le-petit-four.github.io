import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/fraunces/opsz.css'
import '@fontsource-variable/fraunces/opsz-italic.css'
import '@fontsource-variable/jetbrains-mono/wght.css'
import '@fontsource-variable/jetbrains-mono/wght-italic.css'
import './index.css'
import App from './App.tsx'
import { LANGUAGES_OPEN, LANGUAGE_TAGS, localePath, splitLocalePath } from './shared/i18n/locale'
import { savedLocale } from './shared/i18n/savedLocale'
import { applyTheme, loadSavedTheme } from './shared/theme'

// Apply the theme before the first render so no page flashes the wrong one.
applyTheme(loadSavedTheme())

// The bare home page opens in the language chosen earlier in the switcher. Any
// other address says which language it wants, so it is left alone.
const saved = savedLocale()
if (saved && location.pathname === '/' && (LANGUAGES_OPEN || import.meta.env.DEV)) {
  history.replaceState(null, '', localePath(saved, '/') + location.search + location.hash)
}
// Before the first render, because the fonts follow the language.
document.documentElement.lang = LANGUAGE_TAGS[splitLocalePath(location.pathname).locale]

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
