'use client'

import { Card, CardContent } from '@/components/ui/card'
import { cn } from '@/lib/utils'

export function StatsCard({
  label, value, icon: Icon, trend, color = 'emerald', subtitle,
}: {
  label: string
  value: string | number
  icon: any
  trend?: string
  color?: 'emerald' | 'amber' | 'blue' | 'teal' | 'red' | 'violet' | 'slate' | 'orange'
  subtitle?: string
}) {
  const colors: Record<string, { bg: string; text: string; ring: string }> = {
    emerald: { bg: 'bg-emerald-50', text: 'text-emerald-600', ring: 'ring-emerald-100' },
    amber: { bg: 'bg-amber-50', text: 'text-amber-600', ring: 'ring-amber-100' },
    blue: { bg: 'bg-blue-50', text: 'text-blue-600', ring: 'ring-blue-100' },
    teal: { bg: 'bg-teal-50', text: 'text-teal-600', ring: 'ring-teal-100' },
    red: { bg: 'bg-red-50', text: 'text-red-600', ring: 'ring-red-100' },
    violet: { bg: 'bg-violet-50', text: 'text-violet-600', ring: 'ring-violet-100' },
    slate: { bg: 'bg-slate-100', text: 'text-slate-600', ring: 'ring-slate-200' },
    orange: { bg: 'bg-orange-50', text: 'text-orange-600', ring: 'ring-orange-100' },
  }
  const c = colors[color]

  return (
    <Card className="border-slate-200">
      <CardContent className="p-4">
        <div className="flex items-start justify-between">
          <div className="min-w-0">
            <div className="text-xs font-medium text-slate-500 uppercase tracking-wide truncate">{label}</div>
            <div className="text-2xl font-bold text-slate-900 mt-1">{value}</div>
            {subtitle && <div className="text-xs text-slate-400 mt-0.5">{subtitle}</div>}
          </div>
          <div className={cn('w-10 h-10 rounded-lg flex items-center justify-center ring-4 shrink-0', c.bg, c.text, c.ring)}>
            <Icon className="w-5 h-5" />
          </div>
        </div>
        {trend && <div className="text-xs text-emerald-600 font-medium mt-2">{trend}</div>}
      </CardContent>
    </Card>
  )
}
