import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTopics } from '../data/hooks/useQuestions'
import { useCreateSession, type SessionMode } from '../data/hooks/useSession'
import { useOverview } from '../data/hooks/useHome'
import TopicDrillSelector from '../components/TopicDrillSelector'

type SessionPayload = { topics?: string[]; question_count: number }

function getErrorMessage(error: unknown) {
  if (typeof error === 'object' && error !== null) {
    const responseError = (error as { response?: { data?: { error?: unknown } } }).response?.data?.error
    if (typeof responseError === 'string') return responseError

    const message = (error as { message?: unknown }).message
    if (typeof message === 'string') return message
  }

  return 'Could not start session'
}

function Counter({
  value,
  onChange,
  min = 5,
  max = 50,
  step = 5,
}: {
  value: number
  onChange: (n: number) => void
  min?: number
  max?: number
  step?: number
}) {
  return (
    <div className="flex items-center gap-4">
      <button onClick={() => onChange(Math.max(min, value - step))} className="w-10 h-10 border border-slate-200 dark:border-slate-600 rounded-lg flex items-center justify-center text-slate-900 dark:text-white hover:bg-slate-50 dark:hover:bg-slate-700 text-xl font-semibold">-</button>
      <span className="text-lg font-semibold text-slate-900 dark:text-white w-8 text-center">{value}</span>
      <button onClick={() => onChange(Math.min(max, value + step))} className="w-10 h-10 border border-slate-200 dark:border-slate-600 rounded-lg flex items-center justify-center text-slate-900 dark:text-white hover:bg-slate-50 dark:hover:bg-slate-700 text-xl font-semibold">+</button>
    </div>
  )
}

function StartBtn({
  label,
  mode,
  payload,
  busy,
  disabled = false,
  onStart,
}: {
  label: string
  mode: SessionMode
  payload: SessionPayload
  busy: string | null
  disabled?: boolean
  onStart: (mode: SessionMode, payload: SessionPayload) => void
}) {
  return (
    <button
      disabled={disabled || busy === mode}
      onClick={() => onStart(mode, payload)}
      className="mt-2 w-full bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 text-white rounded-xl py-3 font-semibold transition"
    >
      {busy === mode ? '...' : label}
    </button>
  )
}

export default function Study() {
  const navigate = useNavigate()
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

  const start = async (mode: SessionMode, payload: SessionPayload) => {
    setError(null)
    setBusy(mode)
    try {
      const result = await createSession.mutateAsync({ mode, ...payload })
      if (!result.question_ids.length) {
        setError('No questions match that selection.')
        return
      }
      navigate(`/session/${result.session.id}`, { state: { question_ids: result.question_ids } })
    } catch (e: unknown) {
      setError(getErrorMessage(e))
    } finally {
      setBusy(null)
    }
  }

  if (topicsLoading) return <div className="flex justify-center py-20"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600" /></div>

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Study</h1>
      {error && <p className="text-red-500 text-sm">{error}</p>}

      <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-4 space-y-3">
        <h2 className="text-lg font-bold text-slate-900 dark:text-white">Topic Drill</h2>
        <p className="text-sm text-slate-500 dark:text-slate-400">Topic</p>
        <TopicDrillSelector topics={topics} selected={selectedTopics} onChange={setSelectedTopics} />
        <p className="text-sm text-slate-500 dark:text-slate-400">Questions: {topicCount}</p>
        <Counter value={topicCount} onChange={setTopicCount} />
        <StartBtn label="Start Drill" mode="topic" payload={{ topics: selectedTopics, question_count: topicCount }} busy={busy} disabled={selectedTopics.length === 0} onStart={start} />
      </div>

      <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-4 space-y-3">
        <h2 className="text-lg font-bold text-slate-900 dark:text-white">Mixed Random</h2>
        <p className="text-sm text-slate-500 dark:text-slate-400">Questions across all topics.</p>
        <p className="text-sm text-slate-500 dark:text-slate-400">Questions: {mixedCount}</p>
        <Counter value={mixedCount} onChange={setMixedCount} />
        <StartBtn label="Start Mixed" mode="mixed" payload={{ question_count: mixedCount }} busy={busy} onStart={start} />
      </div>

      <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-4 space-y-3">
        <h2 className="text-lg font-bold text-slate-900 dark:text-white">Spaced Repetition</h2>
        <p className="text-sm text-slate-500 dark:text-slate-400">Due today: {dueToday}</p>
        <StartBtn label="Start SR Review" mode="sr" payload={{ question_count: Math.max(1, dueToday || 20) }} busy={busy} disabled={dueToday === 0} onStart={start} />
      </div>

      <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-4 space-y-3">
        <h2 className="text-lg font-bold text-slate-900 dark:text-white">Exam Simulator</h2>
        <p className="text-sm text-slate-500 dark:text-slate-400">24 questions - pass at 75%.</p>
        <StartBtn label="Start Exam" mode="exam" payload={{ question_count: 24 }} busy={busy} onStart={start} />
      </div>

      <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-4 space-y-3">
        <h2 className="text-lg font-bold text-slate-900 dark:text-white">Wrong Pool</h2>
        <p className="text-sm text-slate-500 dark:text-slate-400">Re-attempt questions you got wrong.</p>
        <StartBtn label="Drill Wrongs" mode="wrong-pool" payload={{ question_count: 20 }} busy={busy} onStart={start} />
      </div>

      <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-4 space-y-3">
        <h2 className="text-lg font-bold text-slate-900 dark:text-white">Leeches</h2>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          {leeches} question{leeches === 1 ? '' : 's'} wrong 3+ times. These are the ones costing you the test.
        </p>
        <StartBtn label="Drill Leeches" mode="leech" payload={{ question_count: Math.max(1, Math.min(leeches, 20)) }} busy={busy} disabled={leeches === 0} onStart={start} />
      </div>
    </div>
  )
}
