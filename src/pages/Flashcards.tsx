import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { useFlashcardsStats, useFlashcardsTopics } from '../data/hooks/useFlashcards'

export default function Flashcards() {
  const qc = useQueryClient()
  const { data: stats, isLoading } = useFlashcardsStats()
  const { data: topics } = useFlashcardsTopics()
  const [selectedTopic, setSelectedTopic] = useState<string | null>(null)

  useEffect(() => {
    const refresh = () => {
      qc.invalidateQueries({ queryKey: ['flashcards-stats'] })
      qc.invalidateQueries({ queryKey: ['flashcards-topics'] })
    }
    window.addEventListener('focus', refresh)
    return () => window.removeEventListener('focus', refresh)
  }, [qc])

  if (isLoading) {
    return (
      <div className="flex justify-center py-20">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600" />
      </div>
    )
  }

  const dueToday = stats?.due_today ?? 0
  const totalUnseen = stats?.unseen ?? 0
  const reviewUrl = selectedTopic ? `/flashcards/review?topic=${encodeURIComponent(selectedTopic)}` : '/flashcards/review'

  return (
    <div className="space-y-5">
      {/* Due today banner */}
      <Link
        to={reviewUrl}
        className="flex items-center justify-between rounded-2xl bg-indigo-600 hover:bg-indigo-700 transition p-5 text-white"
      >
        <div>
          <p className="text-base font-semibold">
            {dueToday > 0 ? `${dueToday} cards due today` : 'Start reviewing'}
          </p>
          <p className="text-sm opacity-70 mt-0.5">
            {totalUnseen > 0 ? `${totalUnseen} unseen` : 'All caught up!'}
          </p>
        </div>
        <span className="bg-white/20 rounded-lg px-5 py-2.5 font-semibold text-sm">Start</span>
      </Link>

      {/* Overview row */}
      <div className="grid grid-cols-3 gap-3">
        <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-3 text-center">
          <p className="text-xl font-semibold text-slate-900 dark:text-white">{stats?.total ?? 0}</p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Total</p>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-3 text-center">
          <p className="text-xl font-semibold text-indigo-600 dark:text-indigo-400">{stats?.seen ?? 0}</p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Seen</p>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-3 text-center">
          <p className="text-xl font-semibold text-indigo-600 dark:text-indigo-400">
            {stats?.total ? `${Math.round(((stats.seen ?? 0) / stats.total) * 100)}%` : '0%'}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Complete</p>
        </div>
      </div>

      {/* Progress row */}
      <div className="grid grid-cols-3 gap-3">
        <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-3 text-center">
          <p className="text-xl font-semibold text-green-500">{stats?.known ?? 0}</p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Known</p>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-3 text-center">
          <p className="text-xl font-semibold text-amber-500">{stats?.learning ?? 0}</p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Learning</p>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-3 text-center">
          <p className="text-xl font-semibold text-slate-400">{stats?.unseen ?? 0}</p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Unseen</p>
        </div>
      </div>

      {/* Last rating breakdown */}
      <p className="text-xs uppercase tracking-widest text-slate-500 dark:text-slate-400">Last Rating</p>
      <div className="grid grid-cols-3 gap-3">
        <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-3 text-center">
          <p className="text-xl font-semibold text-red-500">{stats?.again_count ?? 0}</p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Again</p>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-3 text-center">
          <p className="text-xl font-semibold text-indigo-600 dark:text-indigo-400">{stats?.good_count ?? 0}</p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Good</p>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-3 text-center">
          <p className="text-xl font-semibold text-green-500">{stats?.easy_count ?? 0}</p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Easy</p>
        </div>
      </div>

      {/* Topic filter */}
      {topics && topics.length > 0 && (
        <div className="space-y-3">
          <p className="text-xs uppercase tracking-widest text-slate-500 dark:text-slate-400">Filter by Topic</p>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => setSelectedTopic(null)}
              className={`rounded-full border px-3 py-1.5 text-sm transition ${
                selectedTopic === null
                  ? 'bg-indigo-600 border-indigo-600 text-white'
                  : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 hover:border-indigo-400'
              }`}
            >
              All topics
            </button>
            {topics.map((tp) => (
              <button
                key={tp.topic}
                onClick={() => setSelectedTopic(tp.topic === selectedTopic ? null : tp.topic)}
                className={`rounded-full border px-3 py-1.5 text-sm transition ${
                  tp.topic === selectedTopic
                    ? 'bg-indigo-600 border-indigo-600 text-white'
                    : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 hover:border-indigo-400'
                }`}
              >
                {tp.topic.replace(/-/g, ' ')}
                {tp.due_count > 0 ? ` (${tp.due_count})` : ''}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
