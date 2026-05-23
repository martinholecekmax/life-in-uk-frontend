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
      return new Promise(() => {}) // stay pending during redirect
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
  const { data } = await http.get<{ user?: AuthUser; data?: AuthUser } | AuthUser>('/auth/me')
  const user = (data as any)?.user ?? (data as any)?.data ?? data
  if (!user || typeof user.id !== 'number') throw new Error('Invalid /auth/me response')
  return user as AuthUser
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
