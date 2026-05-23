import { useEffect, useState } from 'react'

type ThemeMode = 'system' | 'light' | 'dark'

function getMode(): ThemeMode {
  return (localStorage.getItem('theme') as ThemeMode) ?? 'system'
}

function applyTheme(mode: ThemeMode) {
  localStorage.setItem('theme', mode)
  const isDark = mode === 'dark' || (mode === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches)
  document.documentElement.classList.toggle('dark', isDark)
}

export default function ThemeToggle() {
  const [mode, setMode] = useState<ThemeMode>(getMode)

  useEffect(() => {
    const onStorage = () => setMode(getMode())
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  useEffect(() => { applyTheme(mode) }, [mode])

  const cycle = () => {
    const next: ThemeMode = mode === 'system' ? 'light' : mode === 'light' ? 'dark' : 'system'
    setMode(next)
    applyTheme(next)
  }

  const icon = mode === 'dark' ? '🌙' : mode === 'light' ? '☀️' : '💻'

  return (
    <button onClick={cycle} className="w-9 h-9 flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 transition text-base" title={`Theme: ${mode}`}>
      {icon}
    </button>
  )
}
