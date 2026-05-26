import { useState, useEffect, useRef } from 'react'
import { useSearchParams, useNavigate } from 'react-router-dom'
import {
  useFlashcardsDue,
  useSubmitFlashcardReview,
  useFlagFlashcard,
  useUnflagFlashcard,
} from '../data/hooks/useFlashcards'
import { useSettings, useUpdateSettings } from '../data/hooks/useSettings'

function previewSm2(
  card: { ease_factor: number; interval_days: number; repetitions: number },
  rating: 0 | 2 | 3,
): number {
  const { ease_factor: ef, interval_days: iv, repetitions: rep } = card
  if (rating === 0) return 1
  if (rating === 2) return rep === 0 ? 1 : rep === 1 ? 6 : Math.ceil(iv * ef)
  return rep === 0 ? 4 : Math.ceil(iv * ef * 1.3)
}

function speakText(text: string) {
  speechSynthesis.cancel()
  const u = new SpeechSynthesisUtterance(text)
  u.lang = 'en-GB'
  u.rate = 1.0
  speechSynthesis.speak(u)
}

export default function FlashcardReview() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const topic = params.get('topic') || null

  const { data: cards, isLoading } = useFlashcardsDue(topic)
  const reviewMutation = useSubmitFlashcardReview()
  const flagMutation = useFlagFlashcard()
  const unflagMutation = useUnflagFlashcard()
  const { data: settings } = useSettings()
  const updateSettings = useUpdateSettings()

  const [idx, setIdx] = useState(0)
  const [flipped, setFlipped] = useState(false)
  const [reviewedCount, setReviewedCount] = useState(0)
  const [flagged, setFlagged] = useState(false)
  const ttsAutoRef = useRef(false)

  const ttsAuto = settings?.tts_auto ?? false
  ttsAutoRef.current = ttsAuto

  const card = cards?.[idx]
  const total = cards?.length ?? 0

  useEffect(() => {
    speechSynthesis.cancel()
    setFlipped(false)
    setFlagged(false)
    if (ttsAutoRef.current && cards?.[idx]) {
      speakText(cards[idx].front)
    }
    return () => { speechSynthesis.cancel() }
  }, [idx, cards])

  const doFlip = () => {
    if (flipped) return
    setFlipped(true)
    if (ttsAutoRef.current && card) {
      speakText(`${card.front}. Answer: ${card.back}`)
    }
  }

  const onPressTts = async () => {
    if (!card) return
    if (speechSynthesis.speaking) {
      speechSynthesis.cancel()
      updateSettings.mutate({ tts_auto: false })
    } else if (!ttsAuto) {
      updateSettings.mutate({ tts_auto: true })
      speakText(flipped ? `${card.front}. Answer: ${card.back}` : card.front)
    } else {
      speakText(flipped ? `${card.front}. Answer: ${card.back}` : card.front)
    }
  }

  const onFlag = () => {
    if (!card) return
    if (flagged) {
      setFlagged(false)
      unflagMutation.mutate(card.id)
    } else {
      setFlagged(true)
      flagMutation.mutate(card.id)
    }
  }

  const doRate = async (rating: 0 | 2 | 3) => {
    if (!card) return
    speechSynthesis.cancel()
    try {
      await reviewMutation.mutateAsync({ flashcard_id: card.id, rating })
      setReviewedCount((c) => c + 1)
      if (idx + 1 < total) {
        setIdx((i) => i + 1)
      } else {
        navigate('/flashcards')
      }
    } catch {}
  }

  if (isLoading) {
    return (
      <div className="flex justify-center py-20">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600" />
      </div>
    )
  }

  if (!cards || cards.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-20 gap-4">
        <p className="text-slate-500 dark:text-slate-400 text-base">No cards due right now!</p>
        <button
          onClick={() => navigate('/flashcards')}
          className="bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl px-6 py-3 font-semibold transition"
        >
          Go Back
        </button>
      </div>
    )
  }

  if (!card) {
    return (
      <div className="flex flex-col items-center justify-center py-20 gap-4">
        <p className="text-slate-500 dark:text-slate-400 text-base">
          Session complete! Reviewed {reviewedCount} cards.
        </p>
        <button
          onClick={() => navigate('/flashcards')}
          className="bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl px-6 py-3 font-semibold transition"
        >
          Done
        </button>
      </div>
    )
  }

  const previewInterval = (rating: 0 | 2 | 3) => {
    const next = previewSm2(card, rating)
    if (next <= 0) return '< 1 day'
    if (next === 1) return '1 day'
    return `${next} days`
  }

  const progressPct = total ? ((idx + (flipped ? 1 : 0)) / total) * 100 : 0

  return (
    <div className="space-y-4">
      {/* Progress bar */}
      <div className="h-1.5 rounded-full bg-slate-200 dark:bg-slate-700">
        <div
          className="h-1.5 rounded-full bg-indigo-600 transition-all"
          style={{ width: `${progressPct}%` }}
        />
      </div>
      <p className="text-xs text-slate-500 dark:text-slate-400">
        {idx + 1} / {total} &middot; {reviewedCount} reviewed &middot;{' '}
        {(card.topic || '').replace(/-/g, ' ')}
      </p>

      {/* TTS + Flag toolbar */}
      <div className="flex justify-end gap-2.5">
        <button
          onClick={onPressTts}
          className={`w-10 h-10 flex items-center justify-center rounded-lg border text-lg transition ${
            ttsAuto
              ? 'border-indigo-600 bg-indigo-600/10'
              : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800'
          }`}
        >
          {ttsAuto ? '\u{1F50A}' : '\u{1F507}'}
        </button>
        <button
          onClick={onFlag}
          className={`w-10 h-10 flex items-center justify-center rounded-lg border text-sm font-bold transition ${
            flagged
              ? 'border-red-500 bg-red-500 text-white'
              : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-400'
          }`}
        >
          &#x2691;
        </button>
      </div>

      {/* Flip card */}
      <div
        className="relative cursor-pointer select-none"
        style={{ perspective: '1000px', minHeight: '220px' }}
        onClick={doFlip}
      >
        {/* Front face */}
        <div
          className="absolute inset-0 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-6 py-8 flex flex-col items-center justify-center text-center transition-transform duration-500"
          style={{
            backfaceVisibility: 'hidden',
            transform: flipped ? 'rotateY(90deg)' : 'rotateY(0deg)',
          }}
        >
          <p className="text-[11px] uppercase tracking-widest text-slate-400 dark:text-slate-500 mb-4">
            Question
          </p>
          <p className="text-lg leading-7 text-slate-900 dark:text-white">{card.front}</p>
          {!flipped && (
            <p className="text-sm text-slate-400 dark:text-slate-500 mt-5">
              Click to reveal answer
            </p>
          )}
        </div>

        {/* Back face */}
        <div
          className="absolute inset-0 rounded-2xl border border-green-500 bg-white dark:bg-slate-800 px-6 py-8 flex flex-col items-center justify-center text-center transition-transform duration-500"
          style={{
            backfaceVisibility: 'hidden',
            transform: flipped ? 'rotateY(0deg)' : 'rotateY(-90deg)',
          }}
        >
          <p className="text-sm text-slate-400 dark:text-slate-500 leading-5 mb-4">{card.front}</p>
          <p className="text-[11px] uppercase tracking-widest text-slate-400 dark:text-slate-500 mb-4">
            Answer
          </p>
          <p className="text-xl font-semibold text-green-500 leading-8">{card.back}</p>
        </div>
      </div>

      {/* Rating buttons */}
      {flipped && (
        <div className="grid grid-cols-3 gap-3 pt-2 pb-4">
          <button
            onClick={() => doRate(0)}
            disabled={reviewMutation.isPending}
            className="bg-red-500 hover:bg-red-600 disabled:opacity-50 text-white rounded-xl py-3.5 text-center transition"
          >
            <span className="block text-sm font-semibold">Again</span>
            <span className="block text-[11px] opacity-70 mt-0.5">{previewInterval(0)}</span>
          </button>
          <button
            onClick={() => doRate(2)}
            disabled={reviewMutation.isPending}
            className="bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white rounded-xl py-3.5 text-center transition"
          >
            <span className="block text-sm font-semibold">Good</span>
            <span className="block text-[11px] opacity-70 mt-0.5">{previewInterval(2)}</span>
          </button>
          <button
            onClick={() => doRate(3)}
            disabled={reviewMutation.isPending}
            className="bg-green-500 hover:bg-green-600 disabled:opacity-50 text-white rounded-xl py-3.5 text-center transition"
          >
            <span className="block text-sm font-semibold">Easy</span>
            <span className="block text-[11px] opacity-70 mt-0.5">{previewInterval(3)}</span>
          </button>
        </div>
      )}
    </div>
  )
}
