import { useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { useWrongReview, type Question } from '../data/hooks/useQuestions'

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

function parseStringArray(value: unknown): string[] {
  if (Array.isArray(value)) return value.filter((item): item is string => typeof item === 'string')
  if (typeof value !== 'string') return []

  try {
    const parsed = JSON.parse(value)
    return Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === 'string') : []
  } catch {
    return []
  }
}

function ReviewCard({
  question,
  canOpenHistory,
  onOpen,
}: {
  question: Question
  canOpenHistory: boolean
  onOpen: () => void
}) {
  const choices = parseStringArray(question.choices)
  const correctIndexes = parseNumberArray(question.correct_indexes)
  const cardClass =
    'w-full text-left rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-4 space-y-3 transition'
  const interactiveClass = canOpenHistory ? 'hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer' : 'cursor-default'

  const body = (
    <>
      <div className="space-y-2">
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">{question.topic}</p>
        <span className="inline-flex w-fit rounded-full bg-red-50 px-2 py-0.5 text-xs font-semibold text-red-600 dark:bg-red-900/20 dark:text-red-300">
          Needs review
        </span>
      </div>
      <p className="font-semibold text-slate-900 dark:text-white text-sm leading-relaxed">{question.question}</p>
      <div className="space-y-1.5">
        {choices.map((choice, index) => {
          const isCorrect = correctIndexes.includes(index)
          return (
            <p
              key={`${question.id}-${index}`}
              className={`text-sm leading-relaxed ${isCorrect ? 'text-green-600 dark:text-green-400 font-bold' : 'text-slate-700 dark:text-slate-300'}`}
            >
              <span className="font-semibold">{String.fromCharCode(65 + index)}.</span> {choice}
            </p>
          )
        })}
      </div>
      {question.explanation && (
        <div className="rounded-lg bg-slate-50 p-3 dark:bg-slate-900/40">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">Why</p>
          <p className="mt-1 text-sm leading-relaxed text-slate-700 dark:text-slate-300">{question.explanation}</p>
        </div>
      )}
      {canOpenHistory && <p className="text-xs font-semibold text-indigo-600 dark:text-indigo-400">Tap for full history -&gt;</p>}
    </>
  )

  if (!canOpenHistory) {
    return <article className={`${cardClass} ${interactiveClass}`}>{body}</article>
  }

  return (
    <button type="button" onClick={onOpen} className={`${cardClass} ${interactiveClass}`}>
      {body}
    </button>
  )
}

export default function Review() {
  const navigate = useNavigate()
  const { user } = useAuth()
  const { data: items = [], isLoading } = useWrongReview()
  const canOpenHistory = !!user?.ai_enabled

  if (isLoading) return <div className="flex justify-center py-20"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600" /></div>

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Wrong questions</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {items.length} question{items.length === 1 ? '' : 's'} currently need another pass.
          </p>
        </div>
        {!canOpenHistory && items.length > 0 && (
          <p className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400">
            History and AI explanations are not enabled for this account.
          </p>
        )}
      </div>

      {items.length === 0 && (
        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-700 dark:bg-slate-800">
          <p className="font-semibold text-slate-900 dark:text-white">No wrong questions yet.</p>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Once you miss a question, it will appear here for review.</p>
        </div>
      )}

      <div className="space-y-3">
        {items.map((question) => (
          <ReviewCard
            key={question.id}
            question={question}
            canOpenHistory={canOpenHistory}
            onOpen={() => navigate(`/question/${question.id}`)}
          />
        ))}
      </div>
    </div>
  )
}
