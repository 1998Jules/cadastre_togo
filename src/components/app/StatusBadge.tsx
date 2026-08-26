'use client'

import { STATUTS, type StatutKey } from '@/lib/constants'
import { cn } from '@/lib/utils'

export function StatusBadge({ statut, className }: { statut: string; className?: string }) {
  const s = STATUTS[statut as StatutKey] || { label: statut, color: 'bg-slate-100 text-slate-700 border-slate-200', dot: 'bg-slate-400' }
  return (
    <span className={cn('inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-xs font-medium whitespace-nowrap', s.color, className)}>
      <span className={cn('w-1.5 h-1.5 rounded-full', s.dot)} />
      {s.label}
    </span>
  )
}
