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
import Settings from './pages/Settings'
import Explain from './pages/Explain'
import AdminFlags from './pages/AdminFlags'

function RequireAuth({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth()
  const location = useLocation()
  if (loading) return <div className="flex h-screen items-center justify-center"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600" /></div>
  if (!user) return <Navigate to="/auth" state={{ from: location }} replace />
  return <>{children}</>
}

const baseNavItems = [
  { to: '/', label: 'Home', end: true },
  { to: '/study', label: 'Study' },
  { to: '/stats', label: 'Stats' },
  { to: '/review', label: 'Review' },
  { to: '/settings', label: 'Settings' },
]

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
              <header className="border-b border-slate-200 dark:border-slate-700 bg-white/70 dark:bg-slate-900/70 backdrop-blur sticky top-0 z-10">
                <div className="max-w-3xl mx-auto px-4 h-14 flex items-center justify-between">
                  <div className="flex items-center gap-1 flex-wrap">
                    {navItems.map((n) => (
                      <NavLink
                        key={n.to}
                        to={n.to}
                        end={n.end}
                        className={({ isActive }) =>
                          clsx(
                            'px-3 py-1.5 rounded-lg text-sm transition',
                            isActive
                              ? 'bg-indigo-600 text-white'
                              : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800',
                          )
                        }
                      >
                        {n.label}
                      </NavLink>
                    ))}
                  </div>
                  <ThemeToggle />
                </div>
              </header>
              <main className="max-w-3xl mx-auto px-4 py-8">
                <Routes>
                  <Route path="/" element={<Home />} />
                  <Route path="/study" element={<Study />} />
                  <Route path="/session/:id" element={<Session />} />
                  <Route path="/session/:id/result" element={<Result />} />
                  <Route path="/stats" element={<Stats />} />
                  <Route path="/review" element={<Review />} />
                  <Route path="/settings" element={<Settings />} />
                  <Route path="/explain/:id" element={<Explain />} />
                  <Route path="/admin/flags" element={<AdminFlags />} />
                </Routes>
              </main>
            </RequireAuth>
          }
        />
      </Routes>
    </div>
  )
}
