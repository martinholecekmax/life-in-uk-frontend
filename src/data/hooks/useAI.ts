import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { http } from '../../lib/api'

export interface ChatMsg {
  role: 'user' | 'assistant'
  content: string
}

export function useConversation(questionId: number | null) {
  return useQuery<ChatMsg[] | null>({
    queryKey: ['ai-conversation', questionId],
    queryFn: () => http.get(`/ai/conversations/${questionId}`).then((r) => r.data.data),
    enabled: questionId != null,
    staleTime: Infinity,
  })
}

export function useSendMessage() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ question_id, messages }: { question_id: number; messages: ChatMsg[] }) =>
      http.post('/ai/explain', { question_id, messages }).then((r) => r.data.data.message as string),
    onSuccess: (_, { question_id }) => {
      qc.invalidateQueries({ queryKey: ['ai-conversation', question_id] })
    },
  })
}
