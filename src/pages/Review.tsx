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
        const choices: string[] = Array.isArray(q.choices) ? q.choices : (() => { try { return JSON.parse(q.choices ?? '[]') } catch { return [] } })()
        const correctIndexes: number[] = Array.isArray(q.correct_indexes) ? q.correct_indexes : (() => { try { return JSON.parse(q.correct_indexes ?? '[]') } catch { return [] } })()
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
