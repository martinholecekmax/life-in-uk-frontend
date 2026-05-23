import { useEffect, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useSession, useFinishSession, useCreateSession } from '../data/hooks/useSession'
import { useQuestion, type AnswerRecord } from '../data/hooks/useQuestions'
import { http } from '../lib/api'

function AnswerRow({ answer }: { answer: AnswerRecord & { question_id: number } }) {
  const { data: q } = useQuestion(answer.question_id)
  if (!q) return null
  return (
    <div className={`border-l-4 rounded-xl border border-slate-200 dark:border-slate-700 p-3 space-y-1 ${answer.is_correct ? 'border-l-green-500' : 'border-l-red-500'}`}>
      <p className="text-sm font-medium text-slate-900 dark:text-white">{q.question}</p>
      <p className={`text-xs font-bold ${answer.is_correct ? 'text-green-600 dark:text-green-400' : 'text-red-500'}`}>
        {answer.is_correct ? 'CORRECT' : 'WRONG'}
      </p>
      <p className="text-xs text-slate-500 dark:text-slate-400">Your answer: {answer.selected_indexes.map((i) => q.choices[i]).join(', ')}</p>
      {!answer.is_correct && (
        <p className="text-xs text-green-600 dark:text-green-400">Correct: {q.correct_indexes.map((i) => q.choices[i]).join(', ')}</p>
      )}
    </div>
  )
}

export default function Result() {
  const { id } = useParams<{ id: string }>()
  const sid = Number(id)
  const navigate = useNavigate()
  const { data: session, isLoading } = useSession(sid)
  const finishSession = useFinishSession()
  const createSession = useCreateSession()
  const startedAt = useRef(Date.now())
  const [answers, setAnswers] = useState<(AnswerRecord & { question_id: number })[]>([])

  useEffect(() => {
    if (session && !session.completed) {
      const duration = Math.round((Date.now() - startedAt.current) / 1000)
      finishSession.mutate({ id: sid, duration_seconds: duration }, {
        onSuccess: async () => {
          const res = await http.get(`/sessions/${sid}`)
          const data = res.data.data ?? res.data
          setAnswers(data.answers ?? [])
        },
      })
    } else if (session?.completed) {
      // already finished — fetch answers directly
      http.get(`/sessions/${sid}`).then((res) => {
        const data = res.data.data ?? res.data
        setAnswers(data.answers ?? [])
      })
    }
  }, [session?.id])

  const drillWeak = async () => {
    try {
      const result = await createSession.mutateAsync({ mode: 'weakest', question_count: 10 })
      if (!result.question_ids.length) {
        navigate('/')
      } else {
        navigate(`/session/${result.session.id}`, { state: { question_ids: result.question_ids } })
      }
    } catch {
      navigate('/')
    }
  }

  if (isLoading || !session) {
    return <div className="flex justify-center py-20"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600" /></div>
  }

  const total = session.question_count
  const correct = session.correct_count
  const pct = total ? Math.round((100 * correct) / total) : 0
  const passed = session.mode === 'exam' ? pct >= 75 : null

  return (
    <div className="space-y-4">
      {/* Summary card */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-6 flex flex-col items-center gap-1 text-center">
        <p className="text-sm font-bold tracking-widest text-slate-500 dark:text-slate-400 uppercase">{session.mode}</p>
        <p className="text-4xl font-bold text-slate-900 dark:text-white">{correct} / {total}</p>
        <p className={`text-2xl font-bold ${pct >= 75 ? 'text-green-500' : 'text-red-500'}`}>{pct}%</p>
        {passed !== null && (
          <p className={`text-xl font-extrabold ${passed ? 'text-green-500' : 'text-red-500'}`}>
            {passed ? 'PASS' : 'FAIL'}
          </p>
        )}
        {session.duration_seconds != null && (
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Duration: {Math.floor(session.duration_seconds / 60)}m {session.duration_seconds % 60}s
          </p>
        )}
      </div>

      <h2 className="text-lg font-bold text-slate-900 dark:text-white">Answers</h2>
      {answers.map((a) => <AnswerRow key={a.id} answer={a} />)}

      {session.mode === 'exam' && (
        <button onClick={drillWeak} className="w-full bg-amber-500 hover:bg-amber-600 text-white rounded-xl py-4 font-semibold transition">
          Drill weak topics (10 Qs)
        </button>
      )}

      <button onClick={() => navigate('/')} className="w-full bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl py-4 font-semibold transition">
        Back to Home
      </button>
    </div>
  )
}
