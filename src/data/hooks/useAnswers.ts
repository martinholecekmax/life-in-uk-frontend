import { useMutation } from '@tanstack/react-query'
import { http } from '../../lib/api'

export interface SubmitAnswerResult {
  id: number
  is_correct: boolean
  correct_indexes: number[]
  explanation: string | null
}

export function useSubmitAnswer() {
  return useMutation({
    mutationFn: (payload: { session_id: number; question_id: number; selected_indexes: number[]; time_ms?: number }) =>
      http.post('/answers', payload).then((r) => r.data.data as SubmitAnswerResult),
  })
}

export function useUpdateConfidence() {
  return useMutation({
    mutationFn: ({ answerId, confidence }: { answerId: number; confidence: number }) =>
      http.patch(`/answers/${answerId}/confidence`, { confidence }).then((r) => r.data.data),
  })
}
