import { useMutation } from '@tanstack/react-query'
import { http } from '../../lib/api'

export function useFlagQuestion() {
  return useMutation({
    mutationFn: (questionId: number) =>
      http.post('/flags', { question_id: questionId }).catch((err) => {
        if (err?.response?.status === 409) return
        throw err
      }),
  })
}

export function useUnflagQuestion() {
  return useMutation({
    mutationFn: (questionId: number) => http.delete(`/flags/${questionId}`),
  })
}
