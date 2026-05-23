import clsx from 'clsx'
import type { ReactNode } from 'react'

interface TileProps {
  label: string
  value: ReactNode
  hint?: string
  className?: string
}

export default function Tile({ label, value, hint, className }: TileProps) {
  return (
    <div
      className={clsx(
        'rounded-2xl shadow-sm bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 p-6',
        className,
      )}
    >
      <div className="text-sm uppercase tracking-wide text-slate-500 dark:text-slate-400">{label}</div>
      <div className="mt-2 text-3xl font-semibold">{value}</div>
      {hint && <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">{hint}</div>}
    </div>
  )
}
