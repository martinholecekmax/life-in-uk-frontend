import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { useOverview, useDailyStatus } from '../data/hooks/useHome'
import { useSettings } from '../data/hooks/useSettings'
import { useFlashcardsStats } from '../data/hooks/useFlashcards'

export default function Home() {
  const qc = useQueryClient()
  const { data: stats, isLoading } = useOverview()
  const { data: settings } = useSettings()
  const { data: fcStats } = useFlashcardsStats()
  const daily = useDailyStatus(settings, stats)
  const fcToday = (stats as any)?.fc_reviews_today ?? 0
  const dailyPct = daily ? Math.min(100, (100 * (daily.today + fcToday)) / Math.max(1, daily.goal)) : 0
  const leeches = stats?.leech_count ?? 0

  useEffect(() => {
    const refresh = () => {
      qc.invalidateQueries({ queryKey: ['overview'] })
      qc.invalidateQueries({ queryKey: ['flashcards-stats'] })
    }
    window.addEventListener('focus', refresh)
    return () => window.removeEventListener('focus', refresh)
  }, [qc])

  if (isLoading) {
    return <div className="flex justify-center py-20"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600" /></div>
  }

  const quizTiles = [
    { label: '% Correct', value: stats ? `${Math.round(stats.percent_correct_overall)}%` : '—', hint: 'all time' },
    { label: 'Answered', value: stats?.answered ?? '—', hint: `of ${stats?.questions ?? '—'}` },
    { label: 'Due Today', value: stats?.sr_due_today ?? '—', hint: 'spaced repetition' },
    { label: 'Leeches', value: leeches, hint: '3+ wrongs', accent: leeches > 0 ? 'text-red-500' : undefined },
  ]

  const fcTiles = [
    { label: 'Known', value: fcStats?.known ?? '—', hint: 'mastered', accent: 'text-green-500' },
    { label: 'Learning', value: fcStats?.learning ?? '—', hint: 'in progress', accent: 'text-amber-500' },
    { label: 'Unseen', value: fcStats?.unseen ?? '—', hint: 'not started', accent: 'text-slate-400' },
    { label: 'Due Today', value: fcStats?.due_today ?? '—', hint: 'to review' },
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
          <p className="text-3xl font-bold text-slate-900 dark:text-white mt-1">{daily.today + fcToday} / {daily.goal}</p>
          <div className="h-2 rounded-full bg-slate-200 dark:bg-slate-700 mt-3">
            <div
              className={`h-2 rounded-full transition-all ${daily.goalMet ? 'bg-green-500' : 'bg-indigo-600'}`}
              style={{ width: `${dailyPct}%` }}
            />
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-2">🔥 {daily.streak}-day streak</p>
        </div>
      )}

      {/* Quiz section */}
      <h2 className="text-lg font-bold text-slate-900 dark:text-white">Quiz</h2>
      <div className="grid grid-cols-2 gap-3">
        {quizTiles.map((t) => (
          <div key={t.label} className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-4">
            <p className="text-xs uppercase tracking-wide text-slate-500 dark:text-slate-400">{t.label}</p>
            <p className={`text-3xl font-bold mt-1 ${t.accent ?? 'text-slate-900 dark:text-white'}`}>{t.value}</p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">{t.hint}</p>
          </div>
        ))}
      </div>

      {/* Flash Cards section */}
      <h2 className="text-lg font-bold text-slate-900 dark:text-white">Flash Cards</h2>
      <div className="grid grid-cols-2 gap-3">
        {fcTiles.map((t) => (
          <div key={t.label} className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-4">
            <p className="text-xs uppercase tracking-wide text-slate-500 dark:text-slate-400">{t.label}</p>
            <p className={`text-3xl font-bold mt-1 ${t.accent ?? 'text-slate-900 dark:text-white'}`}>{t.value}</p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">{t.hint}</p>
          </div>
        ))}
      </div>

      <div className="flex flex-col gap-3">
        <Link to="/study" className="w-full bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl py-4 text-center font-semibold text-base transition">
          Quiz
        </Link>
        <Link to="/flashcards" className="w-full bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl py-4 text-center font-semibold text-base transition">
          Flash Cards
        </Link>
        {leeches > 0 && (
          <Link to="/study?focus=leech" className="w-full bg-red-500 hover:bg-red-600 text-white rounded-xl py-4 text-center font-semibold text-base transition">
            Drill {leeches} Leech{leeches === 1 ? '' : 'es'}
          </Link>
        )}
        <Link to="/settings" className="w-full border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-900 dark:text-white rounded-xl py-4 text-center font-medium text-base transition">
          Settings
        </Link>
      </div>
    </div>
  )
}
