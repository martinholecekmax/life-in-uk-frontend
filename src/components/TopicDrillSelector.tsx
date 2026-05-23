import { useState } from 'react'
import type { TopicSummary } from '../data/hooks/useQuestions'

interface Props {
  topics: TopicSummary[]
  selected: string[]
  onChange: (selected: string[]) => void
}

export default function TopicDrillSelector({ topics, selected, onChange }: Props) {
  const grouped = groupByChapter(topics)
  const hasChapters = topics.some((topic) => topic.chapter_num !== null)

  if (hasChapters) {
    return <ChapterGroupedSelector grouped={grouped} selected={selected} onChange={onChange} />
  }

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
            {t.topic_label || t.topic} ({t.count})
          </button>
        )
      })}
    </div>
  )
}

function groupByChapter(topics: TopicSummary[]) {
  const map = new Map<number | null, { chapterTitle: string | null; topics: TopicSummary[] }>()

  for (const topic of topics) {
    const key = topic.chapter_num
    const group = map.get(key)

    if (group) {
      group.topics.push(topic)
    } else {
      map.set(key, { chapterTitle: topic.chapter_title, topics: [topic] })
    }
  }

  return map
}

function getChapterState(chapterTopics: TopicSummary[], selected: string[]): 'none' | 'some' | 'all' {
  const selectedCount = chapterTopics.filter((topic) => selected.includes(topic.topic)).length

  if (selectedCount === 0) return 'none'
  if (selectedCount === chapterTopics.length) return 'all'
  return 'some'
}

function ChapterGroupedSelector({
  grouped,
  selected,
  onChange,
}: {
  grouped: Map<number | null, { chapterTitle: string | null; topics: TopicSummary[] }>
  selected: string[]
  onChange: (selected: string[]) => void
}) {
  const [expanded, setExpanded] = useState<Set<number | null>>(new Set())

  const toggleExpanded = (chapterNum: number | null) => {
    setExpanded((current) => {
      const next = new Set(current)
      if (next.has(chapterNum)) next.delete(chapterNum)
      else next.add(chapterNum)
      return next
    })
  }

  const selectAll = (chapterTopics: TopicSummary[]) => {
    const chapterSlugs = chapterTopics.map((topic) => topic.topic)
    onChange([...selected.filter((topic) => !chapterSlugs.includes(topic)), ...chapterSlugs])
  }

  const selectNone = (chapterTopics: TopicSummary[]) => {
    const chapterSlugs = chapterTopics.map((topic) => topic.topic)
    onChange(selected.filter((topic) => !chapterSlugs.includes(topic)))
  }

  const toggleTopic = (topic: string) => {
    onChange(selected.includes(topic) ? selected.filter((t) => t !== topic) : [...selected, topic])
  }

  return (
    <div className="space-y-2">
      {[...grouped.entries()].map(([chapterNum, { chapterTitle, topics }]) => {
        const state = getChapterState(topics, selected)
        const isOpen = expanded.has(chapterNum)

        return (
          <div key={String(chapterNum)} className="overflow-hidden rounded-xl border border-slate-200 dark:border-slate-600">
            <div className="flex w-full items-center gap-2 bg-white px-3 py-2.5 dark:bg-slate-800">
              <button
                type="button"
                onClick={() => toggleExpanded(chapterNum)}
                className="flex min-w-0 flex-1 items-center gap-2 text-left"
              >
                <span
                  className={`flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded border-2 text-[11px] font-bold ${
                    state === 'all'
                      ? 'border-indigo-600 bg-indigo-600 text-white'
                      : state === 'some'
                        ? 'border-indigo-600 text-indigo-600 opacity-70 dark:text-indigo-400'
                        : 'border-indigo-600 text-transparent'
                  }`}
                  aria-hidden="true"
                >
                  {state === 'some' ? '-' : ''}
                </span>

                <span className="min-w-0 flex-1 truncate text-sm font-semibold text-slate-900 dark:text-white">
                  {chapterNum !== null ? `Chapter ${chapterNum}` : 'Topics'}
                  {chapterTitle ? ` - ${chapterTitle}` : ''}
                </span>

                <span className="shrink-0 text-xs text-slate-500 dark:text-slate-400">{topics.length}</span>
                <span className="w-4 shrink-0 text-center text-xs text-slate-500 dark:text-slate-400">{isOpen ? '^' : 'v'}</span>
              </button>

              <span className="flex shrink-0 items-center gap-1">
                <button
                  type="button"
                  onClick={() => selectAll(topics)}
                  className="rounded-md border border-slate-200 px-2 py-1 text-xs text-slate-700 transition hover:bg-slate-100 dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-700"
                >
                  All
                </button>
                <button
                  type="button"
                  onClick={() => selectNone(topics)}
                  className="rounded-md border border-slate-200 px-2 py-1 text-xs text-slate-700 transition hover:bg-slate-100 dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-700"
                >
                  None
                </button>
              </span>
            </div>

            {isOpen && (
              <div className="flex flex-wrap gap-2 border-t border-slate-200 bg-slate-50 p-3 dark:border-slate-600 dark:bg-slate-900/40">
                {topics.map((topic) => {
                  const active = selected.includes(topic.topic)
                  return (
                    <button
                      key={topic.topic}
                      type="button"
                      onClick={() => toggleTopic(topic.topic)}
                      className={`rounded-full border px-3 py-1.5 text-sm transition ${
                        active
                          ? 'border-indigo-600 bg-indigo-600 text-white'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
                      }`}
                    >
                      {topic.topic_label || topic.topic} ({topic.count})
                    </button>
                  )
                })}
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}
