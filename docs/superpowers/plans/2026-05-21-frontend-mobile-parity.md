# Frontend Mobile Parity Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rewrite the React frontend to have full feature parity with the mobile Expo app — same screens, same data hooks, same UX — using Tailwind instead of React Native StyleSheet.

**Architecture:** Port each mobile screen directly to React + Tailwind. Replace the existing functional wrapper approach in `api.ts` with React Query hooks matching the mobile's `data/hooks/` pattern. Add `AuthContext` for JWT management, an auth guard in `App.tsx`, and two new pages (Settings, Explain).

**Tech Stack:** React 19, Vite, TailwindCSS v3, React Query v5, React Router DOM v7, axios, react-markdown (new)

---

## Reference: Mobile App Location

The mobile app lives at `C:\Users\Martin\Desktop\england\mobile`. When porting logic, read the corresponding mobile file. The frontend lives at `C:\Users\Martin\Desktop\england\frontend`.

---

## Task 1: Install react-markdown and update api.ts with auth support

**Files:**
- Modify: `frontend/src/lib/api.ts`
- Modify: `frontend/package.json` (via npm install)

- [ ] **Step 1: Install react-markdown**

```bash
cd C:/Users/Martin/Desktop/england/frontend
npm install react-markdown
```

Expected: `react-markdown` added to `node_modules` and `package.json` dependencies.

- [ ] **Step 2: Replace `src/lib/api.ts` with auth-aware version**

The new api.ts adds:
- `TOKEN_KEY` constant
- `getToken` / `setToken` / `clearToken` helpers (localStorage)
- Request interceptor: attaches `Authorization: Bearer <token>`
- Response interceptor: on 401, clear token and redirect to `/auth`
- Auth endpoint wrappers: `authLogin`, `authRegister`, `authLogout`, `authMe`
- Keep existing wrapper functions for AdminFlags compatibility

```typescript
import axios from 'axios'

export const TOKEN_KEY = 'auth_token'

export const http = axios.create({
  baseURL: '/api',
  headers: { 'Content-Type': 'application/json' },
})

export const getToken = (): string | null => localStorage.getItem(TOKEN_KEY)
export const setToken = (t: string) => localStorage.setItem(TOKEN_KEY, t)
export const clearToken = () => localStorage.removeItem(TOKEN_KEY)

http.interceptors.request.use((config) => {
  const token = getToken()
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

http.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err?.response?.status === 401) {
      clearToken()
      window.location.href = '/auth'
    }
    return Promise.reject(err)
  }
)

// ---- Auth ----
export interface AuthUser {
  id: number
  name: string
  email: string
  ai_enabled: boolean
  is_admin?: boolean
}

export async function authLogin(email: string, password: string): Promise<{ token: string; user: AuthUser }> {
  const { data } = await http.post('/auth/login', { email, password })
  return data
}

export async function authRegister(name: string, email: string, password: string): Promise<{ token: string; user: AuthUser }> {
  const { data } = await http.post('/auth/register', { name, email, password })
  return data
}

export async function authLogout(): Promise<void> {
  try { await http.post('/auth/logout') } catch {}
}

export async function authMe(): Promise<AuthUser> {
  const { data } = await http.get('/auth/me')
  return data?.user ?? data?.data ?? data
}

// ---- Types ----
export type QuestionType = 'single' | 'multi' | 'truefalse'

export interface Question {
  id: number
  topic: string
  type: QuestionType
  question: string
  choices: string[]
  correct_indexes?: number[]
  explanation?: string
  difficulty?: string
}

export interface TopicSummary {
  topic: string
  count: number
}

export interface QuestionStats {
  total_seen: number
  total_correct: number
  total_wrong: number
  wrong_last_7_days: number
  consecutive_correct: number
  last_seen_at: string | null
  last_correct_at: string | null
  last_wrong_at: string | null
}

export type SessionMode = 'topic' | 'mixed' | 'sr' | 'exam' | 'wrong-pool' | 'leech' | 'weakest'

export interface SessionRecord {
  id: number
  mode: SessionMode
  topic: string | null
  question_count: number
  correct_count: number
  duration_seconds: number | null
  completed: boolean
  started_at: string
  finished_at: string | null
  question_ids?: number[]
  answers?: AnswerRecord[]
}

export interface AnswerRecord {
  id: number
  session_id: number
  question_id: number
  attempt_number: number
  selected_indexes: number[]
  is_correct: boolean
  time_ms: number | null
  sr_rating: number | null
  confidence: number | null
  answered_at: string
}

export interface OverviewStats {
  questions: number
  answered: number
  percent_correct_overall: number
  percent_correct_last_7_days: number
  current_streak: number
  sr_due_today: number
  today_count: number
  leech_count: number
}

export interface FlaggedQuestion {
  id: number
  question: string
  topic: string
  type: QuestionType
  choices: string[]
  correct_indexes: number[]
  explanation: string
  difficulty: string | null
  chapter_num: number | null
  topic_label: string | null
  flag_count: number
}

export async function getFlaggedQuestions(): Promise<FlaggedQuestion[]> {
  const { data } = await http.get('/admin/flags')
  return data?.data ?? data
}

export async function dismissFlags(questionId: number): Promise<void> {
  await http.delete(`/admin/flags/${questionId}`)
}

export async function updateQuestion(
  id: number,
  body: Partial<Pick<Question, 'question' | 'choices' | 'explanation' | 'difficulty'> & { correctIndexes: number[]; topic: string; topicLabel: string }>
): Promise<Question> {
  const { data } = await http.patch(`/questions/${id}`, body)
  return data?.data ?? data
}
```

- [ ] **Step 3: Commit**

```bash
cd C:/Users/Martin/Desktop/england/frontend
git add src/lib/api.ts package.json package-lock.json
git commit -m "feat: add react-markdown, update api.ts with auth interceptor"
```

---

## Task 2: AuthContext

**Files:**
- Create: `frontend/src/auth/AuthContext.tsx`

- [ ] **Step 1: Create `src/auth/AuthContext.tsx`**

```typescript
import { createContext, useContext, useEffect, useState } from 'react'
import { authLogin, authLogout, authMe, authRegister, clearToken, getToken, setToken, type AuthUser } from '../lib/api'

interface AuthState {
  user: AuthUser | null
  loading: boolean
  login: (email: string, password: string) => Promise<void>
  register: (name: string, email: string, password: string) => Promise<void>
  logout: () => Promise<void>
  refreshUser: () => Promise<void>
}

const AuthContext = createContext<AuthState>(null as any)

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const stored = getToken()
    if (!stored) { setLoading(false); return }
    authMe()
      .then(setUser)
      .catch(() => clearToken())
      .finally(() => setLoading(false))
  }, [])

  const login = async (email: string, password: string) => {
    const res = await authLogin(email, password)
    setToken(res.token)
    setUser(res.user)
  }

  const register = async (name: string, email: string, password: string) => {
    const res = await authRegister(name, email, password)
    setToken(res.token)
    setUser(res.user)
  }

  const logout = async () => {
    await authLogout()
    clearToken()
    setUser(null)
  }

  const refreshUser = async () => {
    if (!getToken()) return
    try { setUser(await authMe()) } catch {}
  }

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout, refreshUser }}>
      {children}
    </AuthContext.Provider>
  )
}

export const useAuth = () => useContext(AuthContext)
```

- [ ] **Step 2: Commit**

```bash
cd C:/Users/Martin/Desktop/england/frontend
git add src/auth/AuthContext.tsx
git commit -m "feat: add AuthContext with JWT localStorage management"
```

---

## Task 3: Port data hooks

**Files:**
- Create: `frontend/src/data/hooks/useHome.ts`
- Create: `frontend/src/data/hooks/useQuestions.ts`
- Create: `frontend/src/data/hooks/useSession.ts`
- Create: `frontend/src/data/hooks/useAnswers.ts`
- Create: `frontend/src/data/hooks/useStats.ts`
- Create: `frontend/src/data/hooks/useSettings.ts`
- Create: `frontend/src/data/hooks/useFlags.ts`
- Create: `frontend/src/data/hooks/useAI.ts`

- [ ] **Step 1: Create `src/data/hooks/useHome.ts`**

```typescript
import { useQuery } from '@tanstack/react-query'
import { http } from '../../lib/api'

export interface OverviewStats {
  questions: number
  answered: number
  percent_correct_overall: number
  percent_correct_last_7_days: number
  current_streak: number
  sr_due_today: number
  today_count: number
  leech_count: number
}

export interface DailyStatus {
  today: number
  streak: number
  goal: number
  goalMet: boolean
}

export function useOverview() {
  return useQuery<OverviewStats>({
    queryKey: ['overview'],
    queryFn: () => http.get('/stats/overview').then((r) => r.data.data ?? r.data),
    staleTime: 30_000,
  })
}

export function useDailyStatus(
  settings: { daily_goal: number } | null | undefined,
  overview: OverviewStats | null | undefined
): DailyStatus | null {
  if (!settings || !overview) return null
  return {
    today: overview.today_count,
    streak: overview.current_streak,
    goal: settings.daily_goal,
    goalMet: overview.today_count >= settings.daily_goal,
  }
}
```

- [ ] **Step 2: Create `src/data/hooks/useQuestions.ts`**

```typescript
import { useQuery } from '@tanstack/react-query'
import { http } from '../../lib/api'

export interface Question {
  id: number
  topic: string
  type: 'single' | 'multi' | 'truefalse'
  question: string
  choices: string[]
  correct_indexes: number[]
  explanation?: string | null
  difficulty?: string | null
}

export interface TopicSummary {
  topic: string
  chapter_num: number | null
  chapter_title: string | null
  topic_label: string
  count: number
}

export interface AnswerRecord {
  id: number
  session_id: number
  question_id: number
  attempt_number: number
  selected_indexes: number[]
  is_correct: boolean
  time_ms: number | null
  confidence: number | null
  answered_at: string
}

export function useQuestion(id: number | null) {
  return useQuery<Question>({
    queryKey: ['question', id],
    queryFn: () => http.get(`/questions/${id}`).then((r) => r.data.data ?? r.data),
    enabled: id != null,
    staleTime: Infinity,
  })
}

export function useTopics() {
  return useQuery<TopicSummary[]>({
    queryKey: ['topics'],
    queryFn: () => http.get('/topics').then((r) => r.data.data ?? r.data),
    staleTime: Infinity,
  })
}

export function useWrongReview() {
  return useQuery<Question[]>({
    queryKey: ['wrong-review'],
    queryFn: () => http.get('/questions', { params: { wrong_only: true } }).then((r) => r.data.data ?? r.data),
    staleTime: 30_000,
  })
}

export function useQuestionHistory(id: number | null) {
  return useQuery<AnswerRecord[]>({
    queryKey: ['question-history', id],
    queryFn: () => http.get(`/questions/${id}/stats`).then((r) => r.data.data ?? r.data),
    enabled: id != null,
    staleTime: 30_000,
  })
}
```

- [ ] **Step 3: Create `src/data/hooks/useSession.ts`**

```typescript
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { http } from '../../lib/api'

export type SessionMode = 'topic' | 'mixed' | 'sr' | 'exam' | 'wrong-pool' | 'leech' | 'weakest'

export interface SessionRecord {
  id: number
  mode: SessionMode
  topics: string[] | null
  question_count: number
  correct_count: number
  duration_seconds: number | null
  completed: boolean
  started_at: string
  finished_at: string | null
}

export interface SessionWithQuestions {
  session: SessionRecord
  question_ids: number[]
}

export function useSession(id: number | null) {
  return useQuery<SessionRecord>({
    queryKey: ['session', id],
    queryFn: () => http.get(`/sessions/${id}`).then((r) => r.data.data ?? r.data),
    enabled: id != null,
    staleTime: Infinity,
  })
}

export function useCreateSession() {
  return useMutation({
    mutationFn: (payload: { mode: SessionMode; topics?: string[]; question_count?: number }) =>
      http.post('/sessions', payload).then((r) => r.data.data as SessionWithQuestions),
  })
}

export function useFinishSession() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, duration_seconds }: { id: number; duration_seconds: number }) =>
      http.post(`/sessions/${id}/finish`, { duration_seconds }).then((r) => r.data.data as SessionRecord),
    onSuccess: (data, { id }) => {
      qc.setQueryData(['session', id], (old: any) => ({ ...old, ...data }))
      qc.invalidateQueries({ queryKey: ['overview'] })
      qc.invalidateQueries({ queryKey: ['stats'] })
      qc.invalidateQueries({ queryKey: ['wrong-review'] })
    },
  })
}
```

- [ ] **Step 4: Create `src/data/hooks/useAnswers.ts`**

```typescript
import { useMutation } from '@tanstack/react-query'
import { http } from '../../lib/api'

export interface SubmitAnswerResult {
  id: number
  is_correct: boolean
  correct_indexes: number[]
  explanation: string | null
}

export function useSubmitAnswer() {
  return useMutation({
    mutationFn: (payload: { session_id: number; question_id: number; selected_indexes: number[]; time_ms?: number }) =>
      http.post('/answers', payload).then((r) => r.data.data as SubmitAnswerResult),
  })
}

export function useUpdateConfidence() {
  return useMutation({
    mutationFn: ({ answerId, confidence }: { answerId: number; confidence: number }) =>
      http.patch(`/answers/${answerId}/confidence`, { confidence }).then((r) => r.data.data),
  })
}
```

- [ ] **Step 5: Create `src/data/hooks/useStats.ts`**

```typescript
import { useQuery } from '@tanstack/react-query'
import { http } from '../../lib/api'

export interface TopicAccuracy {
  topic: string
  total_questions: number
  answered: number
  attempts: number
  correct: number
  wrong: number
  accuracy: number
  coverage: number
}

export function useByTopic() {
  return useQuery<TopicAccuracy[]>({
    queryKey: ['stats', 'by-topic'],
    queryFn: () => http.get('/stats/by-topic').then((r) => r.data.data ?? r.data),
    staleTime: 60_000,
  })
}
```

- [ ] **Step 6: Create `src/data/hooks/useSettings.ts`**

```typescript
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { http } from '../../lib/api'

export interface UserSettings {
  id: number
  daily_goal: number
  ask_confidence: boolean
  tts_auto: boolean
  theme: string
  active_library_id: string
}

export function useSettings() {
  return useQuery<UserSettings>({
    queryKey: ['settings'],
    queryFn: () => http.get('/settings').then((r) => r.data.data ?? r.data),
    staleTime: 60_000,
  })
}

export function useUpdateSettings() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (patch: Partial<Omit<UserSettings, 'id'>>) =>
      http.patch('/settings', patch).then((r) => r.data.data as UserSettings),
    onSuccess: (data, variables) => {
      qc.setQueryData(['settings'], data)
      if (variables.active_library_id !== undefined) {
        qc.invalidateQueries({ queryKey: ['topics'] })
        qc.invalidateQueries({ queryKey: ['overview'] })
        qc.invalidateQueries({ queryKey: ['stats'] })
      }
    },
  })
}
```

- [ ] **Step 7: Create `src/data/hooks/useFlags.ts`**

```typescript
import { useMutation } from '@tanstack/react-query'
import { http } from '../../lib/api'

export function useFlagQuestion() {
  return useMutation({
    mutationFn: (questionId: number) => http.post('/flags', { question_id: questionId }),
    onError: (err: any) => { if (err?.response?.status === 409) return },
  })
}

export function useUnflagQuestion() {
  return useMutation({
    mutationFn: (questionId: number) => http.delete(`/flags/${questionId}`),
  })
}
```

- [ ] **Step 8: Create `src/data/hooks/useAI.ts`**

```typescript
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { http } from '../../lib/api'

export interface ChatMsg {
  role: 'user' | 'assistant'
  content: string
}

export function useConversation(questionId: number | null) {
  return useQuery<ChatMsg[] | null>({
    queryKey: ['ai-conversation', questionId],
    queryFn: () => http.get(`/ai/conversations/${questionId}`).then((r) => r.data.data),
    enabled: questionId != null,
    staleTime: Infinity,
  })
}

export function useSendMessage() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ question_id, messages }: { question_id: number; messages: ChatMsg[] }) =>
      http.post('/ai/explain', { question_id, messages }).then((r) => r.data.data.message as string),
    onSuccess: (_, { question_id }) => {
      qc.invalidateQueries({ queryKey: ['ai-conversation', question_id] })
    },
  })
}
```

- [ ] **Step 9: Commit**

```bash
cd C:/Users/Martin/Desktop/england/frontend
git add src/data/
git commit -m "feat: port data hooks from mobile (useHome, useQuestions, useSession, useAnswers, useStats, useSettings, useFlags, useAI)"
```

---

## Task 4: Update App.tsx with auth guard and new routes

**Files:**
- Modify: `frontend/src/main.tsx`
- Modify: `frontend/src/App.tsx`
- Create: `frontend/src/lib/libraries.ts`

- [ ] **Step 1: Create `src/lib/libraries.ts`** (metadata only, no full question JSON)

```typescript
export interface Library {
  id: string
  name: string
  questionCount: number
}

export const LIBRARIES: Library[] = [
  { id: 'england', name: 'Life in the UK', questionCount: 183 },
  { id: 'curated', name: 'Life in the UK (Curated)', questionCount: 183 },
]
```

- [ ] **Step 2: Wrap `main.tsx` with `AuthProvider`**

Read `src/main.tsx` first, then update it to wrap the app:

```typescript
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { AuthProvider } from './auth/AuthContext'
import './index.css'
import App from './App.tsx'

const queryClient = new QueryClient()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <App />
        </AuthProvider>
      </QueryClientProvider>
    </BrowserRouter>
  </StrictMode>,
)
```

- [ ] **Step 3: Rewrite `src/App.tsx` with auth guard + all routes**

```typescript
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
```

- [ ] **Step 4: Commit**

```bash
cd C:/Users/Martin/Desktop/england/frontend
git add src/main.tsx src/App.tsx src/lib/libraries.ts
git commit -m "feat: add auth guard, update routes (Settings, Explain, Auth)"
```

---

## Task 5: Auth page

**Files:**
- Create: `frontend/src/pages/Auth.tsx`

- [ ] **Step 1: Create `src/pages/Auth.tsx`**

```typescript
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'

export default function Auth() {
  const { login, register } = useAuth()
  const navigate = useNavigate()
  const [mode, setMode] = useState<'login' | 'register'>('login')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    if (!email || !password || (mode === 'register' && !name)) {
      setError('Please fill in all fields')
      return
    }
    setBusy(true)
    try {
      if (mode === 'login') {
        await login(email, password)
      } else {
        await register(name, email, password)
      }
      navigate('/')
    } catch (e: any) {
      const data = e?.response?.data
      const msg =
        data?.error ??
        (Array.isArray(data?.errors) ? data.errors.map((x: any) => x.message).join('\n') : null) ??
        'Something went wrong'
      setError(msg)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-900 px-4">
      <div className="w-full max-w-sm">
        <h1 className="text-3xl font-bold text-center text-slate-900 dark:text-white mb-2">Life in the UK</h1>
        <p className="text-center text-slate-500 dark:text-slate-400 mb-8 text-sm">
          {mode === 'login' ? 'Sign in to continue' : 'Create your account'}
        </p>

        <form onSubmit={submit} className="space-y-4">
          {mode === 'register' && (
            <input
              className="w-full border border-slate-300 dark:border-slate-600 rounded-xl px-4 py-3 bg-white dark:bg-slate-800 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              placeholder="Name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              autoComplete="name"
            />
          )}
          <input
            className="w-full border border-slate-300 dark:border-slate-600 rounded-xl px-4 py-3 bg-white dark:bg-slate-800 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            placeholder="Email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="email"
          />
          <input
            className="w-full border border-slate-300 dark:border-slate-600 rounded-xl px-4 py-3 bg-white dark:bg-slate-800 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            placeholder="Password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
          />

          {error && (
            <p className="text-red-500 text-sm whitespace-pre-line">{error}</p>
          )}

          <button
            type="submit"
            disabled={busy}
            className="w-full bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white rounded-xl py-3 font-semibold transition"
          >
            {busy ? 'Please wait…' : mode === 'login' ? 'Sign in' : 'Create account'}
          </button>
        </form>

        <button
          onClick={() => { setMode(mode === 'login' ? 'register' : 'login'); setError(null) }}
          className="mt-4 w-full text-center text-indigo-600 dark:text-indigo-400 text-sm"
        >
          {mode === 'login' ? "Don't have an account? Register" : 'Already have an account? Sign in'}
        </button>
      </div>
    </div>
  )
}
```

- [ ] **Step 2: Commit**

```bash
cd C:/Users/Martin/Desktop/england/frontend
git add src/pages/Auth.tsx
git commit -m "feat: add Auth page (login/register)"
```

---

## Task 6: Home page rewrite

**Files:**
- Modify: `frontend/src/pages/Home.tsx`

- [ ] **Step 1: Rewrite `src/pages/Home.tsx`**

```typescript
import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { useOverview, useDailyStatus } from '../data/hooks/useHome'
import { useSettings } from '../data/hooks/useSettings'

export default function Home() {
  const qc = useQueryClient()
  const { data: stats, isLoading } = useOverview()
  const { data: settings } = useSettings()
  const daily = useDailyStatus(settings, stats)
  const dailyPct = daily ? Math.min(100, (100 * daily.today) / Math.max(1, daily.goal)) : 0
  const leeches = stats?.leech_count ?? 0

  useEffect(() => {
    const refresh = () => qc.invalidateQueries({ queryKey: ['overview'] })
    window.addEventListener('focus', refresh)
    return () => window.removeEventListener('focus', refresh)
  }, [qc])

  if (isLoading) {
    return <div className="flex justify-center py-20"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600" /></div>
  }

  const tiles = [
    { label: 'Total Questions', value: stats?.questions ?? '—', hint: 'in the bank' },
    { label: 'Answered', value: stats?.answered ?? '—', hint: `of ${stats?.questions ?? '—'}` },
    { label: '% Correct', value: stats ? `${Math.round(stats.percent_correct_overall)}%` : '—', hint: 'all time' },
    { label: 'Due Today', value: stats?.sr_due_today ?? '—', hint: 'spaced repetition' },
    { label: 'Leeches', value: leeches, hint: '3+ wrongs', accent: leeches > 0 ? 'text-red-500' : undefined },
    { label: 'Streak', value: daily?.streak ?? '—', hint: 'days in a row' },
  ]

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-slate-900 dark:text-white">Life in the UK</h1>
        <p className="text-slate-500 dark:text-slate-400 mt-1 text-sm">Track progress and prepare for the test.</p>
      </div>

      {daily && (
        <div className={`rounded-2xl border-2 p-4 bg-white dark:bg-slate-800 ${daily.goalMet ? 'border-green-500' : 'border-slate-200 dark:border-slate-700'}`}>
          <p className="text-xs uppercase tracking-wide text-slate-500 dark:text-slate-400">Today</p>
          <p className="text-3xl font-bold text-slate-900 dark:text-white mt-1">{daily.today} / {daily.goal}</p>
          <div className="h-2 rounded-full bg-slate-200 dark:bg-slate-700 mt-3">
            <div
              className={`h-2 rounded-full transition-all ${daily.goalMet ? 'bg-green-500' : 'bg-indigo-600'}`}
              style={{ width: `${dailyPct}%` }}
            />
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-2">🔥 {daily.streak}-day streak</p>
        </div>
      )}

      <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
        {tiles.map((t) => (
          <div key={t.label} className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-4">
            <p className="text-xs uppercase tracking-wide text-slate-500 dark:text-slate-400">{t.label}</p>
            <p className={`text-3xl font-bold mt-1 ${t.accent ?? 'text-slate-900 dark:text-white'}`}>{t.value}</p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">{t.hint}</p>
          </div>
        ))}
      </div>

      <div className="flex flex-col gap-3">
        <Link to="/study" className="w-full bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl py-4 text-center font-semibold text-base transition">
          Start Studying
        </Link>
        {leeches > 0 && (
          <Link to="/study?focus=leech" className="w-full bg-red-500 hover:bg-red-600 text-white rounded-xl py-4 text-center font-semibold text-base transition">
            Drill {leeches} Leech{leeches === 1 ? '' : 'es'}
          </Link>
        )}
        <Link to="/stats" className="w-full border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-900 dark:text-white rounded-xl py-4 text-center font-medium text-base transition">
          View Stats
        </Link>
        <Link to="/review" className="w-full border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-900 dark:text-white rounded-xl py-4 text-center font-medium text-base transition">
          Review Wrong
        </Link>
        <Link to="/settings" className="w-full border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-900 dark:text-white rounded-xl py-4 text-center font-medium text-base transition">
          Settings
        </Link>
      </div>
    </div>
  )
}
```

- [ ] **Step 2: Commit**

```bash
cd C:/Users/Martin/Desktop/england/frontend
git add src/pages/Home.tsx
git commit -m "feat: rewrite Home page with daily goal, streak, leeches"
```

---

## Task 7: Study page rewrite + TopicDrillSelector component

**Files:**
- Create: `frontend/src/components/TopicDrillSelector.tsx`
- Modify: `frontend/src/pages/Study.tsx`

- [ ] **Step 1: Create `src/components/TopicDrillSelector.tsx`**

```typescript
import type { TopicSummary } from '../data/hooks/useQuestions'

interface Props {
  topics: TopicSummary[]
  selected: string[]
  onChange: (selected: string[]) => void
}

export default function TopicDrillSelector({ topics, selected, onChange }: Props) {
  const toggle = (topic: string) => {
    onChange(selected.includes(topic) ? selected.filter((t) => t !== topic) : [...selected, topic])
  }

  return (
    <div className="flex flex-wrap gap-2">
      {topics.map((t) => {
        const active = selected.includes(t.topic)
        return (
          <button
            key={t.topic}
            onClick={() => toggle(t.topic)}
            className={`px-3 py-1.5 rounded-lg text-sm border transition ${
              active
                ? 'bg-indigo-600 border-indigo-600 text-white'
                : 'border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700'
            }`}
          >
            {t.topic_label || t.topic}
          </button>
        )
      })}
    </div>
  )
}
```

- [ ] **Step 2: Rewrite `src/pages/Study.tsx`**

```typescript
import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useTopics } from '../data/hooks/useQuestions'
import { useCreateSession, type SessionMode } from '../data/hooks/useSession'
import { useOverview } from '../data/hooks/useHome'
import TopicDrillSelector from '../components/TopicDrillSelector'

export default function Study() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const [selectedTopics, setSelectedTopics] = useState<string[]>([])
  const [topicCount, setTopicCount] = useState(10)
  const [mixedCount, setMixedCount] = useState(20)
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const { data: topics = [], isLoading: topicsLoading } = useTopics()
  const { data: overview } = useOverview()
  const dueToday = overview?.sr_due_today ?? 0
  const leeches = overview?.leech_count ?? 0
  const createSession = useCreateSession()

  const start = async (mode: SessionMode, payload: { topics?: string[]; question_count: number }) => {
    setError(null)
    setBusy(mode)
    try {
      const result = await createSession.mutateAsync({ mode, ...payload })
      if (!result.question_ids.length) {
        setError('No questions match that selection.')
        return
      }
      navigate(`/session/${result.session.id}`, { state: { question_ids: result.question_ids } })
    } catch (e: any) {
      setError(e?.response?.data?.error ?? e?.message ?? 'Could not start session')
    } finally {
      setBusy(null)
    }
  }

  const Counter = ({ value, onChange, min = 5, max = 50, step = 5 }: { value: number; onChange: (n: number) => void; min?: number; max?: number; step?: number }) => (
    <div className="flex items-center gap-4">
      <button onClick={() => onChange(Math.max(min, value - step))} className="w-10 h-10 border border-slate-200 dark:border-slate-600 rounded-lg flex items-center justify-center text-slate-900 dark:text-white hover:bg-slate-50 dark:hover:bg-slate-700 text-xl font-semibold">−</button>
      <span className="text-lg font-semibold text-slate-900 dark:text-white w-8 text-center">{value}</span>
      <button onClick={() => onChange(Math.min(max, value + step))} className="w-10 h-10 border border-slate-200 dark:border-slate-600 rounded-lg flex items-center justify-center text-slate-900 dark:text-white hover:bg-slate-50 dark:hover:bg-slate-700 text-xl font-semibold">+</button>
    </div>
  )

  const StartBtn = ({ label, mode, payload, disabled = false }: { label: string; mode: SessionMode; payload: { topics?: string[]; question_count: number }; disabled?: boolean }) => (
    <button
      disabled={disabled || busy === mode}
      onClick={() => start(mode, payload)}
      className="mt-2 w-full bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 text-white rounded-xl py-3 font-semibold transition"
    >
      {busy === mode ? '…' : label}
    </button>
  )

  if (topicsLoading) return <div className="flex justify-center py-20"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600" /></div>

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Study</h1>
      {error && <p className="text-red-500 text-sm">{error}</p>}

      {/* Topic Drill */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-4 space-y-3">
        <h2 className="text-lg font-bold text-slate-900 dark:text-white">Topic Drill</h2>
        <p className="text-sm text-slate-500 dark:text-slate-400">Topic</p>
        <TopicDrillSelector topics={topics} selected={selectedTopics} onChange={setSelectedTopics} />
        <p className="text-sm text-slate-500 dark:text-slate-400">Questions: {topicCount}</p>
        <Counter value={topicCount} onChange={setTopicCount} />
        <StartBtn label="Start Drill" mode="topic" payload={{ topics: selectedTopics, question_count: topicCount }} disabled={selectedTopics.length === 0} />
      </div>

      {/* Mixed Random */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-4 space-y-3">
        <h2 className="text-lg font-bold text-slate-900 dark:text-white">Mixed Random</h2>
        <p className="text-sm text-slate-500 dark:text-slate-400">Questions across all topics.</p>
        <p className="text-sm text-slate-500 dark:text-slate-400">Questions: {mixedCount}</p>
        <Counter value={mixedCount} onChange={setMixedCount} />
        <StartBtn label="Start Mixed" mode="mixed" payload={{ question_count: mixedCount }} />
      </div>

      {/* Spaced Repetition */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-4 space-y-3">
        <h2 className="text-lg font-bold text-slate-900 dark:text-white">Spaced Repetition</h2>
        <p className="text-sm text-slate-500 dark:text-slate-400">Due today: {dueToday}</p>
        <StartBtn label="Start SR Review" mode="sr" payload={{ question_count: Math.max(1, dueToday || 20) }} disabled={dueToday === 0} />
      </div>

      {/* Exam Simulator */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-4 space-y-3">
        <h2 className="text-lg font-bold text-slate-900 dark:text-white">Exam Simulator</h2>
        <p className="text-sm text-slate-500 dark:text-slate-400">24 questions · pass at 75%.</p>
        <StartBtn label="Start Exam" mode="exam" payload={{ question_count: 24 }} />
      </div>

      {/* Wrong Pool */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-4 space-y-3">
        <h2 className="text-lg font-bold text-slate-900 dark:text-white">Wrong Pool</h2>
        <p className="text-sm text-slate-500 dark:text-slate-400">Re-attempt questions you got wrong.</p>
        <StartBtn label="Drill Wrongs" mode="wrong-pool" payload={{ question_count: 20 }} />
      </div>

      {/* Leeches */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-4 space-y-3">
        <h2 className="text-lg font-bold text-slate-900 dark:text-white">Leeches</h2>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          {leeches} question{leeches === 1 ? '' : 's'} wrong 3+ times. These are the ones costing you the test.
        </p>
        <StartBtn label="Drill Leeches" mode="leech" payload={{ question_count: Math.max(1, Math.min(leeches, 20)) }} disabled={leeches === 0} />
      </div>
    </div>
  )
}
```

- [ ] **Step 3: Commit**

```bash
cd C:/Users/Martin/Desktop/england/frontend
git add src/components/TopicDrillSelector.tsx src/pages/Study.tsx
git commit -m "feat: rewrite Study page with 6 session modes and TopicDrillSelector"
```

---

## Task 8: Session page rewrite

**Files:**
- Modify: `frontend/src/pages/Session.tsx`

The Session page is the most complex. It handles: question loading from router state, shuffled choices, TTS via Web Speech API, flag toggle, answer submission, correct/wrong highlighting, explanation + AI explain link, confidence rating, and progress.

- [ ] **Step 1: Rewrite `src/pages/Session.tsx`**

```typescript
import { useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import { useQuestion } from '../data/hooks/useQuestions'
import { useSubmitAnswer, useUpdateConfidence } from '../data/hooks/useAnswers'
import { useSettings, useUpdateSettings } from '../data/hooks/useSettings'
import { useFlagQuestion, useUnflagQuestion } from '../data/hooks/useFlags'
import { useAuth } from '../auth/AuthContext'

export default function Session() {
  const { id } = useParams<{ id: string }>()
  const sessionId = Number(id)
  const location = useLocation()
  const navigate = useNavigate()
  const { user } = useAuth()

  const questionIds: number[] = location.state?.question_ids ?? []
  const [idx, setIdx] = useState(0)
  const [shuffleMap, setShuffleMap] = useState<number[]>([])
  const [selected, setSelected] = useState<number[]>([])
  const [submitted, setSubmitted] = useState<null | { answer_id: number; is_correct: boolean; correct_indexes: number[]; explanation: string | null }>(null)
  const [tStart, setTStart] = useState(Date.now())
  const [correctCount, setCorrectCount] = useState(0)
  const [confidenceSet, setConfidenceSet] = useState<number | null>(null)
  const [flagged, setFlagged] = useState(false)
  const [ttsActive, setTtsActive] = useState(false)
  const loadedQidRef = useRef<number | null>(null)

  const currentQid = questionIds[idx] ?? null
  const { data: question, isLoading: qLoading } = useQuestion(currentQid)
  const { data: settings } = useSettings()
  const updateSettings = useUpdateSettings()
  const submitAnswer = useSubmitAnswer()
  const updateConfidence = useUpdateConfidence()
  const flagMutation = useFlagQuestion()
  const unflagMutation = useUnflagQuestion()

  const askConf = settings?.ask_confidence ?? false
  const total = questionIds.length
  const displayChoices = question ? shuffleMap.map((orig) => question.choices[orig]) : []
  const selectedOriginal = selected.map((di) => shuffleMap[di])
  const correctDisplayIndexes = submitted ? submitted.correct_indexes.map((orig) => shuffleMap.indexOf(orig)) : []
  const progressPct = total ? ((idx + (submitted ? 1 : 0)) / total) * 100 : 0
  const isMulti = question?.type === 'multi'

  const speak = (text: string) => {
    if (!window.speechSynthesis) return
    window.speechSynthesis.cancel()
    const utt = new SpeechSynthesisUtterance(text)
    utt.lang = 'en-GB'
    window.speechSynthesis.speak(utt)
  }

  const speakQuestion = (choices: string[]) => {
    if (!question) return
    const text = `${question.question}. ${choices.map((c, i) => `Option ${String.fromCharCode(65 + i)}: ${c}.`).join(' ')}`
    speak(text)
  }

  const speakResult = (res: { is_correct: boolean; explanation: string | null }) => {
    const verdict = res.is_correct ? 'Correct.' : 'Incorrect.'
    speak(res.explanation ? `${verdict} ${res.explanation}` : verdict)
  }

  useEffect(() => {
    if (!question) return
    if (loadedQidRef.current === question.id) return
    loadedQidRef.current = question.id
    setSelected([])
    setSubmitted(null)
    setConfidenceSet(null)
    setFlagged(false)
    setTStart(Date.now())
    const map = question.choices.map((_, i) => i).sort(() => Math.random() - 0.5)
    setShuffleMap(map)
    if (settings?.tts_auto) speakQuestion(map.map((orig) => question.choices[orig]))
    return () => window.speechSynthesis?.cancel()
  }, [question?.id])

  const toggle = (i: number) => {
    if (submitted) return
    setSelected((s) => isMulti ? (s.includes(i) ? s.filter((x) => x !== i) : [...s, i]) : [i])
  }

  const onSubmit = async () => {
    if (!question || submitted || !selected.length) return
    const res = await submitAnswer.mutateAsync({
      session_id: sessionId,
      question_id: question.id,
      selected_indexes: selectedOriginal,
      time_ms: Date.now() - tStart,
    })
    const result = { answer_id: res.id, is_correct: res.is_correct, correct_indexes: res.correct_indexes, explanation: res.explanation }
    setSubmitted(result)
    if (res.is_correct) setCorrectCount((c) => c + 1)
    if (settings?.tts_auto) speakResult(result)
  }

  const onNext = () => {
    window.speechSynthesis?.cancel()
    if (idx + 1 >= total) {
      navigate(`/session/${sessionId}/result`)
    } else {
      setIdx(idx + 1)
    }
  }

  const onFlag = () => {
    if (!question) return
    if (flagged) { setFlagged(false); unflagMutation.mutate(question.id) }
    else { setFlagged(true); flagMutation.mutate(question.id) }
  }

  const onTts = () => {
    if (!question) return
    if (ttsActive) {
      window.speechSynthesis?.cancel()
      setTtsActive(false)
      updateSettings.mutate({ tts_auto: false })
    } else {
      setTtsActive(true)
      updateSettings.mutate({ tts_auto: true })
      if (submitted) speakResult(submitted)
      else speakQuestion(displayChoices)
    }
  }

  if (qLoading || !question) {
    return <div className="flex justify-center py-20"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600" /></div>
  }

  return (
    <div className="space-y-4">
      {/* Progress bar */}
      <div className="h-1.5 rounded-full bg-slate-200 dark:bg-slate-700">
        <div className="h-1.5 rounded-full bg-indigo-600 transition-all" style={{ width: `${progressPct}%` }} />
      </div>

      <p className="text-xs text-slate-500 dark:text-slate-400">
        {idx + 1} / {total} · {correctCount} correct · {question.topic}
      </p>

      {/* Question row */}
      <div className="flex items-start gap-2">
        <p className="flex-1 text-lg font-semibold text-slate-900 dark:text-white leading-snug">{question.question}</p>
        <button
          onClick={onTts}
          className={`w-10 h-10 flex-shrink-0 border rounded-lg flex items-center justify-center text-lg transition ${
            ttsActive ? 'border-indigo-600 bg-indigo-600/10' : 'border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-800'
          }`}
        >
          {ttsActive ? '🔊' : '🔇'}
        </button>
        <button
          onClick={onFlag}
          className={`w-10 h-10 flex-shrink-0 border rounded-lg flex items-center justify-center text-sm font-bold transition ${
            flagged ? 'border-amber-500 bg-amber-500 text-white' : 'border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-500'
          }`}
        >
          ⚑
        </button>
      </div>

      {isMulti && <p className="text-sm text-amber-500 font-medium">Select all that apply.</p>}

      {/* Choices */}
      <div className="space-y-2.5">
        {displayChoices.map((c, i) => {
          const isSel = selected.includes(i)
          const isCorrect = correctDisplayIndexes.includes(i)
          const isWrong = submitted && isSel && !isCorrect
          let cls = 'border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-800'
          if (submitted) {
            if (isCorrect) cls = 'border-green-500 bg-green-50 dark:bg-green-900/20'
            else if (isWrong) cls = 'border-red-500 bg-red-50 dark:bg-red-900/20'
          } else if (isSel) {
            cls = 'border-indigo-500 bg-indigo-50 dark:bg-indigo-900/20'
          }
          return (
            <button
              key={i}
              onClick={() => toggle(i)}
              className={`w-full text-left border rounded-xl p-4 transition ${cls}`}
            >
              <span className="text-sm text-slate-900 dark:text-white leading-snug">{c}</span>
            </button>
          )
        })}
      </div>

      {/* Explanation */}
      {submitted && (
        <div className={`rounded-xl border p-4 space-y-2 ${submitted.is_correct ? 'border-green-500 bg-green-50 dark:bg-green-900/20' : 'border-red-500 bg-red-50 dark:bg-red-900/20'}`}>
          <p className={`text-sm font-bold ${submitted.is_correct ? 'text-green-600 dark:text-green-400' : 'text-red-600 dark:text-red-400'}`}>
            {submitted.is_correct ? 'Correct' : 'Incorrect'}
          </p>
          {submitted.explanation && <p className="text-sm text-slate-700 dark:text-slate-300">{submitted.explanation}</p>}
          {user?.ai_enabled ? (
            <button
              onClick={() => navigate(`/explain/${question.id}`)}
              className="mt-1 border border-indigo-500 text-indigo-600 dark:text-indigo-400 text-sm font-bold rounded-lg px-3 py-2 hover:bg-indigo-50 dark:hover:bg-indigo-900/20 transition"
            >
              ✨ Explain with AI
            </button>
          ) : (
            <p className="text-xs text-slate-500 dark:text-slate-400">AI not enabled for your account</p>
          )}
        </div>
      )}

      {/* Confidence */}
      {submitted && askConf && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-4 space-y-2">
          <p className="text-xs text-slate-500 dark:text-slate-400">How sure were you?</p>
          <div className="flex gap-2">
            {[{ v: 1, label: 'Guessed' }, { v: 2, label: 'Unsure' }, { v: 3, label: 'Certain' }].map((c) => (
              <button
                key={c.v}
                onClick={async () => {
                  setConfidenceSet(c.v)
                  if (submitted) await updateConfidence.mutateAsync({ answerId: submitted.answer_id, confidence: c.v })
                }}
                className={`flex-1 border rounded-xl py-2.5 text-sm font-semibold transition ${
                  confidenceSet === c.v
                    ? 'border-indigo-600 bg-indigo-600 text-white'
                    : 'border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                }`}
              >
                {c.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Submit / Next */}
      {!submitted ? (
        <button
          disabled={!selected.length}
          onClick={onSubmit}
          className="w-full bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 text-white rounded-xl py-4 font-semibold transition"
        >
          Submit
        </button>
      ) : (
        <button
          onClick={onNext}
          className="w-full bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl py-4 font-semibold transition"
        >
          {idx + 1 >= total ? 'Finish' : 'Next'}
        </button>
      )}
    </div>
  )
}
```

- [ ] **Step 2: Commit**

```bash
cd C:/Users/Martin/Desktop/england/frontend
git add src/pages/Session.tsx
git commit -m "feat: rewrite Session page with shuffle, TTS, flag, confidence, AI explain"
```

---

## Task 9: Result page rewrite

**Files:**
- Modify: `frontend/src/pages/Result.tsx`

The Result page finishes the session, shows score/pass-fail, lists each answer with correct/wrong, and has a "Drill weak topics" button for exam mode.

- [ ] **Step 1: Rewrite `src/pages/Result.tsx`**

```typescript
import { useEffect, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useSession, useFinishSession, useCreateSession } from '../data/hooks/useSession'
import { useQuestion, type AnswerRecord } from '../data/hooks/useQuestions'
import { http } from '../lib/api'

function AnswerRow({ answer }: { answer: AnswerRecord & { question_id: number } }) {
  const { data: q } = useQuestion(answer.question_id)
  if (!q) return null
  return (
    <div className={`border-l-4 rounded-xl border border-slate-200 dark:border-slate-700 p-3 space-y-1 ${answer.is_correct ? 'border-l-green-500' : 'border-l-red-500'}`}>
      <p className="text-sm font-medium text-slate-900 dark:text-white">{q.question}</p>
      <p className={`text-xs font-bold ${answer.is_correct ? 'text-green-600 dark:text-green-400' : 'text-red-500'}`}>
        {answer.is_correct ? 'CORRECT' : 'WRONG'}
      </p>
      <p className="text-xs text-slate-500 dark:text-slate-400">Your answer: {answer.selected_indexes.map((i) => q.choices[i]).join(', ')}</p>
      {!answer.is_correct && (
        <p className="text-xs text-green-600 dark:text-green-400">Correct: {q.correct_indexes.map((i) => q.choices[i]).join(', ')}</p>
      )}
    </div>
  )
}

export default function Result() {
  const { id } = useParams<{ id: string }>()
  const sid = Number(id)
  const navigate = useNavigate()
  const { data: session, isLoading } = useSession(sid)
  const finishSession = useFinishSession()
  const createSession = useCreateSession()
  const startedAt = useRef(Date.now())
  const [answers, setAnswers] = useState<(AnswerRecord & { question_id: number })[]>([])

  useEffect(() => {
    if (session && !session.completed) {
      const duration = Math.round((Date.now() - startedAt.current) / 1000)
      finishSession.mutate({ id: sid, duration_seconds: duration })
    }
  }, [session?.id])

  useEffect(() => {
    if (!session) return
    ;(async () => {
      const res = await http.get(`/sessions/${sid}`)
      const data = res.data.data ?? res.data
      setAnswers(data.answers ?? [])
    })()
  }, [session?.id])

  const drillWeak = async () => {
    const result = await createSession.mutateAsync({ mode: 'weakest', question_count: 10 })
    if (!result.question_ids.length) {
      navigate('/')
    } else {
      navigate(`/session/${result.session.id}`, { state: { question_ids: result.question_ids } })
    }
  }

  if (isLoading || !session) {
    return <div className="flex justify-center py-20"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600" /></div>
  }

  const total = session.question_count
  const correct = session.correct_count
  const pct = total ? Math.round((100 * correct) / total) : 0
  const passed = session.mode === 'exam' ? pct >= 75 : null

  return (
    <div className="space-y-4">
      {/* Summary card */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-6 flex flex-col items-center gap-1 text-center">
        <p className="text-sm font-bold tracking-widest text-slate-500 dark:text-slate-400 uppercase">{session.mode}</p>
        <p className="text-4xl font-bold text-slate-900 dark:text-white">{correct} / {total}</p>
        <p className={`text-2xl font-bold ${pct >= 75 ? 'text-green-500' : 'text-red-500'}`}>{pct}%</p>
        {passed !== null && (
          <p className={`text-xl font-extrabold ${passed ? 'text-green-500' : 'text-red-500'}`}>
            {passed ? 'PASS' : 'FAIL'}
          </p>
        )}
        {session.duration_seconds != null && (
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Duration: {Math.floor(session.duration_seconds / 60)}m {session.duration_seconds % 60}s
          </p>
        )}
      </div>

      <h2 className="text-lg font-bold text-slate-900 dark:text-white">Answers</h2>
      {answers.map((a) => <AnswerRow key={a.id} answer={a} />)}

      {session.mode === 'exam' && (
        <button onClick={drillWeak} className="w-full bg-amber-500 hover:bg-amber-600 text-white rounded-xl py-4 font-semibold transition">
          Drill weak topics (10 Qs)
        </button>
      )}

      <button onClick={() => navigate('/')} className="w-full bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl py-4 font-semibold transition">
        Back to Home
      </button>
    </div>
  )
}
```

- [ ] **Step 2: Commit**

```bash
cd C:/Users/Martin/Desktop/england/frontend
git add src/pages/Result.tsx
git commit -m "feat: rewrite Result page with per-answer review, pass/fail, drill weak"
```

---

## Task 10: Stats page rewrite

**Files:**
- Modify: `frontend/src/pages/Stats.tsx`

- [ ] **Step 1: Rewrite `src/pages/Stats.tsx`**

```typescript
import { useEffect } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useOverview } from '../data/hooks/useHome'
import { useByTopic } from '../data/hooks/useStats'

function Bar({ value, color }: { value: number; color: string }) {
  return (
    <div className="h-1.5 rounded-full bg-slate-200 dark:bg-slate-700 mt-1">
      <div className={`h-1.5 rounded-full ${color}`} style={{ width: `${Math.max(0, Math.min(100, value))}%` }} />
    </div>
  )
}

export default function Stats() {
  const qc = useQueryClient()
  const { data: ov } = useOverview()
  const { data: byTopic = [], isLoading } = useByTopic()

  useEffect(() => {
    qc.invalidateQueries({ queryKey: ['stats'] })
    qc.invalidateQueries({ queryKey: ['overview'] })
  }, [])

  const accColor = (pct: number, attempts: number) => {
    if (attempts === 0) return 'bg-slate-400'
    if (pct >= 75) return 'bg-green-500'
    if (pct >= 50) return 'bg-amber-500'
    return 'bg-red-500'
  }

  const accTextColor = (pct: number, attempts: number) => {
    if (attempts === 0) return 'text-slate-400'
    if (pct >= 75) return 'text-green-500'
    if (pct >= 50) return 'text-amber-500'
    return 'text-red-500'
  }

  if (isLoading) return <div className="flex justify-center py-20"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600" /></div>

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Stats</h1>

      <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
        {[
          ['Total Questions', ov?.questions ?? '—'],
          ['Answered', ov?.answered ?? '—'],
          ['% Correct (all time)', ov ? `${Math.round(ov.percent_correct_overall)}%` : '—'],
          ['% Correct (7 days)', ov ? `${Math.round(ov.percent_correct_last_7_days)}%` : '—'],
          ['Streak', ov?.current_streak ?? '—'],
          ['Due Today', ov?.sr_due_today ?? '—'],
        ].map(([k, v]) => (
          <div key={String(k)} className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-3">
            <p className="text-xs uppercase tracking-wide text-slate-500 dark:text-slate-400">{k}</p>
            <p className="text-2xl font-bold text-slate-900 dark:text-white mt-1">{v}</p>
          </div>
        ))}
      </div>

      <h2 className="text-lg font-bold text-slate-900 dark:text-white">By Topic</h2>
      <div className="space-y-3">
        {byTopic.map((r) => (
          <div key={r.topic} className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-4 space-y-2">
            <div className="flex justify-between items-center">
              <p className="font-bold text-slate-900 dark:text-white text-sm flex-1 pr-2">{r.topic}</p>
              <p className={`text-lg font-extrabold ${accTextColor(r.accuracy, r.attempts)}`}>
                {r.attempts === 0 ? '—' : `${Math.round(r.accuracy)}%`}
              </p>
            </div>
            <div className="grid grid-cols-3 gap-3">
              {[
                ['Questions', r.total_questions, 'text-slate-900 dark:text-white'],
                ['Answered', `${r.answered}/${r.total_questions}`, 'text-slate-900 dark:text-white'],
                ['Attempts', r.attempts, 'text-slate-900 dark:text-white'],
                ['Correct', r.correct, 'text-green-500'],
                ['Wrong', r.wrong, 'text-red-500'],
                ['Coverage', `${Math.round(r.coverage)}%`, 'text-slate-900 dark:text-white'],
              ].map(([label, val, color]) => (
                <div key={String(label)}>
                  <p className="text-xs uppercase tracking-wide text-slate-500 dark:text-slate-400">{label}</p>
                  <p className={`text-base font-bold ${color}`}>{val}</p>
                </div>
              ))}
            </div>
            <div>
              <div className="flex justify-between text-xs text-slate-500 dark:text-slate-400">
                <span>Accuracy</span><span>{r.attempts === 0 ? '—' : `${Math.round(r.accuracy)}%`}</span>
              </div>
              <Bar value={r.accuracy} color={accColor(r.accuracy, r.attempts)} />
            </div>
            <div>
              <div className="flex justify-between text-xs text-slate-500 dark:text-slate-400">
                <span>Coverage</span><span>{Math.round(r.coverage)}%</span>
              </div>
              <Bar value={r.coverage} color="bg-indigo-600" />
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
```

- [ ] **Step 2: Commit**

```bash
cd C:/Users/Martin/Desktop/england/frontend
git add src/pages/Stats.tsx
git commit -m "feat: rewrite Stats page with per-topic accuracy and coverage bars"
```

---

## Task 11: Review page rewrite

**Files:**
- Modify: `frontend/src/pages/Review.tsx`

- [ ] **Step 1: Rewrite `src/pages/Review.tsx`**

```typescript
import { useNavigate } from 'react-router-dom'
import { useWrongReview } from '../data/hooks/useQuestions'

export default function Review() {
  const navigate = useNavigate()
  const { data: items = [], isLoading } = useWrongReview()

  if (isLoading) return <div className="flex justify-center py-20"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600" /></div>

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Wrong questions</h1>
      {items.length === 0 && (
        <p className="text-slate-500 dark:text-slate-400">None yet — nice. Or you haven't answered anything.</p>
      )}
      {items.map((q) => {
        const choices: string[] = Array.isArray(q.choices) ? q.choices : JSON.parse(q.choices ?? '[]')
        const correctIndexes: number[] = Array.isArray(q.correct_indexes) ? q.correct_indexes : JSON.parse(q.correct_indexes ?? '[]')
        return (
          <button
            key={q.id}
            onClick={() => navigate(`/explain/${q.id}`)}
            className="w-full text-left rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-4 space-y-2 hover:bg-slate-50 dark:hover:bg-slate-700 transition"
          >
            <p className="text-xs uppercase tracking-wide text-slate-500 dark:text-slate-400">{q.topic}</p>
            <p className="font-semibold text-slate-900 dark:text-white text-sm">{q.question}</p>
            {choices.map((c: string, i: number) => (
              <p key={i} className={`text-sm ${correctIndexes.includes(i) ? 'text-green-600 dark:text-green-400 font-bold' : 'text-slate-700 dark:text-slate-300'}`}>
                {correctIndexes.includes(i) ? '✓ ' : '• '}{c}
              </p>
            ))}
            {q.explanation && <p className="text-xs text-slate-500 dark:text-slate-400 italic">{q.explanation}</p>}
            <p className="text-xs font-semibold text-indigo-600 dark:text-indigo-400">Tap for full history →</p>
          </button>
        )
      })}
    </div>
  )
}
```

- [ ] **Step 2: Commit**

```bash
cd C:/Users/Martin/Desktop/england/frontend
git add src/pages/Review.tsx
git commit -m "feat: rewrite Review page with correct answers highlighted"
```

---

## Task 12: Settings page (new)

**Files:**
- Create: `frontend/src/pages/Settings.tsx`

- [ ] **Step 1: Create `src/pages/Settings.tsx`**

```typescript
import { useNavigate } from 'react-router-dom'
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

export default function Settings() {
  const navigate = useNavigate()
  const { user, logout, refreshUser } = useAuth()
  const { data: settings } = useSettings()
  const updateSettings = useUpdateSettings()
  const themeMode = getThemeMode()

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
    // Force re-render by triggering a settings-like update (theme stored locally)
    window.dispatchEvent(new Event('storage'))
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

  const Section = ({ label }: { label: string }) => (
    <p className="text-xs uppercase tracking-wide text-slate-500 dark:text-slate-400 mt-4 mb-1">{label}</p>
  )

  const Card = ({ children }: { children: React.ReactNode }) => (
    <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 divide-y divide-slate-100 dark:divide-slate-700">
      {children}
    </div>
  )

  const Row = ({ children }: { children: React.ReactNode }) => (
    <div className="flex items-center justify-between px-4 py-3">{children}</div>
  )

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
            <button onClick={() => pickLibrary(lib.id)} className="flex w-full items-center justify-between">
              <div>
                <p className="text-sm text-slate-900 dark:text-white">{lib.name}</p>
                <p className="text-xs text-slate-500 dark:text-slate-400">{lib.questionCount} questions</p>
              </div>
              {settings?.active_library_id === lib.id && <span className="text-indigo-600 dark:text-indigo-400 text-xs font-bold">ACTIVE</span>}
            </button>
          </Row>
        ))}
      </Card>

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
```

- [ ] **Step 2: Commit**

```bash
cd C:/Users/Martin/Desktop/england/frontend
git add src/pages/Settings.tsx
git commit -m "feat: add Settings page (account, theme, learning, library, sign out)"
```

---

## Task 13: Explain page (AI chat)

**Files:**
- Create: `frontend/src/pages/Explain.tsx`

- [ ] **Step 1: Install react-markdown types if not already present**

```bash
cd C:/Users/Martin/Desktop/england/frontend
npm install @types/react-markdown 2>/dev/null; echo "ok"
```

Note: `react-markdown` ships its own types, so this may be a no-op.

- [ ] **Step 2: Create `src/pages/Explain.tsx`**

```typescript
import { useEffect, useRef, useState } from 'react'
import { useParams } from 'react-router-dom'
import ReactMarkdown from 'react-markdown'
import { useQuestion, useQuestionHistory } from '../data/hooks/useQuestions'
import { useConversation, useSendMessage, type ChatMsg } from '../data/hooks/useAI'

export default function Explain() {
  const { id } = useParams<{ id: string }>()
  const qid = Number(id)

  const [messages, setMessages] = useState<ChatMsg[]>([])
  const [initialized, setInitialized] = useState(false)
  const [busy, setBusy] = useState(false)
  const [input, setInput] = useState('')
  const scrollRef = useRef<HTMLDivElement>(null)

  const { data: question } = useQuestion(qid)
  const { data: history } = useQuestionHistory(qid)
  const { data: existing } = useConversation(qid)
  const sendMessage = useSendMessage()

  const buildInitialMessage = (): string => {
    if (!question) return ''
    const choices = question.choices.map((c, i) => `  ${String.fromCharCode(65 + i)}) ${c}`).join('\n')
    const correct = question.correct_indexes.map((i) => String.fromCharCode(65 + i)).join(', ')
    const latest = (history as any)?.[0]
    const userLetters = latest?.selected_indexes?.length
      ? latest.selected_indexes.map((i: number) => String.fromCharCode(65 + i)).join(', ')
      : '(no answer recorded)'
    const isCorrect = latest?.is_correct ?? false
    return (
      `Topic: ${question.topic}\n` +
      `Question: ${question.question}\n` +
      `Choices:\n${choices}\n` +
      `Correct answer(s): ${correct}\n` +
      `My answer(s): ${userLetters} — I got it ${isCorrect ? 'CORRECT' : 'WRONG'}.\n` +
      (question.explanation ? `Existing short explanation: ${question.explanation}\n\n` : '\n') +
      `Please explain why the correct answer is right, why my pick was ${isCorrect ? 'right' : 'wrong'}, ` +
      `and give me ways to remember this for the test.`
    )
  }

  useEffect(() => {
    if (initialized || !question || existing === undefined) return
    if (existing && existing.length > 0) {
      setMessages(existing)
      setInitialized(true)
      return
    }
    const initial: ChatMsg = { role: 'user', content: buildInitialMessage() }
    setMessages([initial])
    setInitialized(true)
    setBusy(true)
    sendMessage.mutateAsync({ question_id: qid, messages: [initial] })
      .then((reply) => setMessages([initial, { role: 'assistant', content: reply }]))
      .catch(() => {})
      .finally(() => {
        setBusy(false)
        setTimeout(() => scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' }), 50)
      })
  }, [existing, initialized, question, history])

  const send = async () => {
    const text = input.trim()
    if (!text || busy) return
    setInput('')
    const userMsg: ChatMsg = { role: 'user', content: text }
    const next = [...messages, userMsg]
    setMessages(next)
    setBusy(true)
    sendMessage.mutateAsync({ question_id: qid, messages: next })
      .then((reply) => {
        setMessages([...next, { role: 'assistant', content: reply }])
        setTimeout(() => scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' }), 50)
      })
      .catch(() => {})
      .finally(() => setBusy(false))
  }

  if (!question) return <div className="flex justify-center py-20"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600" /></div>

  // Hide the first context-dump message from the visible chat
  const visible = messages.filter((_, i) => i !== 0)

  return (
    <div className="flex flex-col h-[calc(100vh-8rem)]">
      {/* Context card */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-3 mb-3 flex-shrink-0">
        <p className="text-xs uppercase tracking-wide text-slate-500 dark:text-slate-400">{question.topic}</p>
        <p className="text-sm font-semibold text-slate-900 dark:text-white mt-1">{question.question}</p>
      </div>

      {/* Messages */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto space-y-3 pb-3">
        {visible.length === 0 && busy && (
          <div className="max-w-[90%] rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-3">
            <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-indigo-600" />
          </div>
        )}
        {visible.map((m, i) => (
          <div key={i} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
            <div className={`max-w-[90%] rounded-2xl border p-3 ${
              m.role === 'user'
                ? 'bg-indigo-600 border-indigo-600 text-white'
                : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white'
            }`}>
              {m.role === 'user' ? (
                <p className="text-sm leading-relaxed">{m.content}</p>
              ) : (
                <div className="prose prose-sm dark:prose-invert max-w-none text-sm leading-relaxed">
                  <ReactMarkdown>{m.content}</ReactMarkdown>
                </div>
              )}
            </div>
          </div>
        ))}
        {busy && visible.length > 0 && (
          <div className="flex justify-start">
            <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-3">
              <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-indigo-600" />
            </div>
          </div>
        )}
      </div>

      {/* Input */}
      <div className="flex-shrink-0 flex items-end gap-2 border-t border-slate-200 dark:border-slate-700 pt-3">
        <textarea
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send() } }}
          placeholder="Ask a follow-up..."
          disabled={busy}
          rows={2}
          className="flex-1 border border-slate-200 dark:border-slate-600 rounded-xl px-4 py-2.5 text-sm bg-white dark:bg-slate-800 text-slate-900 dark:text-white placeholder-slate-400 resize-none focus:outline-none focus:ring-2 focus:ring-indigo-500"
        />
        <button
          onClick={send}
          disabled={!input.trim() || busy}
          className="bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 text-white rounded-xl px-4 py-2.5 font-semibold text-sm transition"
        >
          Send
        </button>
      </div>
    </div>
  )
}
```

- [ ] **Step 3: Commit**

```bash
cd C:/Users/Martin/Desktop/england/frontend
git add src/pages/Explain.tsx
git commit -m "feat: add Explain (AI chat) page with markdown rendering"
```

---

## Task 14: Final wiring and smoke test

**Files:**
- Modify: `frontend/src/components/ThemeToggle.tsx` (make it cycle system/light/dark)
- Verify: `frontend/vite.config.ts` (ensure `/api` proxy exists)

- [ ] **Step 1: Check vite.config.ts has API proxy**

Read `frontend/vite.config.ts`. If it doesn't have a proxy for `/api`, add one pointing to `http://localhost:3333`:

```typescript
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/api': {
        target: 'http://localhost:3333',
        changeOrigin: true,
      },
    },
  },
})
```

- [ ] **Step 2: Update ThemeToggle to apply dark class on `<html>`**

Read `src/components/ThemeToggle.tsx`, then update it to cycle through system/light/dark and call `applyTheme` from Settings logic. The simplest approach — replace ThemeToggle with a button that cycles the mode:

```typescript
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
```

- [ ] **Step 3: Start the dev server and verify the auth flow works**

```bash
cd C:/Users/Martin/Desktop/england/frontend
npm run dev
```

Navigate to `http://localhost:5173`. Expected:
- Redirects to `/auth` when no token
- Can log in and reach Home
- Home shows stats tiles and daily goal card
- Study page shows 6 cards
- Settings page loads with account info

- [ ] **Step 4: Final commit**

```bash
cd C:/Users/Martin/Desktop/england/frontend
git add src/components/ThemeToggle.tsx vite.config.ts
git commit -m "feat: update ThemeToggle, verify vite proxy — frontend mobile parity complete"
```
