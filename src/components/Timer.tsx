import { useEffect, useState } from 'react'

interface TimerProps {
  startedAt: number // ms epoch
  durationSeconds?: number // optional countdown
  onExpire?: () => void
}

function fmt(seconds: number) {
  const s = Math.max(0, Math.floor(seconds))
  const mm = Math.floor(s / 60)
    .toString()
    .padStart(2, '0')
  const ss = (s % 60).toString().padStart(2, '0')
  return `${mm}:${ss}`
}

export default function Timer({ startedAt, durationSeconds, onExpire }: TimerProps) {
  const [now, setNow] = useState(Date.now())

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 500)
    return () => clearInterval(id)
  }, [])

  const elapsed = (now - startedAt) / 1000
  const remaining = durationSeconds ? durationSeconds - elapsed : null

  useEffect(() => {
    if (remaining !== null && remaining <= 0 && onExpire) {
      onExpire()
    }
  }, [remaining, onExpire])

  const display = remaining !== null ? fmt(remaining) : fmt(elapsed)
  const warn = remaining !== null && remaining < 60

  return (
    <div
      className={
        'tabular-nums font-mono text-sm rounded-lg px-3 py-1 border ' +
        (warn
          ? 'bg-rose-100 dark:bg-rose-900/40 border-rose-300 dark:border-rose-700 text-rose-700 dark:text-rose-200'
          : 'bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700')
      }
    >
      {display}
    </div>
  )
}
