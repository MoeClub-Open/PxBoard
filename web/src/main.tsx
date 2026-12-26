import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import './theme.css'
import App from './App.tsx'
import { PublicSiteProvider } from './publicSite'

// Some image CDNs do not allow cross-origin fetch. Decode in the browser's image loader.
async function loadWallpaper() {
  const image = new Image()
  image.referrerPolicy = 'no-referrer'
  image.src = 'https://www.dmoe.cc/random.php?v=' + crypto.randomUUID()
  await image.decode()
  document.documentElement.style.setProperty('--px-wallpaper', `url("${image.src}")`)
}

if (import.meta.env.VITE_SITE_WALLPAPER === 'true') {
  document.documentElement.dataset.wallpaper = ''
  if (
    matchMedia('screen and (forced-colors: none) and (not (prefers-reduced-transparency: reduce))')
      .matches &&
    CSS.supports('backdrop-filter', 'blur(1px)') &&
    CSS.supports('background', 'color-mix(in srgb, white, transparent)')
  ) {
    // The wallpaper stays empty until a valid random image has decoded.
    void loadWallpaper().catch(() => {})
  }
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <PublicSiteProvider>
      <App />
    </PublicSiteProvider>
  </StrictMode>,
)
