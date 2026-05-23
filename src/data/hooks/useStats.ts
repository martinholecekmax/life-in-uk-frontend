import { useQuery } from '@tanstack/react-query'
import { http } from '../../lib/api'

export interface TopicAccuracy {
  topic: string
  chapter_num: number | null
  chapter_title: string | null
  topic_label: string
  total_questions: number
  answered: number
  attempts: number
  correct: number
  wrong: number
  accuracy: number
  coverage: number
}

export function useByTopic() {
  return useQuery<TopicAccuracy[]>({
    queryKey: ['stats', 'by-topic'],
    queryFn: () => http.get('/stats/by-topic').then((r) => r.data.data ?? r.data),
    staleTime: 60_000,
  })
}
