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
import { STATUTS, formatDate, timeAgo } from '@/lib/constants'
import {
  Plus, FolderOpen, Clock, CheckCircle2, XCircle, AlertTriangle, FileText, Bell,
  MapPin, ChevronRight, Loader2, TrendingUp, Send, Stamp,
} from 'lucide-react'

export function ClientDashboard() {
  const { user, setView, openDossier } = useAppStore()
  const { toast } = useToast()
  const [dossiers, setDossiers] = useState<any[]>([])
  const [notifications, setNotifications] = useState<any[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    Promise.all([
      fetch('/api/dossiers').then((r) => r.json()),
      fetch('/api/notifications').then((r) => r.json()),
    ]).then(([d, n]) => {
      setDossiers(d.dossiers || [])
      setNotifications(n.notifications || [])
    }).finally(() => setLoading(false))
  }, [])

  if (loading) return <div className="flex justify-center py-16"><Loader2 className="w-6 h-6 animate-spin text-emerald-600" /></div>

  const total = dossiers.length
  const enCours = dossiers.filter((d) => ['SOUMIS', 'EN_CONTROLE', 'CORRECTION_DEMANDEE', 'VALIDE', 'PRET_DEPOT'].includes(d.statut)).length
  const traites = dossiers.filter((d) => ['DEPOSE', 'EN_TRAITEMENT', 'TRAITE'].includes(d.statut)).length
  const aCorriger = dossiers.filter((d) => d.statut === 'CORRECTION_DEMANDEE').length
  const refused = dossiers.filter((d) => d.statut === 'REFUSE').length

  const recentDossiers = dossiers.slice(0, 5)
  const recentNotifs = notifications.slice(0, 4)

  return (
    <div className="space-y-6">
      {/* Welcome */}
      <div className="bg-gradient-to-r from-emerald-600 to-teal-700 rounded-xl p-6 text-white">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-2xl font-bold">Bonjour, {user?.name} 👋</h2>
            <p className="text-emerald-50 mt-1">Gérez vos dossiers parcellaires et suivez leur évolution.</p>
          </div>
          <Button onClick={() => setView('nouveau-dossier')} className="bg-white text-emerald-700 hover:bg-emerald-50 shrink-0">
            <Plus className="w-4 h-4 mr-2" /> Nouveau dossier
          </Button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatsCard label="Total dossiers" value={total} icon={FolderOpen} color="emerald" />
        <StatsCard label="En cours" value={enCours} icon={Clock} color="amber" subtitle="Soumis ou en contrôle" />
        <StatsCard label="À corriger" value={aCorriger} icon={AlertTriangle} color="orange" subtitle="Action requise" />
        <StatsCard label="Déposés / Traités" value={traites} icon={CheckCircle2} color="teal" />
      </div>

      {aCorriger > 0 && (
        <div className="bg-orange-50 border border-orange-200 rounded-lg p-4 flex items-center gap-3">
          <AlertTriangle className="w-5 h-5 text-orange-600 shrink-0" />
          <div className="flex-1">
            <div className="font-semibold text-orange-900 text-sm">{aCorriger} dossier(s) nécessitent votre attention</div>
            <div className="text-xs text-orange-700">Un géomètre a demandé une correction sur votre dossier.</div>
          </div>
          <Button size="sm" variant="outline" className="border-orange-300 text-orange-700 hover:bg-orange-100" onClick={() => setView('dossiers')}>
            Voir <ChevronRight className="w-4 h-4" />
          </Button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Recent dossiers */}
        <div className="lg:col-span-2">
          <Card>
            <CardHeader className="pb-3 flex-row items-center justify-between space-y-0">
              <CardTitle className="text-base flex items-center gap-2">
                <FolderOpen className="w-4 h-4 text-emerald-600" /> Dossiers récents
              </CardTitle>
              <Button variant="ghost" size="sm" onClick={() => setView('dossiers')}>
                Voir tout <ChevronRight className="w-4 h-4" />
              </Button>
            </CardHeader>
            <CardContent className="p-0">
              {recentDossiers.length === 0 ? (
                <div className="text-center py-10 px-4">
                  <FolderOpen className="w-10 h-10 text-slate-300 mx-auto mb-2" />
                  <div className="text-slate-500 text-sm">Aucun dossier pour le moment</div>
                  <Button size="sm" className="mt-3 bg-emerald-600 hover:bg-emerald-700" onClick={() => setView('nouveau-dossier')}>
                    <Plus className="w-4 h-4 mr-1" /> Créer mon premier dossier
                  </Button>
                </div>
              ) : (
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
                        <span className="flex items-center gap-1"><MapPin className="w-3 h-3" /> {d.commune}, {d.quartier}</span>
                        <span className="flex items-center gap-1 text-xs text-slate-400"><Clock className="w-3 h-3" /> {formatDate(d.dateSoumission || d.createdAt)}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Notifications */}
        <Card>
          <CardHeader className="pb-3 flex-row items-center justify-between space-y-0">
            <CardTitle className="text-base flex items-center gap-2">
              <Bell className="w-4 h-4 text-emerald-600" /> Notifications
            </CardTitle>
            <Button variant="ghost" size="sm" onClick={() => setView('notifications')}>Voir</Button>
          </CardHeader>
          <CardContent className="p-0">
            {recentNotifs.length === 0 ? (
              <div className="text-center py-10 text-slate-400 text-sm">Aucune notification</div>
            ) : (
              <ScrollArea className="h-72">
                <div className="divide-y">
                  {recentNotifs.map((n) => (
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
              </ScrollArea>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Process flow */}
      <Card>
        <CardHeader><CardTitle className="text-base flex items-center gap-2"><TrendingUp className="w-4 h-4 text-emerald-600" /> Le parcours de votre dossier</CardTitle></CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-2">
            {[
              { label: 'Création', icon: FileText, s: 'BROUILLON' },
              { label: 'Soumission', icon: Send, s: 'SOUMIS' },
              { label: 'Contrôle', icon: Clock, s: 'EN_CONTROLE' },
              { label: 'Validation', icon: CheckCircle2, s: 'VALIDE' },
              { label: 'Vignette', icon: Stamp, s: 'PRET_DEPOT' },
              { label: 'Dépôt Cadastre', icon: Send, s: 'DEPOSE' },
              { label: 'Traitement', icon: CheckCircle2, s: 'TRAITE' },
            ].map((step, i) => {
              const statusIndex = STATUTS && dossiers.length > 0
                ? Math.max(...dossiers.map((d) => Object.keys(STATUTS).indexOf(d.statut)))
                : -1
              const myIndex = Object.keys(STATUTS).indexOf(step.s)
              const reached = statusIndex >= myIndex
              return (
                <div key={i} className={`p-3 rounded-lg border text-center transition ${reached ? 'border-emerald-300 bg-emerald-50' : 'border-slate-200 bg-slate-50'}`}>
                  <step.icon className={`w-5 h-5 mx-auto mb-1.5 ${reached ? 'text-emerald-600' : 'text-slate-400'}`} />
                  <div className={`text-xs font-medium ${reached ? 'text-emerald-700' : 'text-slate-500'}`}>{step.label}</div>
                </div>
              )
            })}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
