import { useNavigate, useParams } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { useQuestion, useQuestionHistory } from '../data/hooks/useQuestions'

const CONFIDENCE_LABELS: Record<number, string> = {
  1: 'Guessed',
  2: 'Unsure',
  3: 'Certain',
}

function parseNumberArray(value: unknown): number[] {
  if (Array.isArray(value)) return value.filter((item): item is number => typeof item === 'number')
  if (typeof value !== 'string') return []

  try {
    const parsed = JSON.parse(value)
    return Array.isArray(parsed) ? parsed.filter((item): item is number => typeof item === 'number') : []
  } catch {
    return []
  }
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(value))
}

export default function QuestionDetail() {
  const navigate = useNavigate()
  const { user } = useAuth()
  const { id } = useParams<{ id: string }>()
  const qid = Number(id)
  const canOpenHistory = !!user?.ai_enabled

  const { data: question, isLoading: questionLoading } = useQuestion(canOpenHistory ? qid : null)
  const { data: attempts = [], isLoading: attemptsLoading } = useQuestionHistory(canOpenHistory ? qid : null)

  if (!canOpenHistory) {
    return (
      <div className="space-y-4">
        <button
          type="button"
          onClick={() => navigate('/review')}
          className="text-sm font-semibold text-indigo-600 hover:text-indigo-700 dark:text-indigo-400"
        >
          &lt;- Back to review
        </button>
        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-700 dark:bg-slate-800">
          <h1 className="text-xl font-bold text-slate-900 dark:text-white">History is not enabled</h1>
          <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
            This account can review the question list, but cannot open full history or AI explanations.
          </p>
        </div>
      </div>
    )
  }

  if (questionLoading || attemptsLoading || !question) {
    return <div className="flex justify-center py-20"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600" /></div>
  }

  const correctIndexes = parseNumberArray(question.correct_indexes)
  const corrects = attempts.filter((attempt) => attempt.is_correct).length
  const wrongs = attempts.length - corrects

  return (
    <div className="space-y-4">
      <button
        type="button"
        onClick={() => navigate('/review')}
        className="text-sm font-semibold text-indigo-600 hover:text-indigo-700 dark:text-indigo-400"
      >
        &lt;- Back to review
      </button>

      <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800">
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">{question.topic}</p>
        <h1 className="mt-2 text-xl font-bold leading-snug text-slate-900 dark:text-white">{question.question}</h1>

        <div className="mt-4 space-y-2">
          {question.choices.map((choice, index) => {
            const isCorrect = correctIndexes.includes(index)
            return (
              <p
                key={`${question.id}-${index}`}
                className={`rounded-lg border px-3 py-2 text-sm ${
                  isCorrect
                    ? 'border-green-200 bg-green-50 font-semibold text-green-700 dark:border-green-800 dark:bg-green-900/20 dark:text-green-300'
                    : 'border-slate-200 text-slate-700 dark:border-slate-700 dark:text-slate-300'
                }`}
              >
                <span className="font-semibold">{String.fromCharCode(65 + index)}.</span> {choice}
              </p>
            )
          })}
        </div>

        {question.explanation && (
          <div className="mt-4 rounded-lg bg-slate-50 p-3 dark:bg-slate-900/40">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">Why</p>
            <p className="mt-1 text-sm leading-relaxed text-slate-700 dark:text-slate-300">{question.explanation}</p>
          </div>
        )}

        <button
          type="button"
          onClick={() => navigate(`/explain/${question.id}`)}
          className="mt-4 rounded-lg border border-indigo-500 px-3 py-2 text-sm font-bold text-indigo-600 transition hover:bg-indigo-50 dark:text-indigo-400 dark:hover:bg-indigo-900/20"
        >
          Explain with AI
        </button>
      </div>

      <div className="space-y-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">Your attempts</h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {corrects} correct, {wrongs} wrong across {attempts.length} attempt{attempts.length === 1 ? '' : 's'}.
          </p>
        </div>

        {attempts.length === 0 && (
          <p className="rounded-xl border border-slate-200 bg-white p-4 text-sm text-slate-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400">
            You have not answered this question yet.
          </p>
        )}

        {attempts.map((attempt) => {
          const selectedIndexes = parseNumberArray(attempt.selected_indexes)
          const picked = selectedIndexes.map((index) => question.choices[index]).filter(Boolean).join(', ')
          return (
            <div
              key={attempt.id}
              className={`rounded-xl border border-l-4 bg-white p-4 dark:bg-slate-800 ${
                attempt.is_correct ? 'border-green-500' : 'border-red-500'
              }`}
            >
              <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                <p className={`text-xs font-extrabold ${attempt.is_correct ? 'text-green-600 dark:text-green-400' : 'text-red-600 dark:text-red-400'}`}>
                  {attempt.is_correct ? 'CORRECT' : 'WRONG'}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">{formatDate(attempt.answered_at)}</p>
              </div>
              <p className="mt-2 text-sm text-slate-900 dark:text-white">You picked: {picked || '-'}</p>
              <div className="mt-2 flex flex-wrap gap-2 text-xs text-slate-500 dark:text-slate-400">
                {attempt.time_ms != null && <span>{(attempt.time_ms / 1000).toFixed(1)}s</span>}
                {attempt.confidence != null && <span>{CONFIDENCE_LABELS[attempt.confidence] ?? attempt.confidence}</span>}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
