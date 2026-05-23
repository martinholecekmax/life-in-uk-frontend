import type { TopicSummary } from '../data/hooks/useQuestions'

interface Props {
  topics: TopicSummary[]
  selected: string[]
  onChange: (selected: string[]) => void
}

export default function TopicDrillSelector({ topics, selected, onChange }: Props) {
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
            {t.topic_label || t.topic}
          </button>
        )
      })}
    </div>
  )
}
