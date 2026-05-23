import { useEffect, useMemo, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useOverview } from '../data/hooks/useHome'
import { useByTopic, type TopicAccuracy } from '../data/hooks/useStats'

type TopicFilter = 'all' | 'needs-work' | 'unanswered' | 'complete'

interface ChapterGroup {
  chapterNum: number | null
  chapterTitle: string | null
  topics: TopicAccuracy[]
  totalQuestions: number
  answered: number
  attempts: number
  correct: number
  wrong: number
  accuracy: number
  coverage: number
  needsWork: number
  unanswered: number
}

function Bar({ value, color }: { value: number; color: string }) {
  return (
    <div className="h-1.5 rounded-full bg-slate-200 dark:bg-slate-700">
      <div className={`h-1.5 rounded-full ${color}`} style={{ width: `${Math.max(0, Math.min(100, value))}%` }} />
    </div>
  )
}

function getAccuracyColor(pct: number, attempts: number) {
  if (attempts === 0) return 'bg-slate-400'
  if (pct >= 75) return 'bg-green-500'
  if (pct >= 50) return 'bg-amber-500'
  return 'bg-red-500'
}

function getAccuracyTextColor(pct: number, attempts: number) {
  if (attempts === 0) return 'text-slate-400'
  if (pct >= 75) return 'text-green-500'
  if (pct >= 50) return 'text-amber-500'
  return 'text-red-500'
}

function metric(value: number, suffix = '') {
  return `${Math.round(value)}${suffix}`
}

function isNeedsWork(topic: TopicAccuracy) {
  return topic.attempts > 0 && (topic.accuracy < 75 || topic.coverage < 100)
}

function matchesFilter(topic: TopicAccuracy, filter: TopicFilter) {
  if (filter === 'needs-work') return isNeedsWork(topic)
  if (filter === 'unanswered') return topic.answered === 0
  if (filter === 'complete') return topic.coverage === 100 && topic.accuracy >= 75
  return true
}

function groupTopics(topics: TopicAccuracy[]): ChapterGroup[] {
  const map = new Map<number | null, ChapterGroup>()

  for (const topic of topics) {
    const key = topic.chapter_num
    const existing = map.get(key)
    const group =
      existing ??
      {
        chapterNum: key,
        chapterTitle: topic.chapter_title,
        topics: [],
        totalQuestions: 0,
        answered: 0,
        attempts: 0,
        correct: 0,
        wrong: 0,
        accuracy: 0,
        coverage: 0,
        needsWork: 0,
        unanswered: 0,
      }

    group.topics.push(topic)
    group.totalQuestions += topic.total_questions
    group.answered += topic.answered
    group.attempts += topic.attempts
    group.correct += topic.correct
    group.wrong += topic.wrong
    group.needsWork += isNeedsWork(topic) ? 1 : 0
    group.unanswered += topic.answered === 0 ? 1 : 0
    map.set(key, group)
  }

  return [...map.values()].map((group) => ({
    ...group,
    accuracy: group.attempts ? Math.round((group.correct / group.attempts) * 100) : 0,
    coverage: group.totalQuestions ? Math.round((group.answered / group.totalQuestions) * 100) : 0,
  }))
}

function TopicRow({ topic }: { topic: TopicAccuracy }) {
  const accuracyLabel = topic.attempts === 0 ? '-' : `${metric(topic.accuracy, '%')}`

  return (
    <div className="grid gap-3 border-t border-slate-200 px-3 py-3 first:border-t-0 dark:border-slate-700 sm:grid-cols-[minmax(0,1fr)_96px_96px_90px] sm:items-center">
      <div className="min-w-0">
        <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">{topic.topic_label || topic.topic}</p>
        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
          {topic.answered}/{topic.total_questions} answered - {topic.attempts} attempts
        </p>
      </div>

      <div>
        <div className="mb-1 flex justify-between text-xs text-slate-500 dark:text-slate-400">
          <span>Accuracy</span>
          <span className={getAccuracyTextColor(topic.accuracy, topic.attempts)}>{accuracyLabel}</span>
        </div>
        <Bar value={topic.accuracy} color={getAccuracyColor(topic.accuracy, topic.attempts)} />
      </div>

      <div>
        <div className="mb-1 flex justify-between text-xs text-slate-500 dark:text-slate-400">
          <span>Coverage</span>
          <span>{metric(topic.coverage, '%')}</span>
        </div>
        <Bar value={topic.coverage} color="bg-indigo-600" />
      </div>

      <div className="grid grid-cols-2 gap-2 text-right text-xs sm:block">
        <p className="font-semibold text-green-500">{topic.correct} correct</p>
        <p className="font-semibold text-red-500">{topic.wrong} wrong</p>
      </div>
    </div>
  )
}

export default function Stats() {
  const qc = useQueryClient()
  const { data: ov } = useOverview()
  const { data: byTopic = [], isLoading } = useByTopic()
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<TopicFilter>('all')
  const [expanded, setExpanded] = useState<Set<string> | null>(null)

  useEffect(() => {
    qc.invalidateQueries({ queryKey: ['stats'] })
    qc.invalidateQueries({ queryKey: ['overview'] })
  }, [qc])

  const filteredTopics = useMemo(() => {
    const normalized = query.trim().toLowerCase()

    return byTopic.filter((topic) => {
      const label = `${topic.topic_label || topic.topic} ${topic.chapter_title || ''}`.toLowerCase()
      return matchesFilter(topic, filter) && (!normalized || label.includes(normalized))
    })
  }, [byTopic, filter, query])

  const groups = useMemo(() => groupTopics(filteredTopics), [filteredTopics])

  const defaultExpanded = useMemo(() => {
    const initial = new Set<string>()
    for (const group of groupTopics(byTopic)) {
      if (group.needsWork > 0 || group.unanswered > 0) initial.add(String(group.chapterNum))
      if (initial.size >= 2) break
    }
    return initial
  }, [byTopic])

  const activeExpanded = expanded ?? defaultExpanded

  const toggleExpanded = (chapterNum: number | null) => {
    setExpanded((current) => {
      const next = new Set(current ?? defaultExpanded)
      const key = String(chapterNum)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
  }

  if (isLoading) return <div className="flex justify-center py-20"><div className="h-8 w-8 animate-spin rounded-full border-b-2 border-indigo-600" /></div>

  const filterOptions: Array<{ id: TopicFilter; label: string }> = [
    { id: 'all', label: 'All' },
    { id: 'needs-work', label: 'Needs work' },
    { id: 'unanswered', label: 'Unanswered' },
    { id: 'complete', label: 'Complete' },
  ]

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Stats</h1>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
        {[
          ['Total Questions', ov?.questions ?? '-'],
          ['Answered', ov?.answered ?? '-'],
          ['% Correct (all time)', ov ? `${Math.round(ov.percent_correct_overall)}%` : '-'],
          ['% Correct (7 days)', ov ? `${Math.round(ov.percent_correct_last_7_days)}%` : '-'],
          ['Streak', ov?.current_streak ?? '-'],
          ['Due Today', ov?.sr_due_today ?? '-'],
        ].map(([k, v]) => (
          <div key={String(k)} className="rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-700 dark:bg-slate-800">
            <p className="text-xs uppercase tracking-wide text-slate-500 dark:text-slate-400">{k}</p>
            <p className="mt-1 text-2xl font-bold text-slate-900 dark:text-white">{v}</p>
          </div>
        ))}
      </div>

      <section className="space-y-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">By Chapter</h2>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              {filteredTopics.length} of {byTopic.length} topics shown
            </p>
          </div>

          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search topics"
            className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          />
        </div>

        <div className="flex flex-wrap gap-2">
          {filterOptions.map((option) => (
            <button
              key={option.id}
              type="button"
              onClick={() => setFilter(option.id)}
              className={`rounded-lg border px-3 py-1.5 text-sm font-semibold transition ${
                filter === option.id
                  ? 'border-indigo-600 bg-indigo-600 text-white'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
              }`}
            >
              {option.label}
            </button>
          ))}
        </div>

        <div className="space-y-3">
          {groups.map((group) => {
            const isOpen = activeExpanded.has(String(group.chapterNum))
            const chapterLabel = group.chapterNum !== null ? `Chapter ${group.chapterNum}` : 'Topics'

            return (
              <div key={String(group.chapterNum)} className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-800">
                <button type="button" onClick={() => toggleExpanded(group.chapterNum)} className="w-full bg-white px-4 py-3 text-left transition hover:bg-slate-50 dark:bg-slate-800 dark:hover:bg-slate-700/50">
                  <div className="flex items-start gap-3">
                    <span className="mt-0.5 w-4 shrink-0 text-center text-xs text-slate-500 dark:text-slate-400">{isOpen ? '^' : 'v'}</span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-bold text-slate-900 dark:text-white">
                        {chapterLabel}
                        {group.chapterTitle ? ` - ${group.chapterTitle}` : ''}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        {group.topics.length} topics - {group.answered}/{group.totalQuestions} answered - {group.needsWork} need work
                      </p>
                    </div>

                    <div className="hidden w-32 shrink-0 sm:block">
                      <div className="mb-1 flex justify-between text-xs text-slate-500 dark:text-slate-400">
                        <span>Accuracy</span>
                        <span className={getAccuracyTextColor(group.accuracy, group.attempts)}>{group.attempts === 0 ? '-' : metric(group.accuracy, '%')}</span>
                      </div>
                      <Bar value={group.accuracy} color={getAccuracyColor(group.accuracy, group.attempts)} />
                    </div>

                    <div className="hidden w-32 shrink-0 sm:block">
                      <div className="mb-1 flex justify-between text-xs text-slate-500 dark:text-slate-400">
                        <span>Coverage</span>
                        <span>{metric(group.coverage, '%')}</span>
                      </div>
                      <Bar value={group.coverage} color="bg-indigo-600" />
                    </div>
                  </div>
                </button>

                {isOpen && (
                  <div className="bg-slate-50 dark:bg-slate-900/40">
                    {group.topics.map((topic) => (
                      <TopicRow key={topic.topic} topic={topic} />
                    ))}
                  </div>
                )}
              </div>
            )
          })}

          {groups.length === 0 && (
            <div className="rounded-xl border border-slate-200 bg-white p-6 text-center text-sm text-slate-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400">
              No topics match those filters.
            </div>
          )}
        </div>
      </section>
    </div>
  )
}
