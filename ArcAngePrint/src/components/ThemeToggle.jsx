import { useEffect, useState } from 'react'
import Icon from './Icon.jsx'

const STORAGE_KEY = 'arcangeprint:theme'

function currentTheme() {
  return document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light'
}

export default function ThemeToggle({ className = '', showLabel = false }) {
  const [theme, setTheme] = useState(currentTheme)

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    document.documentElement.style.colorScheme = theme
    try {
      localStorage.setItem(STORAGE_KEY, theme)
    } catch {
      /* private mode */
    }
    const meta = document.querySelector('meta[name="theme-color"]')
    if (meta) meta.setAttribute('content', theme === 'dark' ? '#0d1117' : '#141b2d')
  }, [theme])

  const next = theme === 'dark' ? 'light' : 'dark'

  return (
    <button
      type="button"
      className={`theme-toggle ${className}`}
      onClick={() => setTheme(next)}
      aria-label={`Passer en mode ${next === 'dark' ? 'sombre' : 'clair'}`}
      title={`Mode ${next === 'dark' ? 'sombre' : 'clair'}`}
    >
      <Icon name={theme === 'dark' ? 'light_mode' : 'dark_mode'} />
      {showLabel && <span>{theme === 'dark' ? 'Clair' : 'Sombre'}</span>}
    </button>
  )
}
