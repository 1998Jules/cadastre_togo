'use client'

import { useEffect, useMemo, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { useToast } from '@/hooks/use-toast'
import { cn } from '@/lib/utils'
import {
  Building2, Search, Loader2, Filter, MapPin, Briefcase, FileText, ShieldCheck,
  FolderOpen, LandPlot, BadgeCheck, RefreshCw,
} from 'lucide-react'

interface GeometreUser {
  id: string
  name: string
  email: string
  phone?: string | null
  avatar?: string | null
  active: boolean
}

interface GeometreRow {
  id: string
  numeroAgrement: string
  cabinet: string | null
  zoneIntervention: string | null
  specialite: string | null
  statut: string
  user: GeometreUser
  _count?: { dossiers: number; parcelles: number; vignettes: number }
}

const STATUTS_GEOM = {
  ACTIF: { label: 'Actif', color: 'bg-emerald-50 text-emerald-700 border-emerald-200', dot: 'bg-emerald-500' },
  INACTIF: { label: 'Inactif', color: 'bg-slate-100 text-slate-600 border-slate-200', dot: 'bg-slate-400' },
  SUSPENDU: { label: 'Suspendu', color: 'bg-red-50 text-red-700 border-red-200', dot: 'bg-red-500' },
} as const

function initials(name: string) {
  return name.split(' ').map((n) => n[0]).slice(0, 2).join('').toUpperCase()
}

export function GeometresView() {
  const { toast } = useToast()
  const [geometres, setGeometres] = useState<GeometreRow[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [statut, setStatut] = useState<string>('all')
  const [updatingId, setUpdatingId] = useState<string | null>(null)

  async function load() {
    setLoading(true)
    try {
      const params = new URLSearchParams()
      if (search.trim()) params.set('search', search.trim())
      if (statut !== 'all') params.set('statut', statut)
      const res = await fetch('/api/geometres?' + params.toString())
      const data = await res.json()
      setGeometres(data.geometres || [])
    } catch {
      toast({ title: 'Erreur', description: 'Impossible de charger les géomètres', variant: 'destructive' })
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
  }, [statut])

  async function changeStatut(g: GeometreRow, newStatut: string) {
    if (newStatut === g.statut) return
    setUpdatingId(g.id)
    try {
      const res = await fetch('/api/geometres', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: g.id, statut: newStatut }),
      })
      if (!res.ok) {
        const d = await res.json()
        throw new Error(d.error || 'Échec de la mise à jour')
      }
      setGeometres((prev) => prev.map((x) => (x.id === g.id ? { ...x, statut: newStatut } : x)))
      toast({
        title: 'Statut mis à jour',
        description: `${g.user.name} est maintenant ${STATUTS_GEOM[newStatut as keyof typeof STATUTS_GEOM]?.label || newStatut}`,
      })
    } catch (e: any) {
      toast({ title: 'Erreur', description: e.message, variant: 'destructive' })
    } finally {
      setUpdatingId(null)
    }
  }

  const summary = useMemo(() => {
    const total = geometres.length
    const actifs = geometres.filter((g) => g.statut === 'ACTIF').length
    const suspendus = geometres.filter((g) => g.statut === 'SUSPENDU').length
    const inactifs = geometres.filter((g) => g.statut === 'INACTIF').length
    const totalDossiers = geometres.reduce((s, g) => s + (g._count?.dossiers || 0), 0)
    const totalVignettes = geometres.reduce((s, g) => s + (g._count?.vignettes || 0), 0)
    return { total, actifs, suspendus, inactifs, totalDossiers, totalVignettes }
  }, [geometres])

  const statCards = [
    { label: 'Total géomètres', value: summary.total, icon: Building2, color: 'bg-emerald-50 text-emerald-600 ring-emerald-100' },
    { label: 'Actifs', value: summary.actifs, icon: ShieldCheck, color: 'bg-teal-50 text-teal-600 ring-teal-100' },
    { label: 'Suspendus', value: summary.suspendus, icon: Briefcase, color: 'bg-red-50 text-red-600 ring-red-100' },
    { label: 'Vignettes émises', value: summary.totalVignettes, icon: BadgeCheck, color: 'bg-emerald-50 text-emerald-600 ring-emerald-100' },
  ]

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-start gap-3">
        <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-emerald-600 to-teal-700 flex items-center justify-center text-white shrink-0">
          <Building2 className="w-5 h-5" />
        </div>
        <div>
          <h2 className="text-xl font-bold text-slate-900">Géomètres agréés</h2>
          <p className="text-sm text-slate-500">
            Annuaire et gestion des géomètres assermentés {summary.total > 0 && `· ${summary.actifs} actif(s)`}
          </p>
        </div>
      </div>

      {/* Stats summary */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {statCards.map((s) => (
          <Card key={s.label} className="border-slate-200">
            <CardContent className="p-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-xs font-medium text-slate-500 uppercase tracking-wide">{s.label}</div>
                  <div className="text-2xl font-bold text-slate-900 mt-1">{s.value}</div>
                </div>
                <div className={cn('w-9 h-9 rounded-lg flex items-center justify-center ring-4 shrink-0', s.color)}>
                  <s.icon className="w-4 h-4" />
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && load()}
            placeholder="Rechercher (agrément, cabinet, zone, nom...)"
            className="pl-9"
          />
        </div>
        <Select value={statut} onValueChange={setStatut}>
          <SelectTrigger className="w-full sm:w-56">
            <Filter className="w-4 h-4 mr-2 text-slate-400" />
            <SelectValue placeholder="Tous les statuts" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Tous les statuts</SelectItem>
            {Object.entries(STATUTS_GEOM).map(([k, v]) => (
              <SelectItem key={k} value={k}>{v.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Button onClick={load} variant="secondary" className="shrink-0">
          <RefreshCw className="w-4 h-4 mr-2" /> Actualiser
        </Button>
      </div>

      {/* Cards grid */}
      {loading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="w-6 h-6 animate-spin text-emerald-600" />
        </div>
      ) : geometres.length === 0 ? (
        <Card className="border-slate-200">
          <CardContent className="py-20 text-center px-4">
            <Building2 className="w-10 h-10 text-slate-300 mx-auto mb-3" />
            <div className="text-slate-500 font-medium">Aucun géomètre trouvé</div>
            <div className="text-sm text-slate-400 mt-1">Aucun géomètre ne correspond à vos critères.</div>
          </CardContent>
        </Card>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {geometres.map((g) => {
            const st = STATUTS_GEOM[g.statut as keyof typeof STATUTS_GEOM] || {
              label: g.statut,
              color: 'bg-slate-100 text-slate-600 border-slate-200',
              dot: 'bg-slate-400',
            }
            return (
              <Card key={g.id} className="border-slate-200 hover:border-emerald-300 hover:shadow-md transition-all">
                <CardContent className="p-5 space-y-4">
                  {/* Header */}
                  <div className="flex items-start gap-3">
                    <Avatar className="w-12 h-12">
                      <AvatarFallback className="bg-gradient-to-br from-emerald-500 to-teal-600 text-white text-sm font-semibold">
                        {initials(g.user.name)}
                      </AvatarFallback>
                    </Avatar>
                    <div className="flex-1 min-w-0">
                      <div className="font-semibold text-slate-900 truncate">{g.user.name}</div>
                      <div className="text-xs text-slate-500 truncate">{g.user.email}</div>
                      <div className="mt-1.5 flex items-center gap-1.5 flex-wrap">
                        <Badge variant="outline" className="font-mono text-[10px] py-0 px-1.5 bg-emerald-50 text-emerald-700 border-emerald-200">
                          {g.numeroAgrement}
                        </Badge>
                        <Badge variant="outline" className={cn('text-[10px] py-0 px-1.5', st.color)}>
                          <span className={cn('w-1.5 h-1.5 rounded-full mr-1', st.dot)} />
                          {st.label}
                        </Badge>
                      </div>
                    </div>
                  </div>

                  {/* Cabinet & zone */}
                  <div className="space-y-1.5 text-sm">
                    {g.cabinet && (
                      <div className="flex items-start gap-2 text-slate-700">
                        <Briefcase className="w-4 h-4 text-slate-400 mt-0.5 shrink-0" />
                        <span className="font-medium">{g.cabinet}</span>
                      </div>
                    )}
                    {g.zoneIntervention && (
                      <div className="flex items-start gap-2 text-slate-700">
                        <MapPin className="w-4 h-4 text-slate-400 mt-0.5 shrink-0" />
                        <span>{g.zoneIntervention}</span>
                      </div>
                    )}
                    {g.specialite && (
                      <div className="flex items-start gap-2 text-slate-600">
                        <LandPlot className="w-4 h-4 text-slate-400 mt-0.5 shrink-0" />
                        <span className="text-xs">{g.specialite}</span>
                      </div>
                    )}
                  </div>

                  {/* Counts */}
                  <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-100">
                    <div className="text-center">
                      <div className="flex items-center justify-center text-emerald-600">
                        <FolderOpen className="w-3.5 h-3.5" />
                      </div>
                      <div className="text-base font-bold text-slate-900 mt-0.5">{g._count?.dossiers || 0}</div>
                      <div className="text-[10px] text-slate-400 uppercase tracking-wide">Dossiers</div>
                    </div>
                    <div className="text-center border-x border-slate-100">
                      <div className="flex items-center justify-center text-teal-600">
                        <LandPlot className="w-3.5 h-3.5" />
                      </div>
                      <div className="text-base font-bold text-slate-900 mt-0.5">{g._count?.parcelles || 0}</div>
                      <div className="text-[10px] text-slate-400 uppercase tracking-wide">Parcelles</div>
                    </div>
                    <div className="text-center">
                      <div className="flex items-center justify-center text-emerald-600">
                        <ShieldCheck className="w-3.5 h-3.5" />
                      </div>
                      <div className="text-base font-bold text-slate-900 mt-0.5">{g._count?.vignettes || 0}</div>
                      <div className="text-[10px] text-slate-400 uppercase tracking-wide">Vignettes</div>
                    </div>
                  </div>

                  {/* Action: change statut */}
                  <div className="flex items-center gap-2">
                    <FileText className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span className="text-xs text-slate-500 shrink-0">Statut :</span>
                    <Select
                      value={g.statut}
                      onValueChange={(v) => changeStatut(g, v)}
                      disabled={updatingId === g.id}
                    >
                      <SelectTrigger className="h-8 text-xs flex-1">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {Object.entries(STATUTS_GEOM).map(([k, v]) => (
                          <SelectItem key={k} value={k}>{v.label}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    {updatingId === g.id && <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-600 shrink-0" />}
                  </div>
                </CardContent>
              </Card>
            )
          })}
        </div>
      )}
    </div>
  )
}
