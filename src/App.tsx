import { useEffect, useState } from 'react'
import { Navigate, NavLink, Route, Routes, useLocation } from 'react-router-dom'
import clsx from 'clsx'
import { useAuth } from './auth/AuthContext'
import ThemeToggle from './components/ThemeToggle'
import Auth from './pages/Auth'
import Home from './pages/Home'
import Study from './pages/Study'
import Session from './pages/Session'
import Result from './pages/Result'
import Stats from './pages/Stats'
import Review from './pages/Review'
import QuestionDetail from './pages/QuestionDetail'
import Settings from './pages/Settings'
import Explain from './pages/Explain'
import Flashcards from './pages/Flashcards'
import FlashcardReview from './pages/FlashcardReview'
import AdminFlags from './pages/AdminFlags'

function RequireAuth({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth()
  const location = useLocation()
  if (loading) return <div className="flex h-screen items-center justify-center"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600" /></div>
  if (!user) return <Navigate to="/auth" state={{ from: location }} replace />
  return <>{children}</>
}

function RequireAdmin({ children }: { children: React.ReactNode }) {
  const { user, refreshUser } = useAuth()
  const [checking, setChecking] = useState(true)

  useEffect(() => {
    let active = true
    refreshUser().finally(() => {
      if (active) setChecking(false)
    })
    return () => { active = false }
  }, [refreshUser])

  if (checking) return <div className="flex h-40 items-center justify-center"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600" /></div>
  if (!user?.is_admin) return <Navigate to="/settings" replace />
  return <>{children}</>
}

const baseNavItems = [
  { to: '/', label: 'Home', end: true },
  { to: '/study', label: 'Study' },
  { to: '/flashcards', label: 'Flash Cards' },
  { to: '/stats', label: 'Stats' },
  { to: '/review', label: 'Review' },
  { to: '/settings', label: 'Settings' },
]

function AppNav({ navItems }: { navItems: Array<{ to: string; label: string; end?: boolean }> }) {
  const [isMenuOpen, setIsMenuOpen] = useState(false)

  const renderNavLink = (item: { to: string; label: string; end?: boolean }, isMobile = false) => (
    <NavLink
      key={item.to}
      to={item.to}
      end={item.end}
      className={({ isActive }) =>
        clsx(
          'rounded-lg text-sm transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500',
          isMobile ? 'block px-3 py-3' : 'px-3 py-2',
          isActive
            ? 'bg-indigo-600 text-white'
            : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800',
        )
      }
      onClick={isMobile ? () => setIsMenuOpen(false) : undefined}
    >
      {item.label}
    </NavLink>
  )

  return (
    <header className="border-b border-slate-200 dark:border-slate-700 bg-white/90 dark:bg-slate-900/90 backdrop-blur sticky top-0 z-10">
      <div className="max-w-3xl mx-auto px-4">
        <div className="min-h-14 flex items-center justify-between gap-3">
          <nav className="hidden sm:flex items-center gap-1" aria-label="Primary navigation">
            {navItems.map((item) => renderNavLink(item))}
          </nav>

          <button
            type="button"
            className="sm:hidden inline-flex h-11 w-11 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500"
            aria-label={isMenuOpen ? 'Close primary navigation' : 'Open primary navigation'}
            aria-controls="primary-mobile-navigation"
            aria-expanded={isMenuOpen}
            onClick={() => setIsMenuOpen((open) => !open)}
          >
            <span aria-hidden="true" className="relative h-4 w-5">
              <span className={clsx('absolute left-0 top-0 h-0.5 w-5 rounded bg-current transition', isMenuOpen && 'translate-y-[7px] rotate-45')} />
              <span className={clsx('absolute left-0 top-[7px] h-0.5 w-5 rounded bg-current transition', isMenuOpen && 'opacity-0')} />
              <span className={clsx('absolute left-0 top-[14px] h-0.5 w-5 rounded bg-current transition', isMenuOpen && '-translate-y-[7px] -rotate-45')} />
            </span>
          </button>

          <div className="ml-auto">
            <ThemeToggle />
          </div>
        </div>

        {isMenuOpen && (
          <nav id="primary-mobile-navigation" className="sm:hidden grid gap-1 pb-3 pt-1" aria-label="Primary navigation">
            {navItems.map((item) => renderNavLink(item, true))}
          </nav>
        )}
      </div>
    </header>
  )
}

export default function App() {
  const { user } = useAuth()
  const navItems = user?.is_admin
    ? [...baseNavItems, { to: '/admin/flags', label: 'Admin', end: false }]
    : baseNavItems

  return (
    <div className="min-h-full">
      <Routes>
        <Route path="/auth" element={<Auth />} />
        <Route
          path="/*"
          element={
            <RequireAuth>
              <AppNav navItems={navItems} />
              <main className="max-w-3xl mx-auto px-4 py-8">
                <Routes>
                  <Route path="/" element={<Home />} />
                  <Route path="/study" element={<Study />} />
                  <Route path="/session/:id" element={<Session />} />
                  <Route path="/session/:id/result" element={<Result />} />
                  <Route path="/flashcards" element={<Flashcards />} />
                  <Route path="/flashcards/review" element={<FlashcardReview />} />
                  <Route path="/stats" element={<Stats />} />
                  <Route path="/review" element={<Review />} />
                  <Route path="/question/:id" element={<QuestionDetail />} />
                  <Route path="/settings" element={<Settings />} />
                  <Route path="/explain/:id" element={<Explain />} />
                  <Route path="/admin/flags" element={<RequireAdmin><AdminFlags /></RequireAdmin>} />
                </Routes>
              </main>
            </RequireAuth>
          }
        />
      </Routes>
    </div>
  )
}
