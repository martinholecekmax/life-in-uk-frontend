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
