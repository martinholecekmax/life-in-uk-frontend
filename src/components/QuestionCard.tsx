import { useEffect, useMemo, useState } from 'react'
import clsx from 'clsx'
import type { Question } from '../lib/api'

export interface AnswerOutcome {
  selected: number[]
  is_correct: boolean
  correct_indexes: number[]
  explanation: string
}

interface QuestionCardProps {
  question: Question
  isSrMode?: boolean
  onSubmit: (selected: number[]) => Promise<AnswerOutcome>
  onNext: (rating?: 0 | 1 | 2 | 3) => void
}

export default function QuestionCard({ question, isSrMode, onSubmit, onNext }: QuestionCardProps) {
  const [selected, setSelected] = useState<number[]>([])
  const [submitting, setSubmitting] = useState(false)
  const [outcome, setOutcome] = useState<AnswerOutcome | null>(null)

  // reset when question changes
  useEffect(() => {
    setSelected([])
    setOutcome(null)
    setSubmitting(false)
  }, [question.id])

  const isMulti = question.type === 'multi'

  const toggle = (i: number) => {
    if (outcome) return
    if (isMulti) {
      setSelected((curr) => (curr.includes(i) ? curr.filter((x) => x !== i) : [...curr, i].sort()))
    } else {
      setSelected([i])
    }
  }

  const canSubmit = selected.length > 0 && !outcome && !submitting

  const submit = async () => {
    if (!canSubmit) return
    setSubmitting(true)
    try {
      const result = await onSubmit(selected)
      setOutcome(result)
    } finally {
      setSubmitting(false)
    }
  }

  // keyboard: 1-4 select, Enter submit/next
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key >= '1' && e.key <= '9') {
        const idx = parseInt(e.key, 10) - 1
        if (idx < question.choices.length) {
          toggle(idx)
        }
      } else if (e.key === 'Enter') {
        if (!outcome) {
          submit()
        } else if (!isSrMode) {
          onNext()
        }
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected, outcome, question.id])

  const correctSet = useMemo(() => new Set(outcome?.correct_indexes ?? []), [outcome])

  return (
    <div className="rounded-2xl shadow-sm bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 p-6 transition">
      <div className="text-xs uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-2">
        {question.topic} · {question.type}
      </div>
      <h2 className="text-xl font-semibold mb-2">{question.question}</h2>

      {isMulti && (
        <div className="mb-4 inline-flex items-center gap-2 rounded-full bg-amber-100 dark:bg-amber-900/40 text-amber-800 dark:text-amber-200 px-3 py-1 text-xs font-semibold uppercase tracking-wide border border-amber-300 dark:border-amber-700">
          <span>☑</span> Select all that apply
        </div>
      )}

      <ul className="space-y-2">
        {question.choices.map((choice, i) => {
          const isSelected = selected.includes(i)
          const isCorrect = outcome && correctSet.has(i)
          const isMissedCorrect = outcome && correctSet.has(i) && !isSelected
          const isWrongPick = outcome && isSelected && !correctSet.has(i)
          const isCorrectPick = outcome && isSelected && correctSet.has(i)
          return (
            <li key={i}>
              <button
                type="button"
                onClick={() => toggle(i)}
                disabled={!!outcome}
                className={clsx(
                  'w-full text-left rounded-lg border-2 px-4 py-3 transition flex items-start gap-3',
                  !outcome && isSelected && 'border-indigo-500 bg-indigo-50 dark:bg-indigo-950/40',
                  !outcome && !isSelected && 'border-slate-200 dark:border-slate-700 hover:border-indigo-400',
                  isCorrectPick && 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40',
                  isMissedCorrect && 'border-sky-500 bg-sky-50 dark:bg-sky-950/40',
                  isWrongPick && 'border-rose-500 bg-rose-50 dark:bg-rose-950/40',
                )}
              >
                <span
                  className={clsx(
                    'mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center border-2 text-xs',
                    isMulti ? 'rounded-md' : 'rounded-full',
                    isSelected
                      ? 'border-indigo-500 bg-indigo-500 text-white'
                      : 'border-slate-300 dark:border-slate-600',
                    isCorrect && 'border-emerald-500 bg-emerald-500 text-white',
                    isWrongPick && 'border-rose-500 bg-rose-500 text-white',
                  )}
                >
                  {isSelected || isCorrect ? (isMulti ? '✓' : '●') : ''}
                </span>
                <span className="font-mono text-xs text-slate-500 mt-1">{i + 1}</span>
                <span className="flex-1">{choice}</span>
                {isMissedCorrect && (
                  <span className="text-xs font-semibold text-sky-700 dark:text-sky-300 mt-1">
                    Correct answer
                  </span>
                )}
              </button>
            </li>
          )
        })}
      </ul>

      <div className="mt-5 flex items-center gap-3">
        {!outcome && (
          <button
            type="button"
            onClick={submit}
            disabled={!canSubmit}
            className="bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 text-white rounded-lg px-4 py-2 transition"
          >
            {submitting ? 'Checking…' : 'Submit'}
          </button>
        )}
        {outcome && !isSrMode && (
          <button
            type="button"
            onClick={() => onNext()}
            className="bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg px-4 py-2 transition"
          >
            Next
          </button>
        )}
      </div>

      {outcome && (
        <div className="mt-5 transition opacity-100 translate-y-0">
          <div
            className={clsx(
              'rounded-lg border px-4 py-3 mb-3',
              outcome.is_correct
                ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-500 text-emerald-800 dark:text-emerald-200'
                : 'bg-rose-50 dark:bg-rose-950/40 border-rose-500 text-rose-800 dark:text-rose-200',
            )}
          >
            {outcome.is_correct ? 'Correct' : 'Incorrect'}
          </div>
          <div className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
            {outcome.explanation}
          </div>

          {isSrMode && (
            <div className="mt-4 grid grid-cols-4 gap-2">
              {(['Again', 'Hard', 'Good', 'Easy'] as const).map((label, idx) => (
                <button
                  key={label}
                  type="button"
                  onClick={() => onNext(idx as 0 | 1 | 2 | 3)}
                  className="rounded-lg px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700 transition"
                >
                  {label}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
