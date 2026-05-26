import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { http } from '../../lib/api'

export interface FlashcardDue {
  id: number
  library_id: string
  topic: string
  chapter_num: number | null
  chapter_title: string | null
  front: string
  back: string
  source_page: number | null
  review_id: number | null
  ease_factor: number
  interval_days: number
  repetitions: number
  due_date: string | null
}

export interface FlashcardStats {
  total: number
  known: number
  learning: number
  unseen: number
  due_today: number
  seen: number
  again_count: number
  good_count: number
  easy_count: number
  avg_ease: number
}

export interface FlashcardTopic {
  topic: string
  chapter_num: number | null
  chapter_title: string | null
  card_count: number
  due_count: number
}

export interface ReviewResult {
  review_id: number
  ease_factor: number
  interval_days: number
  repetitions: number
  due_date: string | null
}

export function useFlashcardsDue(topic?: string | null) {
  return useQuery<FlashcardDue[]>({
    queryKey: ['flashcards-due', topic ?? 'all'],
    queryFn: () =>
      http
        .get('/flashcards/due', { params: { topic: topic || undefined } })
        .then((r) => r.data.data),
    staleTime: 30_000,
  })
}

export function useFlashcardsStats() {
  return useQuery<FlashcardStats>({
    queryKey: ['flashcards-stats'],
    queryFn: () => http.get('/flashcards/stats').then((r) => r.data.data),
    staleTime: 30_000,
  })
}

export function useFlashcardsTopics() {
  return useQuery<FlashcardTopic[]>({
    queryKey: ['flashcards-topics'],
    queryFn: () => http.get('/flashcards/topics').then((r) => r.data.data),
    staleTime: 60_000,
  })
}

export function useFlagFlashcard() {
  return useMutation({
    mutationFn: (flashcardId: number) =>
      http.post('/flashcards/flag', { flashcard_id: flashcardId }).then((r) => r.data),
    onError: (err: any) => {
      if (err?.response?.status === 409) return
    },
  })
}

export function useUnflagFlashcard() {
  return useMutation({
    mutationFn: (flashcardId: number) =>
      http.delete(`/flashcards/flag/${flashcardId}`).then((r) => r.data),
  })
}

export function useSubmitFlashcardReview() {
  const qc = useQueryClient()
  return useMutation<ReviewResult, Error, { flashcard_id: number; rating: 0 | 2 | 3 }>({
    mutationFn: (payload) =>
      http.post('/flashcards/review', payload).then((r) => r.data.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['flashcards-due'] })
      qc.invalidateQueries({ queryKey: ['flashcards-stats'] })
      qc.invalidateQueries({ queryKey: ['flashcards-topics'] })
      qc.invalidateQueries({ queryKey: ['overview'] })
    },
  })
}
