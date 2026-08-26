'use client'

import { useEffect, useMemo, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { ScrollArea } from '@/components/ui/scroll-area'
import { useToast } from '@/hooks/use-toast'
import { ROLE_COLORS, ROLE_LABELS, formatDate } from '@/lib/constants'
import { cn } from '@/lib/utils'
import {
  ScrollText, Search, Loader2, Download, ShieldAlert, Filter, User as UserIcon,
} from 'lucide-react'

interface AuditUser {
  name?: string
  email?: string
  role?: string
}

interface AuditLog {
  id: string
  userId: string
  action: string
  entityType: string
  entityId: string | null
  oldValue: string | null
  newValue: string | null
  ipAddress: string | null
  details: string | null
  createdAt: string
  user: AuditUser | null
}

const ACTION_CATEGORIES: { label: string; color: string; matchers: string[] }[] = [
  { label: 'Création', color: 'bg-emerald-50 text-emerald-700 border-emerald-200', matchers: ['CREATE_'] },
  { label: 'Mise à jour', color: 'bg-sky-50 text-sky-700 border-sky-200', matchers: ['UPDATE_'] },
  { label: 'Statut', color: 'bg-violet-50 text-violet-700 border-violet-200', matchers: ['STATUS_', 'SUBMIT_', 'VALIDATE_', 'DEPOT_'] },
  { label: 'Vignette', color: 'bg-teal-50 text-teal-700 border-teal-200', matchers: ['GENERATE_VIGNETTE', 'VIGNETTE_'] },
  { label: 'Connexion', color: 'bg-slate-100 text-slate-700 border-slate-200', matchers: ['LOGIN', 'LOGOUT'] },
  { label: 'Refus', color: 'bg-red-50 text-red-700 border-red-200', matchers: ['REFUSE', 'REJET', 'REJECT_'] },
]

function actionCategory(action: string) {
  const cat = ACTION_CATEGORIES.find((c) => c.matchers.some((m) => action.includes(m)))
  return cat || { label: 'Autre', color: 'bg-slate-100 text-slate-700 border-slate-200' }
}

const ACTION_OPTIONS = [
  'CREATE_DOSSIER', 'UPDATE_DOSSIER', 'SUBMIT_DOSSIER', 'STATUS_CHANGE',
  'VALIDATE_DOSSIER', 'REFUSE_DOSSIER', 'GENERATE_VIGNETTE',
  'CREATE_USER', 'UPDATE_USER', 'UPDATE_GEOMETRE', 'UPDATE_SETTING',
  'LOGIN', 'LOGOUT',
]

export function AuditLogView() {
  const { toast } = useToast()
  const [logs, setLogs] = useState<AuditLog[]>([])
  const [loading, setLoading] = useState(true)
  const [action, setAction] = useState<string>('all')
  const [search, setSearch] = useState('')

  async function load() {
    setLoading(true)
    try {
      const params = new URLSearchParams({ limit: '100' })
      if (action !== 'all') params.set('action', action)
      const res = await fetch('/api/audit?' + params.toString())
      const data = await res.json()
      setLogs(data.logs || [])
    } catch {
      toast({ title: 'Erreur', description: 'Impossible de charger le journal d\'audit', variant: 'destructive' })
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
  }, [action])

  const filtered = useMemo(() => {
    if (!search.trim()) return logs
    const q = search.toLowerCase()
    return logs.filter((l) => {
      return (
        l.action?.toLowerCase().includes(q) ||
        l.details?.toLowerCase().includes(q) ||
        l.entityType?.toLowerCase().includes(q) ||
        l.user?.name?.toLowerCase().includes(q) ||
        l.user?.email?.toLowerCase().includes(q) ||
        l.ipAddress?.toLowerCase().includes(q) ||
        l.entityId?.toLowerCase().includes(q)
      )
    })
  }, [logs, search])

  function exportCsv() {
    toast({
      title: 'Export demandé',
      description: `${filtered.length} entrée(s) seraient exportées au format CSV`,
    })
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-emerald-600 to-teal-700 flex items-center justify-center text-white shrink-0">
            <ScrollText className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-slate-900">Journal d'audit</h2>
            <p className="text-sm text-slate-500">
              Traçabilité complète des actions effectuées sur la plateforme
            </p>
          </div>
        </div>
        <Button onClick={exportCsv} variant="outline" className="shrink-0">
          <Download className="w-4 h-4 mr-2" />
          Exporter
        </Button>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Rechercher (utilisateur, action, IP, détails...)"
            className="pl-9"
          />
        </div>
        <Select value={action} onValueChange={setAction}>
          <SelectTrigger className="w-full sm:w-64">
            <Filter className="w-4 h-4 mr-2 text-slate-400" />
            <SelectValue placeholder="Toutes les actions" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Toutes les actions</SelectItem>
            {ACTION_OPTIONS.map((a) => (
              <SelectItem key={a} value={a}>{a.replace(/_/g, ' ')}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Button onClick={load} variant="secondary" className="shrink-0">
          Actualiser
        </Button>
      </div>

      {/* Table */}
      <Card className="border-slate-200">
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-emerald-600" />
            Événements
            <Badge variant="secondary" className="ml-auto">{filtered.length}</Badge>
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {loading ? (
            <div className="flex items-center justify-center py-20">
              <Loader2 className="w-6 h-6 animate-spin text-emerald-600" />
            </div>
          ) : filtered.length === 0 ? (
            <div className="text-center py-20 px-4">
              <ScrollText className="w-10 h-10 text-slate-300 mx-auto mb-3" />
              <div className="text-slate-500 font-medium">Aucun événement</div>
              <div className="text-sm text-slate-400 mt-1">Aucune entrée ne correspond à vos critères.</div>
            </div>
          ) : (
            <ScrollArea className="max-h-[600px]">
              <Table>
                <TableHeader className="sticky top-0 bg-slate-50 z-10">
                  <TableRow>
                    <TableHead className="w-44">Date / heure</TableHead>
                    <TableHead className="min-w-48">Utilisateur</TableHead>
                    <TableHead className="w-40">Action</TableHead>
                    <TableHead className="min-w-64">Détails</TableHead>
                    <TableHead className="w-32">Adresse IP</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.map((log) => {
                    const cat = actionCategory(log.action)
                    return (
                      <TableRow key={log.id} className="hover:bg-slate-50 align-top">
                        <TableCell className="text-xs text-slate-600 whitespace-nowrap font-mono">
                          {formatDate(log.createdAt, true)}
                        </TableCell>
                        <TableCell>
                          {log.user ? (
                            <div className="flex items-center gap-2">
                              <div className="w-7 h-7 rounded-full bg-emerald-100 text-emerald-700 text-[10px] font-bold flex items-center justify-center shrink-0">
                                {(log.user.name || '?').slice(0, 2).toUpperCase()}
                              </div>
                              <div className="min-w-0">
                                <div className="text-sm font-medium text-slate-900 truncate">{log.user.name}</div>
                                <div className="text-xs text-slate-500 truncate">{log.user.email}</div>
                                {log.user.role && (
                                  <Badge variant="outline" className={cn('mt-1 text-[10px] py-0 px-1.5 h-4', ROLE_COLORS[log.user.role])}>
                                    {ROLE_LABELS[log.user.role] || log.user.role}
                                  </Badge>
                                )}
                              </div>
                            </div>
                          ) : (
                            <span className="text-xs text-slate-400 italic flex items-center gap-1">
                              <UserIcon className="w-3 h-3" /> Système
                            </span>
                          )}
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline" className={cn('font-mono text-[10px] py-0.5', cat.color)}>
                            {log.action}
                          </Badge>
                          {log.entityType && (
                            <div className="text-[10px] text-slate-400 mt-1">{log.entityType}</div>
                          )}
                        </TableCell>
                        <TableCell className="text-sm text-slate-700">
                          {log.details || <span className="text-slate-300 italic">—</span>}
                          {log.entityId && (
                            <div className="text-[10px] text-slate-400 mt-1 font-mono truncate">
                              ID: {log.entityId}
                            </div>
                          )}
                        </TableCell>
                        <TableCell className="text-xs text-slate-500 font-mono">
                          {log.ipAddress || '—'}
                        </TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            </ScrollArea>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
