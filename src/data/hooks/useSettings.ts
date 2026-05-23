import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { http } from '../../lib/api'

export interface UserSettings {
  id: number
  daily_goal: number
  ask_confidence: boolean
  tts_auto: boolean
  theme: string
  active_library_id: string
}

export function useSettings() {
  return useQuery<UserSettings>({
    queryKey: ['settings'],
    queryFn: () => http.get('/settings').then((r) => r.data.data ?? r.data),
    staleTime: 60_000,
  })
}

export function useUpdateSettings() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (patch: Partial<Omit<UserSettings, 'id'>>) =>
      http.patch('/settings', patch).then((r) => r.data.data as UserSettings),
    onSuccess: (data, variables) => {
      qc.setQueryData(['settings'], data)
      if (variables.active_library_id !== undefined) {
        qc.invalidateQueries({ queryKey: ['topics'] })
        qc.invalidateQueries({ queryKey: ['overview'] })
        qc.invalidateQueries({ queryKey: ['stats'] })
      }
    },
  })
}
