'use client'

import { STATUTS, STATUT_ORDER } from '@/lib/constants'
import { cn } from '@/lib/utils'
import { Check } from 'lucide-react'

export function StatusTimeline({ statut }: { statut: string }) {
  // Chemin simplifié du workflow
  const flow = [
    { key: 'BROUILLON', label: 'Brouillon' },
    { key: 'SOUMIS', label: 'Soumis' },
    { key: 'EN_CONTROLE', label: 'Contrôle' },
    { key: 'VALIDE', label: 'Validé' },
    { key: 'DEPOSE', label: 'Déposé' },
    { key: 'TRAITE', label: 'Traité' },
  ]
  const currentIdx = flow.findIndex((f) => f.key === statut)
  const isRefuse = statut === 'REFUSE'
  const isCorrection = statut === 'CORRECTION_DEMANDEE'
  const isPretDepot = statut === 'PRET_DEPOT'

  return (
    <div className="py-2">
      <div className="flex items-center gap-1">
        {flow.map((f, i) => {
          const done = currentIdx > i || (currentIdx === i && !isRefuse)
          const active = currentIdx === i
          return (
            <div key={f.key} className="flex-1 flex flex-col items-center">
              <div className="w-full flex items-center">
                {i > 0 && <div className={cn('flex-1 h-0.5', done ? 'bg-emerald-500' : 'bg-slate-200')} />}
                <div className={cn(
                  'w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-semibold shrink-0',
                  done ? 'bg-emerald-500 text-white' : active ? 'bg-emerald-100 text-emerald-700 border-2 border-emerald-500' : 'bg-slate-100 text-slate-400'
                )}>
                  {done ? <Check className="w-3 h-3" /> : i + 1}
                </div>
                {i < flow.length - 1 && <div className={cn('flex-1 h-0.5', currentIdx > i ? 'bg-emerald-500' : 'bg-slate-200')} />}
              </div>
              <div className={cn('text-[10px] mt-1', active || done ? 'text-emerald-700 font-medium' : 'text-slate-400')}>{f.label}</div>
            </div>
          )
        })}
      </div>
      {isRefuse && <div className="text-xs text-red-600 font-medium mt-2 text-center">Dossier refusé</div>}
      {isCorrection && <div className="text-xs text-orange-600 font-medium mt-2 text-center">Correction demandée</div>}
      {isPretDepot && <div className="text-xs text-teal-600 font-medium mt-2 text-center">Prêt pour dépôt</div>}
    </div>
  )
}
