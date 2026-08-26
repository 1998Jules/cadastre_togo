// Statuts des dossiers et leurs libellés/couleurs
export const STATUTS = {
  BROUILLON: { label: 'Brouillon', color: 'bg-slate-100 text-slate-700 border-slate-200', dot: 'bg-slate-400' },
  SOUMIS: { label: 'Soumis au géomètre', color: 'bg-amber-50 text-amber-700 border-amber-200', dot: 'bg-amber-500' },
  EN_CONTROLE: { label: 'En contrôle', color: 'bg-blue-50 text-blue-700 border-blue-200', dot: 'bg-blue-500' },
  CORRECTION_DEMANDEE: { label: 'Correction demandée', color: 'bg-orange-50 text-orange-700 border-orange-200', dot: 'bg-orange-500' },
  VALIDE: { label: 'Validé', color: 'bg-emerald-50 text-emerald-700 border-emerald-200', dot: 'bg-emerald-500' },
  PRET_DEPOT: { label: 'Prêt pour dépôt', color: 'bg-teal-50 text-teal-700 border-teal-200', dot: 'bg-teal-500' },
  DEPOSE: { label: 'Déposé au Cadastre', color: 'bg-indigo-50 text-indigo-700 border-indigo-200', dot: 'bg-indigo-500' },
  EN_TRAITEMENT: { label: 'En traitement', color: 'bg-violet-50 text-violet-700 border-violet-200', dot: 'bg-violet-500' },
  TRAITE: { label: 'Traité', color: 'bg-green-50 text-green-700 border-green-200', dot: 'bg-green-600' },
  REFUSE: { label: 'Refusé', color: 'bg-red-50 text-red-700 border-red-200', dot: 'bg-red-500' },
} as const

export type StatutKey = keyof typeof STATUTS

export const STATUT_ORDER: StatutKey[] = [
  'BROUILLON', 'SOUMIS', 'EN_CONTROLE', 'CORRECTION_DEMANDEE', 'VALIDE', 'PRET_DEPOT', 'DEPOSE', 'EN_TRAITEMENT', 'TRAITE',
]

export const ROLE_LABELS: Record<string, string> = {
  CLIENT: 'Client',
  GEOMETRE: 'Géomètre agréé',
  ADMIN: 'Administrateur / OGT',
  SUPER_ADMIN: 'Super administrateur',
}

export const ROLE_COLORS: Record<string, string> = {
  CLIENT: 'bg-sky-50 text-sky-700 border-sky-200',
  GEOMETRE: 'bg-teal-50 text-teal-700 border-teal-200',
  ADMIN: 'bg-rose-50 text-rose-700 border-rose-200',
  SUPER_ADMIN: 'bg-purple-50 text-purple-700 border-purple-200',
}

export function formatBytes(bytes?: number | null) {
  if (!bytes) return '-'
  if (bytes < 1024) return `${bytes} o`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} Ko`
  return `${(bytes / 1024 / 1024).toFixed(2)} Mo`
}

export function formatDate(date?: Date | string | null, withTime = false) {
  if (!date) return '-'
  const d = typeof date === 'string' ? new Date(date) : date
  const opts: Intl.DateTimeFormatOptions = withTime
    ? { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }
    : { day: '2-digit', month: '2-digit', year: 'numeric' }
  return d.toLocaleDateString('fr-FR', opts)
}

export function timeAgo(date: Date | string) {
  const d = typeof date === 'string' ? new Date(date) : date
  const diff = Date.now() - d.getTime()
  const min = Math.floor(diff / 60000)
  if (min < 1) return 'à l\'instant'
  if (min < 60) return `il y a ${min} min`
  const h = Math.floor(min / 60)
  if (h < 24) return `il y a ${h} h`
  const days = Math.floor(h / 24)
  if (days < 30) return `il y a ${days} j`
  return formatDate(d)
}
