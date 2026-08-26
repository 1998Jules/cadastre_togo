'use client'

import { useEffect, useState } from 'react'
import { useAppStore } from '@/lib/store'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { StatsCard } from './StatsCard'
import { StatusBadge } from './StatusBadge'
import { useToast } from '@/hooks/use-toast'
import {
  Users, Building2, FolderOpen, Send, Clock, AlertTriangle, CheckCircle2, XCircle,
  Stamp, Loader2, ChevronRight, TrendingUp, MapPin, PieChart as PieIcon, BarChart3,
  ShieldAlert,
} from 'lucide-react'
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, Legend, LineChart, Line, Area, AreaChart,
} from 'recharts'
import { STATUTS } from '@/lib/constants'

const PIE_COLORS = ['#059669', '#0d9488', '#0891b2', '#0ea5e9', '#6366f1', '#a855f7', '#ec4899', '#f59e0b', '#ef4444', '#64748b']
const STATUT_COLORS: Record<string, string> = {
  BROUILLON: '#94a3b8', SOUMIS: '#f59e0b', EN_CONTROLE: '#0891b2', CORRECTION_DEMANDEE: '#f97316',
  VALIDE: '#10b981', PRET_DEPOT: '#14b8a6', DEPOSE: '#6366f1', EN_TRAITEMENT: '#a855f7', TRAITE: '#22c55e', REFUSE: '#ef4444',
}

export function AdminDashboard() {
  const { user, setView } = useAppStore()
  const { toast } = useToast()
  const [stats, setStats] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [filters, setFilters] = useState({ period: 'ALL', geometreId: 'all', commune: 'all', operationTypeId: 'all' })
  const [geometres, setGeometres] = useState<any[]>([])

  useEffect(() => {
    load()
    fetch('/api/geometres').then((r) => r.json()).then((d) => setGeometres(d.geometres || []))
  }, [filters])

  async function load() {
    setLoading(true)
    try {
      const params = new URLSearchParams()
      Object.entries(filters).forEach(([k, v]) => { if (v && v !== 'all') params.set(k, v) })
      const res = await fetch('/api/stats?' + params.toString())
      const data = await res.json()
      setStats(data)
    } finally {
      setLoading(false)
    }
  }

  if (loading) return <div className="flex justify-center py-16"><Loader2 className="w-6 h-6 animate-spin text-emerald-600" /></div>

  const s = stats?.stats || {}
  const charts = stats?.charts || {}
  const byStatut = charts.byStatut || {}
  const byOperation = charts.byOperation || {}
  const byCommune = charts.byCommune || {}
  const geometresRanking = charts.geometresRanking || []
  const evolution = charts.evolutionMensuelle || []

  const statutPieData = Object.entries(byStatut).map(([name, value]: any) => ({
    name: STATUTS[name as keyof typeof STATUTS]?.label || name, value,
  }))
  const operationPieData = Object.entries(byOperation).map(([name, value]: any) => ({ name, value }))
  const communeBarData = Object.entries(byCommune).map(([name, value]: any) => ({ name, value }))

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-gradient-to-r from-emerald-600 to-teal-700 rounded-xl p-6 text-white">
        <div className="flex items-center gap-3 mb-1">
          <ShieldAlert className="w-7 h-7" />
          <h2 className="text-2xl font-bold">Tableau de bord OGT</h2>
        </div>
        <p className="text-emerald-50">Vue globale de la plateforme — contrôle et suivi de l'activité</p>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="p-4">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="text-xs font-medium text-slate-500 mb-1 block">Période</label>
              <Select value={filters.period} onValueChange={(v) => setFilters({ ...filters, period: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">Tout</SelectItem>
                  <SelectItem value="MONTH">30 derniers jours</SelectItem>
                  <SelectItem value="YEAR">12 derniers mois</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-xs font-medium text-slate-500 mb-1 block">Géomètre</label>
              <Select value={filters.geometreId} onValueChange={(v) => setFilters({ ...filters, geometreId: v })}>
                <SelectTrigger><SelectValue placeholder="Tous" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Tous</SelectItem>
                  {geometres.map((g) => <SelectItem key={g.id} value={g.id}>{g.user.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-xs font-medium text-slate-500 mb-1 block">Commune</label>
              <Select value={filters.commune} onValueChange={(v) => setFilters({ ...filters, commune: v })}>
                <SelectTrigger><SelectValue placeholder="Toutes" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Toutes</SelectItem>
                  {Object.keys(byCommune).map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-xs font-medium text-slate-500 mb-1 block">Type d'opération</label>
              <Select value={filters.operationTypeId} onValueChange={(v) => setFilters({ ...filters, operationTypeId: v })}>
                <SelectTrigger><SelectValue placeholder="Tous" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Tous</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Stats générales */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatsCard label="Clients" value={s.totalClients || 0} icon={Users} color="emerald" />
        <StatsCard label="Géomètres agréés" value={`${s.totalGeometresActifs || 0}/${s.totalGeometres || 0}`} icon={Building2} color="teal" subtitle="Actifs / Total" />
        <StatsCard label="Total dossiers" value={s.totalDossiers || 0} icon={FolderOpen} color="blue" />
        <StatsCard label="Vignettes générées" value={s.totalVignettes || 0} icon={Stamp} color="violet" />
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatsCard label="Plans déposés" value={s.totalPlansDeposes || 0} icon={Send} color="emerald" />
        <StatsCard label="En attente" value={s.dossiersEnAttente || 0} icon={Clock} color="amber" />
        <StatsCard label="En correction" value={s.dossiersEnCorrection || 0} icon={AlertTriangle} color="orange" />
        <StatsCard label="Refusés" value={s.dossiersRefuses || 0} icon={XCircle} color="red" />
      </div>

      {/* Charts principaux */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card className="lg:col-span-2">
          <CardHeader className="pb-3"><CardTitle className="text-base flex items-center gap-2"><TrendingUp className="w-4 h-4 text-emerald-600" /> Évolution mensuelle (12 mois)</CardTitle></CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={260}>
              <AreaChart data={evolution}>
                <defs>
                  <linearGradient id="colorDepots" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#059669" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#059669" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="colorDossiers" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#0d9488" stopOpacity={0.2} />
                    <stop offset="95%" stopColor="#0d9488" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis dataKey="mois" tick={{ fontSize: 11 }} stroke="#94a3b8" />
                <YAxis tick={{ fontSize: 11 }} stroke="#94a3b8" allowDecimals={false} />
                <Tooltip contentStyle={{ borderRadius: 8, fontSize: 12 }} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Area type="monotone" dataKey="dossiers" name="Dossiers créés" stroke="#0d9488" fill="url(#colorDossiers)" strokeWidth={2} />
                <Area type="monotone" dataKey="depots" name="Dépôts Cadastre" stroke="#059669" fill="url(#colorDepots)" strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3"><CardTitle className="text-base flex items-center gap-2"><PieIcon className="w-4 h-4 text-emerald-600" /> Répartition par statut</CardTitle></CardHeader>
          <CardContent>
            {statutPieData.length === 0 ? (
              <div className="text-center py-8 text-slate-400 text-sm">Aucune donnée</div>
            ) : (
              <ResponsiveContainer width="100%" height={260}>
                <PieChart>
                  <Pie data={statutPieData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={70} innerRadius={40} paddingAngle={2}>
                    {statutPieData.map((entry, i) => {
                      const key = Object.keys(STATUTS).find((k) => STATUTS[k as keyof typeof STATUTS].label === entry.name) || ''
                      return <Cell key={i} fill={STATUT_COLORS[key] || PIE_COLORS[i % PIE_COLORS.length]} />
                    })}
                  </Pie>
                  <Tooltip contentStyle={{ borderRadius: 8, fontSize: 12 }} />
                  <Legend wrapperStyle={{ fontSize: 10 }} />
                </PieChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card>
          <CardHeader className="pb-3"><CardTitle className="text-base flex items-center gap-2"><BarChart3 className="w-4 h-4 text-emerald-600" /> Répartition géographique</CardTitle></CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={240}>
              <BarChart data={communeBarData} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis type="number" tick={{ fontSize: 11 }} stroke="#94a3b8" allowDecimals={false} />
                <YAxis type="number" dataKey="name" tick={{ fontSize: 11 }} stroke="#94a3b8" width={80} />
                <Tooltip contentStyle={{ borderRadius: 8, fontSize: 12 }} />
                <Bar dataKey="value" name="Dossiers" fill="#059669" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3"><CardTitle className="text-base flex items-center gap-2"><PieIcon className="w-4 h-4 text-emerald-600" /> Répartition par opération</CardTitle></CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={240}>
              <BarChart data={operationPieData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis dataKey="name" tick={{ fontSize: 10 }} stroke="#94a3b8" angle={-20} textAnchor="end" height={60} />
                <YAxis tick={{ fontSize: 11 }} stroke="#94a3b8" allowDecimals={false} />
                <Tooltip contentStyle={{ borderRadius: 8, fontSize: 12 }} />
                <Bar dataKey="value" name="Dossiers" fill="#0d9488" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      {/* Classement géomètres */}
      <Card>
        <CardHeader className="pb-3 flex-row items-center justify-between space-y-0">
          <CardTitle className="text-base flex items-center gap-2"><Building2 className="w-4 h-4 text-emerald-600" /> Classement des géomètres</CardTitle>
          <Button variant="ghost" size="sm" onClick={() => setView('geometres')}>Gérer <ChevronRight className="w-4 h-4" /></Button>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="bg-slate-50">
                  <TableHead className="w-12">#</TableHead>
                  <TableHead>Géomètre</TableHead>
                  <TableHead>Agrément</TableHead>
                  <TableHead>Cabinet</TableHead>
                  <TableHead className="text-right">Dossiers</TableHead>
                  <TableHead className="text-right">En cours</TableHead>
                  <TableHead className="text-right">Déposés</TableHead>
                  <TableHead className="text-right">Refusés</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {geometresRanking.length === 0 ? (
                  <TableRow><TableCell colSpan={8} className="text-center py-8 text-slate-400">Aucune donnée</TableCell></TableRow>
                ) : geometresRanking.map((g, i) => (
                  <TableRow key={i} className="hover:bg-slate-50">
                    <TableCell>
                      <div className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold text-white ${i === 0 ? 'bg-amber-500' : i === 1 ? 'bg-slate-400' : i === 2 ? 'bg-orange-700' : 'bg-slate-300'}`}>{i + 1}</div>
                    </TableCell>
                    <TableCell className="font-medium">{g.nom}</TableCell>
                    <TableCell><Badge variant="outline" className="text-[10px]">{g.agrément}</Badge></TableCell>
                    <TableCell className="text-sm text-slate-600">{g.cabinet}</TableCell>
                    <TableCell className="text-right font-semibold">{g.dossiers}</TableCell>
                    <TableCell className="text-right text-amber-600">{g.enCours}</TableCell>
                    <TableCell className="text-right text-emerald-600 font-semibold">{g.depots}</TableCell>
                    <TableCell className="text-right text-red-600">{g.refuses}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
