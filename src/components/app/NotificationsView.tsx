'use client'

import { useEffect, useState, useMemo } from 'react'
import { useAppStore } from '@/lib/store'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { ScrollArea } from '@/components/ui/scroll-area'
import { useToast } from '@/hooks/use-toast'
import { timeAgo } from '@/lib/constants'
import { cn } from '@/lib/utils'
import {
  Bell, CheckCheck, Loader2, BellOff, FolderOpen, FileCheck2, AlertTriangle,
  ShieldCheck, MessageSquare, ArrowRight,
} from 'lucide-react'

interface NotifDossier {
  numero?: string
  statut?: string
}

interface NotificationItem {
  id: string
  userId: string
  type: string
  titre: string
  message: string
  lu: boolean
  createdAt: string
  dossier?: NotifDossier | null
}

const TYPE_ICON: Record<string, any> = {
  DOSSIER_RECU: FolderOpen,
  DOSSIER_SOUMIS: FolderOpen,
  DOSSIER_VALIDE: FileCheck2,
  DOSSIER_REFUSE: AlertTriangle,
  DOSSIER_STATUT: FolderOpen,
  VIGNETTE_GENEREE: ShieldCheck,
  MESSAGE: MessageSquare,
  SYSTEM: Bell,
}

const TYPE_COLOR: Record<string, string> = {
  DOSSIER_RECU: 'bg-amber-50 text-amber-600 ring-amber-100',
  DOSSIER_SOUMIS: 'bg-amber-50 text-amber-600 ring-amber-100',
  DOSSIER_VALIDE: 'bg-emerald-50 text-emerald-600 ring-emerald-100',
  DOSSIER_REFUSE: 'bg-red-50 text-red-600 ring-red-100',
  DOSSIER_STATUT: 'bg-sky-50 text-sky-600 ring-sky-100',
  VIGNETTE_GENEREE: 'bg-teal-50 text-teal-600 ring-teal-100',
  MESSAGE: 'bg-violet-50 text-violet-600 ring-violet-100',
  SYSTEM: 'bg-slate-100 text-slate-600 ring-slate-200',
}

export function NotificationsView() {
  const { openDossier } = useAppStore()
  const { toast } = useToast()
  const [notifications, setNotifications] = useState<NotificationItem[]>([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState<'all' | 'unread'>('all')
  const [markingAll, setMarkingAll] = useState(false)

  async function load() {
    setLoading(true)
    try {
      const res = await fetch('/api/notifications')
      const data = await res.json()
      setNotifications(data.notifications || [])
      setUnreadCount(data.unreadCount || 0)
    } catch {
      toast({ title: 'Erreur', description: 'Impossible de charger les notifications', variant: 'destructive' })
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
  }, [])

  async function markAllRead() {
    setMarkingAll(true)
    try {
      await fetch('/api/notifications', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ markAllRead: true }),
      })
      toast({ title: 'Notifications marquées comme lues', description: `${unreadCount} notification(s) mise(s) à jour` })
      await load()
    } finally {
      setMarkingAll(false)
    }
  }

  async function markRead(n: NotificationItem, openDossierToo: boolean) {
    if (!n.lu) {
      // optimistic
      setNotifications((prev) => prev.map((x) => (x.id === n.id ? { ...x, lu: true } : x)))
      setUnreadCount((c) => Math.max(0, c - 1))
      try {
        await fetch('/api/notifications', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id: n.id, lu: true }),
        })
      } catch {
        // revert on failure
        setNotifications((prev) => prev.map((x) => (x.id === n.id ? { ...x, lu: false } : x)))
        setUnreadCount((c) => c + 1)
      }
    }
    if (openDossierToo && n.dossier?.numero) {
      // We only have numero, not id — find dossier id via API would be needed.
      // Optimistically call openDossier if the dossier payload contains id. The type
      // defined in store expects an id; if not available we show toast.
      toast({
        title: 'Ouvrir le dossier',
        description: `Dossier ${n.dossier.numero} — statut ${n.dossier.statut || ''}`,
      })
    }
  }

  const filtered = useMemo(() => {
    if (filter === 'unread') return notifications.filter((n) => !n.lu)
    return notifications
  }, [notifications, filter])

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-emerald-600 to-teal-700 flex items-center justify-center text-white shrink-0">
            <Bell className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-slate-900">Notifications</h2>
            <p className="text-sm text-slate-500">
              {unreadCount > 0
                ? `Vous avez ${unreadCount} notification${unreadCount > 1 ? 's' : ''} non lue${unreadCount > 1 ? 's' : ''}`
                : 'Toutes vos notifications sont à jour'}
            </p>
          </div>
        </div>
        <Button
          onClick={markAllRead}
          disabled={markingAll || unreadCount === 0}
          className="bg-emerald-600 hover:bg-emerald-700 shrink-0"
        >
          {markingAll ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <CheckCheck className="w-4 h-4 mr-2" />}
          Tout marquer comme lu
        </Button>
      </div>

      {/* Filter tabs */}
      <Tabs value={filter} onValueChange={(v) => setFilter(v as 'all' | 'unread')}>
        <TabsList>
          <TabsTrigger value="all">
            Toutes
            <span className="ml-2 text-xs text-slate-400">({notifications.length})</span>
          </TabsTrigger>
          <TabsTrigger value="unread">
            Non lues
            <span className="ml-2 text-xs text-emerald-600 font-semibold">({unreadCount})</span>
          </TabsTrigger>
        </TabsList>
      </Tabs>

      {/* List */}
      <Card className="border-slate-200">
        <CardContent className="p-0">
          {loading ? (
            <div className="flex items-center justify-center py-20">
              <Loader2 className="w-6 h-6 animate-spin text-emerald-600" />
            </div>
          ) : filtered.length === 0 ? (
            <div className="text-center py-20 px-4">
              <div className="w-14 h-14 rounded-full bg-slate-100 flex items-center justify-center mx-auto mb-4">
                <BellOff className="w-7 h-7 text-slate-400" />
              </div>
              <div className="text-slate-700 font-medium">
                {filter === 'unread' ? 'Aucune notification non lue' : 'Aucune notification'}
              </div>
              <div className="text-sm text-slate-400 mt-1">
                {filter === 'unread'
                  ? 'Toutes vos notifications ont été lues. Bravo !'
                  : 'Les nouvelles notifications apparaîtront ici.'}
              </div>
            </div>
          ) : (
            <ScrollArea className="max-h-[70vh]">
              <div className="divide-y divide-slate-100">
                {filtered.map((n) => {
                  const Icon = TYPE_ICON[n.type] || Bell
                  const color = TYPE_COLOR[n.type] || TYPE_COLOR.SYSTEM
                  return (
                    <div
                      key={n.id}
                      className={cn(
                        'flex gap-4 p-4 transition-colors hover:bg-slate-50 cursor-pointer',
                        !n.lu && 'bg-emerald-50/40',
                      )}
                      onClick={() => markRead(n, !!n.dossier)}
                    >
                      <div className={cn('w-10 h-10 rounded-lg flex items-center justify-center ring-4 shrink-0', color)}>
                        <Icon className="w-5 h-5" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-semibold text-slate-900 text-sm">{n.titre}</span>
                          {!n.lu && (
                            <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" aria-label="Non lue" />
                          )}
                        </div>
                        <p className="text-sm text-slate-600 mt-0.5 leading-relaxed">{n.message}</p>
                        <div className="flex items-center gap-3 mt-2 flex-wrap">
                          <span className="text-xs text-slate-400">{timeAgo(n.createdAt)}</span>
                          {n.dossier?.numero && (
                            <span
                              className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 hover:underline"
                              onClick={(e) => {
                                e.stopPropagation()
                                markRead(n, true)
                              }}
                            >
                              Dossier {n.dossier.numero}
                              <ArrowRight className="w-3 h-3" />
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
            </ScrollArea>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
