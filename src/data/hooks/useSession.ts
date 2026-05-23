import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { http } from '../../lib/api'

export type SessionMode = 'topic' | 'mixed' | 'sr' | 'exam' | 'wrong-pool' | 'leech' | 'weakest'

export interface SessionRecord {
  id: number
  mode: SessionMode
  topics: string[] | null
  question_count: number
  correct_count: number
  duration_seconds: number | null
  completed: boolean
  started_at: string
  finished_at: string | null
}

export interface SessionWithQuestions {
  session: SessionRecord
  question_ids: number[]
}

export function useSession(id: number | null) {
  return useQuery<SessionRecord>({
    queryKey: ['session', id],
    queryFn: () => http.get(`/sessions/${id}`).then((r) => r.data.data ?? r.data),
    enabled: id != null,
    staleTime: Infinity,
  })
}

export function useCreateSession() {
  return useMutation({
    mutationFn: (payload: { mode: SessionMode; topics?: string[]; question_count?: number }) =>
      http.post('/sessions', payload).then((r) => r.data.data as SessionWithQuestions),
  })
}

export function useFinishSession() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, duration_seconds }: { id: number; duration_seconds: number }) =>
      http.post(`/sessions/${id}/finish`, { duration_seconds }).then((r) => r.data.data as SessionRecord),
    onSuccess: (data, { id }) => {
      qc.setQueryData(['session', id], (old: SessionRecord | undefined) => ({ ...old, ...data }))
      qc.invalidateQueries({ queryKey: ['overview'] })
      qc.invalidateQueries({ queryKey: ['stats'] })
      qc.invalidateQueries({ queryKey: ['wrong-review'] })
    },
  })
}
