import { useQuery } from '@tanstack/react-query'
import { http } from '../../lib/api'

export interface Question {
  id: number
  topic: string
  type: 'single' | 'multi' | 'truefalse'
  question: string
  choices: string[]
  correct_indexes: number[]
  explanation?: string | null
  difficulty?: string | null
}

export interface TopicSummary {
  topic: string
  chapter_num: number | null
  chapter_title: string | null
  topic_label: string
  count: number
}

export interface AnswerRecord {
  id: number
  session_id: number
  question_id: number
  attempt_number: number
  selected_indexes: number[]
  is_correct: boolean
  time_ms: number | null
  confidence: number | null
  answered_at: string
}

export function useQuestion(id: number | null) {
  return useQuery<Question>({
    queryKey: ['question', id],
    queryFn: () => http.get(`/questions/${id}`).then((r) => r.data.data ?? r.data),
    enabled: id != null,
    staleTime: Infinity,
  })
}

export function useTopics() {
  return useQuery<TopicSummary[]>({
    queryKey: ['topics'],
    queryFn: () => http.get('/topics').then((r) => r.data.data ?? r.data),
    staleTime: Infinity,
  })
}

export function useWrongReview() {
  return useQuery<Question[]>({
    queryKey: ['wrong-review'],
    queryFn: () => http.get('/questions', { params: { wrong_only: true } }).then((r) => r.data.data ?? r.data),
    staleTime: 30_000,
  })
}

export function useQuestionHistory(id: number | null) {
  return useQuery<AnswerRecord[]>({
    queryKey: ['question-history', id],
    queryFn: () => http.get(`/questions/${id}/stats`).then((r) => r.data.data ?? r.data),
    enabled: id != null,
    staleTime: 30_000,
  })
}
