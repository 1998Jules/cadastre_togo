'use client'

import { useEffect, useState } from 'react'
import { useAppStore } from '@/lib/store'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { ScrollArea } from '@/components/ui/scroll-area'
import { StatsCard } from './StatsCard'
import { StatusBadge } from './StatusBadge'
import { useToast } from '@/hooks/use-toast'
import { formatDate, timeAgo } from '@/lib/constants'
import {
  Inbox, Clock, AlertTriangle, CheckCircle2, FileCheck2, Stamp, Calendar,
  Bell, ChevronRight, Loader2, FolderOpen, Send, TrendingUp, MapPin,
} from 'lucide-react'
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend,
} from 'recharts'

const PIE_COLORS = ['#059669', '#0d9488', '#0891b2', '#0ea5e9', '#6366f1', '#a855f7', '#ec4899']

export function GeometreDashboard() {
  const { user, setView, openDossier } = useAppStore()
  const { toast } = useToast()
  const [stats, setStats] = useState<any>(null)
  const [dossiers, setDossiers] = useState<any[]>([])
  const [notifications, setNotifications] = useState<any[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    Promise.all([
      fetch('/api/stats/geometre').then((r) => r.json()),
      fetch('/api/dossiers').then((r) => r.json()),
      fetch('/api/notifications').then((r) => r.json()),
    ]).then(([s, d, n]) => {
      setStats(s)
      setDossiers(d.dossiers || [])
      setNotifications(n.notifications || [])
    }).finally(() => setLoading(false))
  }, [])

  if (loading) return <div className="flex justify-center py-16"><Loader2 className="w-6 h-6 animate-spin text-emerald-600" /></div>

  const s = stats?.stats || {}
  const evolution = stats?.charts?.evolution || []
  const byOperation = stats?.charts?.byOperation || {}

  const pieData = Object.entries(byOperation).map(([name, value]: any) => ({ name, value }))
  const recentDossiers = dossiers.slice(0, 6)
  const aControler = dossiers.filter((d) => d.statut === 'SOUMIS' || d.statut === 'EN_CONTROLE').length

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-gradient-to-r from-emerald-600 to-teal-700 rounded-xl p-6 text-white">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <h2 className="text-2xl font-bold">{user?.name}</h2>
              <Badge className="bg-white/20 text-white border-0">{user?.geometre?.numeroAgrement}</Badge>
            </div>
            <p className="text-emerald-50">{user?.geometre?.cabinet} • {user?.geometre?.zoneIntervention}</p>
          </div>
          <Button onClick={() => setView('dossiers')} className="bg-white text-emerald-700 hover:bg-emerald-50 shrink-0">
            <FolderOpen className="w-4 h-4 mr-2" /> Mes dossiers
          </Button>
        </div>
      </div>

      {/* Stats principales */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatsCard label="Dossiers reçus" value={s.totalRecus || 0} icon={Inbox} color="emerald" />
        <StatsCard label="En attente" value={s.enAttente || 0} icon={Clock} color="amber" subtitle="À contrôler" />
        <StatsCard label="À corriger" value={s.aCorriger || 0} icon={AlertTriangle} color="orange" />
        <StatsCard label="Validés" value={s.valides || 0} icon={CheckCircle2} color="teal" />
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatsCard label="Plans déposés" value={s.plansDeposes || 0} icon={Send} color="emerald" subtitle="Total" />
        <StatsCard label="Plans refusés" value={s.plansRefuses || 0} icon={FileCheck2} color="red" />
        <StatsCard label="Vignettes générées" value={s.totalVignettes || 0} icon={Stamp} color="violet" />
        <StatsCard label="Ce mois" value={s.depotsCeMois || 0} icon={Calendar} color="blue" subtitle={`${s.depotsCetteAnnee || 0} cette année`} />
      </div>

      {aControler > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 flex items-center gap-3">
          <Clock className="w-5 h-5 text-amber-600 shrink-0" />
          <div className="flex-1">
            <div className="font-semibold text-amber-900 text-sm">{aControler} dossier(s) en attente de contrôle</div>
            <div className="text-xs text-amber-700">Des clients attendent votre validation.</div>
          </div>
          <Button size="sm" variant="outline" className="border-amber-300 text-amber-700 hover:bg-amber-100" onClick={() => setView('dossiers')}>
            Contrôler <ChevronRight className="w-4 h-4" />
          </Button>
        </div>
      )}

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card className="lg:col-span-2">
          <CardHeader className="pb-3"><CardTitle className="text-base flex items-center gap-2"><TrendingUp className="w-4 h-4 text-emerald-600" /> Évolution de l'activité (6 mois)</CardTitle></CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={240}>
              <BarChart data={evolution}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis dataKey="mois" tick={{ fontSize: 12 }} stroke="#94a3b8" />
                <YAxis tick={{ fontSize: 12 }} stroke="#94a3b8" allowDecimals={false} />
                <Tooltip contentStyle={{ borderRadius: 8, border: '1px solid #e2e8f0', fontSize: 12 }} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="dossiers" name="Dossiers reçus" fill="#059669" radius={[4, 4, 0, 0]} />
                <Bar dataKey="depots" name="Dépôts Cadastre" fill="#0d9488" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3"><CardTitle className="text-base flex items-center gap-2"><FolderOpen className="w-4 h-4 text-emerald-600" /> Répartition par opération</CardTitle></CardHeader>
          <CardContent>
            {pieData.length === 0 ? (
              <div className="text-center py-8 text-slate-400 text-sm">Aucune donnée</div>
            ) : (
              <ResponsiveContainer width="100%" height={240}>
                <PieChart>
                  <Pie data={pieData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={70} innerRadius={40} paddingAngle={2}>
                    {pieData.map((_, i) => <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />)}
                  </Pie>
                  <Tooltip contentStyle={{ borderRadius: 8, fontSize: 12 }} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                </PieChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Recent dossiers + notifications */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2">
          <Card>
            <CardHeader className="pb-3 flex-row items-center justify-between space-y-0">
              <CardTitle className="text-base flex items-center gap-2"><FolderOpen className="w-4 h-4 text-emerald-600" /> Dossiers récents</CardTitle>
              <Button variant="ghost" size="sm" onClick={() => setView('dossiers')}>Voir tout <ChevronRight className="w-4 h-4" /></Button>
            </CardHeader>
            <CardContent className="p-0">
              <div className="divide-y">
                {recentDossiers.map((d) => (
                  <div key={d.id} className="p-4 hover:bg-slate-50 cursor-pointer" onClick={() => openDossier(d.id)}>
                    <div className="flex items-center justify-between gap-3 mb-1">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-semibold text-emerald-700">{d.numero}</span>
                        <Badge variant="outline" className="text-[10px]">{d.operationType?.libelle}</Badge>
                      </div>
                      <StatusBadge statut={d.statut} />
                    </div>
                    <div className="text-sm text-slate-600 flex items-center gap-3 flex-wrap">
                      <span>{d.clientName}</span>
                      <span className="flex items-center gap-1"><MapPin className="w-3 h-3" /> {d.commune}</span>
                      <span className="text-xs text-slate-400">{formatDate(d.createdAt)}</span>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader className="pb-3 flex-row items-center justify-between space-y-0">
            <CardTitle className="text-base flex items-center gap-2"><Bell className="w-4 h-4 text-emerald-600" /> Notifications</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <ScrollArea className="h-72">
              {notifications.length === 0 ? (
                <div className="text-center py-10 text-slate-400 text-sm">Aucune notification</div>
              ) : (
                <div className="divide-y">
                  {notifications.slice(0, 8).map((n) => (
                    <div key={n.id} className="p-3 hover:bg-slate-50">
                      <div className="flex items-start gap-2">
                        <div className={`w-2 h-2 rounded-full mt-1.5 shrink-0 ${n.lu ? 'bg-slate-300' : 'bg-emerald-500'}`} />
                        <div className="flex-1 min-w-0">
                          <div className="text-sm font-medium text-slate-900">{n.titre}</div>
                          <div className="text-xs text-slate-600 line-clamp-2">{n.message}</div>
                          <div className="text-[10px] text-slate-400 mt-1">{timeAgo(n.createdAt)}</div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </ScrollArea>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
