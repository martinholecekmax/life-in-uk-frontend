import { useQuery } from '@tanstack/react-query'
import { http } from '../../lib/api'

export interface OverviewStats {
  questions: number
  answered: number
  percent_correct_overall: number
  percent_correct_last_7_days: number
  current_streak: number
  sr_due_today: number
  today_count: number
  leech_count: number
}

export interface DailyStatus {
  today: number
  streak: number
  goal: number
  goalMet: boolean
}

export function useOverview() {
  return useQuery<OverviewStats>({
    queryKey: ['overview'],
    queryFn: () => http.get('/stats/overview').then((r) => r.data.data ?? r.data),
    staleTime: 30_000,
  })
}

export function useDailyStatus(
  settings: { daily_goal: number } | null | undefined,
  overview: OverviewStats | null | undefined
): DailyStatus | null {
  if (!settings || !overview) return null
  return {
    today: overview.today_count,
    streak: overview.current_streak,
    goal: settings.daily_goal,
    goalMet: overview.today_count >= settings.daily_goal,
  }
}
