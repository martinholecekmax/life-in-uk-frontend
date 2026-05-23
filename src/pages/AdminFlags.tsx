// frontend/src/pages/AdminFlags.tsx
import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { getFlaggedQuestions, dismissFlags, updateQuestion, type FlaggedQuestion } from '../lib/api'
import Spinner from '../components/Spinner'

export default function AdminFlags() {
  const qc = useQueryClient()
  const { data, isLoading, isError } = useQuery({
    queryKey: ['admin-flags'],
    queryFn: getFlaggedQuestions,
  })

  const dismissMutation = useMutation({
    mutationFn: dismissFlags,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin-flags'] }),
  })

  const updateMutation = useMutation({
    mutationFn: ({ id, body }: { id: number; body: Parameters<typeof updateQuestion>[1] }) =>
      updateQuestion(id, body),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin-flags'] }),
  })

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold">Flagged Questions</h1>
      {isLoading && <Spinner />}
      {isError && <div className="text-amber-600 text-sm">Could not load flags.</div>}
      {data && data.length === 0 && (
        <div className="text-slate-500">No flagged questions.</div>
      )}
      <ul className="space-y-4">
        {(data ?? []).map((q) => (
          <FlagCard
            key={q.id}
            q={q}
            onDismiss={() => dismissMutation.mutate(q.id)}
            onSave={(body) => updateMutation.mutate({ id: q.id, body })}
          />
        ))}
      </ul>
    </div>
  )
}

function FlagCard({
  q,
  onDismiss,
  onSave,
}: {
  q: FlaggedQuestion
  onDismiss: () => void
  onSave: (body: Parameters<typeof updateQuestion>[1]) => void
}) {
  const [editing, setEditing] = useState(false)
  const [questionText, setQuestionText] = useState(q.question)
  const [explanation, setExplanation] = useState(q.explanation ?? '')
  const [choices, setChoices] = useState<string[]>(q.choices)
  const [correctIndexes, setCorrectIndexes] = useState<number[]>(q.correct_indexes ?? [])

  const handleSave = () => {
    onSave({ question: questionText, explanation, choices, correctIndexes })
    setEditing(false)
  }

  return (
    <li className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-5 space-y-3">
      <div className="flex items-start justify-between gap-3">
        <div className="space-y-1 flex-1">
          <div className="flex gap-2 text-xs text-slate-500">
            <span className="uppercase">{q.topic}</span>
            <span>·</span>
            <span className="text-rose-500 font-semibold">{q.flag_count} flag{q.flag_count !== 1 ? 's' : ''}</span>
          </div>
          {!editing ? (
            <p className="font-medium">{q.question}</p>
          ) : (
            <textarea
              className="w-full border border-slate-300 dark:border-slate-600 rounded-lg p-2 text-sm bg-white dark:bg-slate-900 resize-none"
              rows={3}
              value={questionText}
              onChange={(e) => setQuestionText(e.target.value)}
            />
          )}
        </div>
      </div>

      {editing && (
        <div className="space-y-2">
          <div className="text-xs text-slate-500 uppercase">Choices (tick = correct)</div>
          {choices.map((c, i) => (
            <div key={i} className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={correctIndexes.includes(i)}
                onChange={(e) => {
                  if (e.target.checked) setCorrectIndexes((prev) => [...prev, i].sort())
                  else setCorrectIndexes((prev) => prev.filter((x) => x !== i))
                }}
                className="accent-indigo-600"
              />
              <input
                className="flex-1 border border-slate-300 dark:border-slate-600 rounded p-1 text-sm bg-white dark:bg-slate-900"
                value={c}
                onChange={(e) => {
                  const updated = [...choices]
                  updated[i] = e.target.value
                  setChoices(updated)
                }}
              />
            </div>
          ))}
          <div className="text-xs text-slate-500 uppercase mt-2">Explanation</div>
          <textarea
            className="w-full border border-slate-300 dark:border-slate-600 rounded-lg p-2 text-sm bg-white dark:bg-slate-900 resize-none"
            rows={3}
            value={explanation}
            onChange={(e) => setExplanation(e.target.value)}
          />
        </div>
      )}

      {!editing && (
        <ul className="text-sm space-y-1">
          {q.choices.map((c, i) => (
            <li
              key={i}
              className={q.correct_indexes?.includes(i) ? 'text-emerald-600 dark:text-emerald-400 font-medium' : 'text-slate-600 dark:text-slate-400'}
            >
              {q.correct_indexes?.includes(i) ? '✓ ' : '• '}{c}
            </li>
          ))}
        </ul>
      )}

      <div className="flex gap-2 flex-wrap pt-1">
        {!editing ? (
          <button
            type="button"
            onClick={() => setEditing(true)}
            className="rounded-lg px-3 py-1.5 text-sm bg-indigo-600 text-white hover:bg-indigo-700 transition"
          >
            Edit
          </button>
        ) : (
          <>
            <button
              type="button"
              onClick={handleSave}
              className="rounded-lg px-3 py-1.5 text-sm bg-indigo-600 text-white hover:bg-indigo-700 transition"
            >
              Save
            </button>
            <button
              type="button"
              onClick={() => setEditing(false)}
              className="rounded-lg px-3 py-1.5 text-sm border border-slate-300 dark:border-slate-600 hover:bg-slate-100 dark:hover:bg-slate-700 transition"
            >
              Cancel
            </button>
          </>
        )}
        <button
          type="button"
          onClick={onDismiss}
          className="rounded-lg px-3 py-1.5 text-sm border border-slate-300 dark:border-slate-600 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700 transition"
        >
          Dismiss
        </button>
      </div>
    </li>
  )
}
