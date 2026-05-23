import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { useSettings, useUpdateSettings } from '../data/hooks/useSettings'
import { LIBRARIES } from '../lib/libraries'

type ThemeMode = 'system' | 'light' | 'dark'

function getThemeMode(): ThemeMode {
  return (localStorage.getItem('theme') as ThemeMode) ?? 'system'
}

function applyTheme(mode: ThemeMode) {
  localStorage.setItem('theme', mode)
  const isDark = mode === 'dark' || (mode === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches)
  document.documentElement.classList.toggle('dark', isDark)
}

const Section = ({ label }: { label: string }) => (
  <p className="pt-4 pb-2 text-xs uppercase tracking-wide text-slate-500 first:pt-0 dark:text-slate-400">{label}</p>
)

const Card = ({ children }: { children: React.ReactNode }) => (
  <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 divide-y divide-slate-100 dark:divide-slate-700">
    {children}
  </div>
)

const Row = ({ children }: { children: React.ReactNode }) => (
  <div className="flex items-center justify-between px-4 py-3">{children}</div>
)

export default function Settings() {
  const navigate = useNavigate()
  const { user, logout, refreshUser } = useAuth()
  const { data: settings } = useSettings()
  const updateSettings = useUpdateSettings()
  const [themeMode, setThemeMode] = useState<ThemeMode>(getThemeMode)

  useEffect(() => {
    void refreshUser()
  }, [refreshUser])

  const toggle = (key: 'ask_confidence' | 'tts_auto', current: boolean) => {
    updateSettings.mutate({ [key]: !current })
  }

  const bumpGoal = (delta: number) => {
    if (!settings) return
    const next = Math.max(5, Math.min(100, settings.daily_goal + delta))
    updateSettings.mutate({ daily_goal: next })
  }

  const pickTheme = (mode: ThemeMode) => {
    applyTheme(mode)
    setThemeMode(mode)
  }

  const pickLibrary = (id: string) => {
    if (!settings || id === settings.active_library_id) return
    updateSettings.mutate({ active_library_id: id })
  }

  const handleLogout = async () => {
    if (!confirm('Sign out?')) return
    await logout()
    navigate('/auth')
  }

  return (
    <div className="space-y-1 pb-8">
      <h1 className="text-2xl font-bold text-slate-900 dark:text-white mb-4">Settings</h1>

      <Section label="Account" />
      <Card>
        <Row>
          <div>
            <p className="text-sm font-medium text-slate-900 dark:text-white">{user?.name}</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">{user?.email}</p>
          </div>
        </Row>
      </Card>

      <Section label="Theme" />
      <Card>
        {(['system', 'light', 'dark'] as ThemeMode[]).map((m) => (
          <Row key={m}>
            <button onClick={() => pickTheme(m)} className="flex w-full items-center justify-between">
              <p className="text-sm text-slate-900 dark:text-white capitalize">{m}</p>
              {themeMode === m && <span className="text-indigo-600 dark:text-indigo-400 text-sm">✓</span>}
            </button>
          </Row>
        ))}
      </Card>

      <Section label="Learning" />
      <Card>
        <Row>
          <p className="text-sm text-slate-900 dark:text-white">Ask confidence rating</p>
          <button
            onClick={() => toggle('ask_confidence', settings?.ask_confidence ?? false)}
            className={`w-12 h-6 rounded-full transition-colors ${settings?.ask_confidence ? 'bg-indigo-600' : 'bg-slate-300 dark:bg-slate-600'}`}
          >
            <div className={`w-5 h-5 bg-white rounded-full shadow mx-0.5 transition-transform ${settings?.ask_confidence ? 'translate-x-6' : 'translate-x-0'}`} />
          </button>
        </Row>
        <Row>
          <p className="text-sm text-slate-900 dark:text-white">Auto-read questions</p>
          <button
            onClick={() => toggle('tts_auto', settings?.tts_auto ?? false)}
            className={`w-12 h-6 rounded-full transition-colors ${settings?.tts_auto ? 'bg-indigo-600' : 'bg-slate-300 dark:bg-slate-600'}`}
          >
            <div className={`w-5 h-5 bg-white rounded-full shadow mx-0.5 transition-transform ${settings?.tts_auto ? 'translate-x-6' : 'translate-x-0'}`} />
          </button>
        </Row>
        <Row>
          <p className="text-sm text-slate-900 dark:text-white">Daily goal</p>
          <div className="flex items-center gap-3">
            <button onClick={() => bumpGoal(-5)} className="w-8 h-8 border border-slate-200 dark:border-slate-600 rounded-lg flex items-center justify-center text-slate-900 dark:text-white hover:bg-slate-50 dark:hover:bg-slate-700">−</button>
            <span className="text-sm font-semibold text-slate-900 dark:text-white w-8 text-center">{settings?.daily_goal ?? 20}</span>
            <button onClick={() => bumpGoal(5)} className="w-8 h-8 border border-slate-200 dark:border-slate-600 rounded-lg flex items-center justify-center text-slate-900 dark:text-white hover:bg-slate-50 dark:hover:bg-slate-700">+</button>
          </div>
        </Row>
      </Card>

      <Section label="AI Explain" />
      <Card>
        <Row>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {user?.ai_enabled
              ? 'AI explanations are enabled for your account.'
              : 'AI explanations are disabled. Contact the administrator to enable them.'}
          </p>
        </Row>
      </Card>

      <Section label="Question Library" />
      <Card>
        {LIBRARIES.map((lib) => (
          <Row key={lib.id}>
            <button onClick={() => pickLibrary(lib.id)} className="flex w-full items-center justify-between gap-3 text-left">
              <div className="min-w-0 flex-1">
                <p className="text-sm text-slate-900 dark:text-white">{lib.name}</p>
                <p className="text-xs text-slate-500 dark:text-slate-400">{lib.questionCount} questions</p>
              </div>
              {settings?.active_library_id === lib.id && <span className="text-indigo-600 dark:text-indigo-400 text-xs font-bold">ACTIVE</span>}
            </button>
          </Row>
        ))}
      </Card>

      {user?.is_admin && (
        <>
          <Section label="Admin" />
          <Card>
            <Row>
              <Link to="/admin/flags" className="w-full text-sm text-slate-900 dark:text-white py-1">
                Review flagged questions →
              </Link>
            </Row>
          </Card>
        </>
      )}

      <Section label="Danger Zone" />
      <Card>
        <Row>
          <button
            onClick={handleLogout}
            className="w-full text-left text-sm text-red-500 font-medium py-1"
          >
            Sign out
          </button>
        </Row>
      </Card>
    </div>
  )
}
