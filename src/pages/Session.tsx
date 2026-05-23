import { useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import { useQuestion } from '../data/hooks/useQuestions'
import { useSubmitAnswer, useUpdateConfidence } from '../data/hooks/useAnswers'
import { useSettings, useUpdateSettings } from '../data/hooks/useSettings'
import { useFlagQuestion, useUnflagQuestion } from '../data/hooks/useFlags'
import { useAuth } from '../auth/AuthContext'

export default function Session() {
  const { id } = useParams<{ id: string }>()
  const sessionId = Number(id)
  const location = useLocation()
  const navigate = useNavigate()
  const { user } = useAuth()

  const questionIds: number[] = location.state?.question_ids ?? []
  const [idx, setIdx] = useState(0)
  const [shuffleMap, setShuffleMap] = useState<number[]>([])
  const [selected, setSelected] = useState<number[]>([])
  const [submitted, setSubmitted] = useState<null | { answer_id: number; is_correct: boolean; correct_indexes: number[]; explanation: string | null }>(null)
  const [tStart, setTStart] = useState(Date.now())
  const [correctCount, setCorrectCount] = useState(0)
  const [confidenceSet, setConfidenceSet] = useState<number | null>(null)
  const [flagged, setFlagged] = useState(false)
  const [ttsActive, setTtsActive] = useState(false)
  const loadedQidRef = useRef<number | null>(null)

  const currentQid = questionIds[idx] ?? null
  const { data: question, isLoading: qLoading } = useQuestion(currentQid)
  const { data: settings } = useSettings()
  const updateSettings = useUpdateSettings()
  const submitAnswer = useSubmitAnswer()
  const updateConfidence = useUpdateConfidence()
  const flagMutation = useFlagQuestion()
  const unflagMutation = useUnflagQuestion()

  const askConf = settings?.ask_confidence ?? false
  const ttsInitRef = useRef(false)
  useEffect(() => {
    if (ttsInitRef.current || settings === undefined) return
    ttsInitRef.current = true
    setTtsActive(settings.tts_auto ?? false)
  }, [settings])
  const total = questionIds.length
  const displayChoices = question ? shuffleMap.map((orig) => question.choices[orig]) : []
  const selectedOriginal = selected.map((di) => shuffleMap[di])
  const correctDisplayIndexes = submitted ? submitted.correct_indexes.map((orig) => shuffleMap.indexOf(orig)) : []
  const progressPct = total ? ((idx + (submitted ? 1 : 0)) / total) * 100 : 0
  const isMulti = question?.type === 'multi'

  const speak = (text: string) => {
    if (!window.speechSynthesis) return
    window.speechSynthesis.cancel()
    const utt = new SpeechSynthesisUtterance(text)
    utt.lang = 'en-GB'
    window.speechSynthesis.speak(utt)
  }

  const speakQuestion = (choices: string[]) => {
    if (!question) return
    const text = `${question.question}. ${choices.map((c, i) => `Option ${String.fromCharCode(65 + i)}: ${c}.`).join(' ')}`
    speak(text)
  }

  const speakResult = (res: { is_correct: boolean; explanation: string | null }) => {
    const verdict = res.is_correct ? 'Correct.' : 'Incorrect.'
    speak(res.explanation ? `${verdict} ${res.explanation}` : verdict)
  }

  useEffect(() => {
    if (!question) return
    if (loadedQidRef.current === question.id) return
    loadedQidRef.current = question.id
    setConfidenceSet(null)
    setFlagged(false)
    setTStart(Date.now())

    // Restore submitted answer if returning from Explain page
    const savedKey = `session_answer_${sessionId}_${question.id}`
    const saved = sessionStorage.getItem(savedKey)
    if (saved) {
      const { result, map, sel } = JSON.parse(saved)
      setShuffleMap(map)
      setSelected(sel)
      setSubmitted(result)
      return () => window.speechSynthesis?.cancel()
    }

    setSelected([])
    setSubmitted(null)
    const map = question.choices.map((_, i) => i).sort(() => Math.random() - 0.5)
    setShuffleMap(map)
    if (settings?.tts_auto) speakQuestion(map.map((orig) => question.choices[orig]))
    return () => window.speechSynthesis?.cancel()
  }, [question?.id])

  const toggle = (i: number) => {
    if (submitted) return
    setSelected((s) => isMulti ? (s.includes(i) ? s.filter((x) => x !== i) : [...s, i]) : [i])
  }

  const onSubmit = async () => {
    if (!question || submitted || !selected.length) return
    const res = await submitAnswer.mutateAsync({
      session_id: sessionId,
      question_id: question.id,
      selected_indexes: selectedOriginal,
      time_ms: Date.now() - tStart,
    })
    const result = { answer_id: res.id, is_correct: res.is_correct, correct_indexes: res.correct_indexes, explanation: res.explanation }
    setSubmitted(result)
    if (res.is_correct) setCorrectCount((c) => c + 1)
    if (settings?.tts_auto) speakResult(result)
    // Persist so returning from Explain restores the answered state
    sessionStorage.setItem(`session_answer_${sessionId}_${question.id}`, JSON.stringify({ result, map: shuffleMap, sel: selected }))
  }

  const onNext = () => {
    window.speechSynthesis?.cancel()
    if (idx + 1 >= total) {
      navigate(`/session/${sessionId}/result`)
    } else {
      setIdx(idx + 1)
    }
  }

  const onFlag = () => {
    if (!question) return
    if (flagged) { setFlagged(false); unflagMutation.mutate(question.id) }
    else { setFlagged(true); flagMutation.mutate(question.id) }
  }

  const onTts = () => {
    if (!question) return
    if (ttsActive) {
      window.speechSynthesis?.cancel()
      setTtsActive(false)
      updateSettings.mutate({ tts_auto: false })
    } else {
      setTtsActive(true)
      updateSettings.mutate({ tts_auto: true })
      if (submitted) speakResult(submitted)
      else speakQuestion(displayChoices)
    }
  }

  if (qLoading || !question) {
    return <div className="flex justify-center py-20"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600" /></div>
  }

  return (
    <div className="space-y-4">
      {/* Progress bar */}
      <div className="h-1.5 rounded-full bg-slate-200 dark:bg-slate-700">
        <div className="h-1.5 rounded-full bg-indigo-600 transition-all" style={{ width: `${progressPct}%` }} />
      </div>

      <p className="text-xs text-slate-500 dark:text-slate-400">
        {idx + 1} / {total} · {correctCount} correct · {question.topic}
      </p>

      {/* Question row */}
      <div className="flex items-start gap-2">
        <p className="flex-1 text-lg font-semibold text-slate-900 dark:text-white leading-snug">{question.question}</p>
        <button
          onClick={onTts}
          className={`w-10 h-10 flex-shrink-0 border rounded-lg flex items-center justify-center text-lg transition ${
            ttsActive ? 'border-indigo-600 bg-indigo-600/10' : 'border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-800'
          }`}
        >
          {ttsActive ? '🔊' : '🔇'}
        </button>
        <button
          onClick={onFlag}
          className={`w-10 h-10 flex-shrink-0 border rounded-lg flex items-center justify-center text-sm font-bold transition ${
            flagged ? 'border-amber-500 bg-amber-500 text-white' : 'border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-500'
          }`}
        >
          ⚑
        </button>
      </div>

      {isMulti && <p className="text-sm text-amber-500 font-medium">Select all that apply.</p>}

      {/* Choices */}
      <div className="space-y-2.5">
        {displayChoices.map((c, i) => {
          const isSel = selected.includes(i)
          const isCorrect = correctDisplayIndexes.includes(i)
          const isWrong = submitted && isSel && !isCorrect
          let cls = 'border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-800'
          if (submitted) {
            if (isCorrect) cls = 'border-green-500 bg-green-50 dark:bg-green-900/20'
            else if (isWrong) cls = 'border-red-500 bg-red-50 dark:bg-red-900/20'
          } else if (isSel) {
            cls = 'border-indigo-500 bg-indigo-50 dark:bg-indigo-900/20'
          }
          return (
            <button
              key={i}
              onClick={() => toggle(i)}
              className={`w-full text-left border rounded-xl p-4 transition ${cls}`}
            >
              <span className="text-sm text-slate-900 dark:text-white leading-snug">{c}</span>
            </button>
          )
        })}
      </div>

      {/* Explanation */}
      {submitted && (
        <div className={`rounded-xl border p-4 space-y-2 ${submitted.is_correct ? 'border-green-500 bg-green-50 dark:bg-green-900/20' : 'border-red-500 bg-red-50 dark:bg-red-900/20'}`}>
          <p className={`text-sm font-bold ${submitted.is_correct ? 'text-green-600 dark:text-green-400' : 'text-red-600 dark:text-red-400'}`}>
            {submitted.is_correct ? 'Correct' : 'Incorrect'}
          </p>
          {submitted.explanation && <p className="text-sm text-slate-700 dark:text-slate-300">{submitted.explanation}</p>}
          {user?.ai_enabled ? (
            <button
              onClick={() => navigate(`/explain/${question.id}`)}
              className="mt-1 border border-indigo-500 text-indigo-600 dark:text-indigo-400 text-sm font-bold rounded-lg px-3 py-2 hover:bg-indigo-50 dark:hover:bg-indigo-900/20 transition"
            >
              ✨ Explain with AI
            </button>
          ) : (
            <p className="text-xs text-slate-500 dark:text-slate-400">AI not enabled for your account</p>
          )}
        </div>
      )}

      {/* Confidence */}
      {submitted && askConf && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-4 space-y-2">
          <p className="text-xs text-slate-500 dark:text-slate-400">How sure were you?</p>
          <div className="flex gap-2">
            {[{ v: 1, label: 'Guessed' }, { v: 2, label: 'Unsure' }, { v: 3, label: 'Certain' }].map((c) => (
              <button
                key={c.v}
                onClick={async () => {
                  setConfidenceSet(c.v)
                  if (submitted) await updateConfidence.mutateAsync({ answerId: submitted.answer_id, confidence: c.v })
                }}
                className={`flex-1 border rounded-xl py-2.5 text-sm font-semibold transition ${
                  confidenceSet === c.v
                    ? 'border-indigo-600 bg-indigo-600 text-white'
                    : 'border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                }`}
              >
                {c.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Submit / Next */}
      {!submitted ? (
        <button
          disabled={!selected.length}
          onClick={onSubmit}
          className="w-full bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 text-white rounded-xl py-4 font-semibold transition"
        >
          Submit
        </button>
      ) : (
        <button
          onClick={onNext}
          className="w-full bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl py-4 font-semibold transition"
        >
          {idx + 1 >= total ? 'Finish' : 'Next'}
        </button>
      )}
    </div>
  )
}
