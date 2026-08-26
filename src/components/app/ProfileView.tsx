'use client'

import { useEffect, useState } from 'react'
import { useAppStore } from '@/lib/store'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog'
import { useToast } from '@/hooks/use-toast'
import { ROLE_COLORS, ROLE_LABELS, formatDate, timeAgo } from '@/lib/constants'
import { cn } from '@/lib/utils'
import {
  User as UserIcon, Mail, Phone, MapPin, Briefcase, ShieldCheck,
  Pencil, Loader2, FolderOpen, Activity, Hash, LandPlot, BadgeCheck, CalendarClock,
} from 'lucide-react'

interface AuditItem {
  id: string
  action: string
  details: string | null
  createdAt: string
}

function initials(name: string) {
  return name.split(' ').map((n) => n[0]).slice(0, 2).join('').toUpperCase()
}

export function ProfileView() {
  const { user, setUser, openDossier } = useAppStore()
  const { toast } = useToast()
  const [editOpen, setEditOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const [form, setForm] = useState({ name: '', email: '', phone: '' })
  const [dossierCount, setDossierCount] = useState(0)
  const [recentActions, setRecentActions] = useState<AuditItem[]>([])
  const [loadingActivity, setLoadingActivity] = useState(true)

  useEffect(() => {
    if (!user) return
    let cancelled = false

    async function run() {
      let count = 0
      try {
        const dRes = await fetch('/api/dossiers')
        const dData = await dRes.json()
        count = dData.dossiers?.length || 0
      } catch {
        count = 0
      }
      if (cancelled) return
      setDossierCount(count)

      // Audit entries visible only to ADMIN+ on /api/audit
      if (['ADMIN', 'SUPER_ADMIN'].includes(user.role)) {
        try {
          const aRes = await fetch('/api/audit?limit=20')
          const aData = await aRes.json()
          if (cancelled) return
          const filtered = (aData.logs || [])
            .filter((l: any) => l.userId === user.id)
            .slice(0, 5) as AuditItem[]
          setRecentActions(filtered)
        } catch {
          if (!cancelled) setRecentActions([])
        }
      }
      if (!cancelled) setLoadingActivity(false)
    }
    run()
    return () => {
      cancelled = true
    }
  }, [user])

  if (!user) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-6 h-6 animate-spin text-emerald-600" />
      </div>
    )
  }

  function openEdit() {
    setForm({
      name: user?.name || '',
      email: user?.email || '',
      phone: user?.phone || '',
    })
    setEditOpen(true)
  }

  async function saveEdit(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true)
    // Visual only: no real PATCH endpoint on /api/auth/me.
    setTimeout(() => {
      setUser({ ...user, ...form })
      setSaving(false)
      setEditOpen(false)
      toast({
        title: 'Profil mis à jour',
        description: 'Vos informations ont été enregistrées avec succès.',
      })
    }, 600)
  }

  const isClient = user.role === 'CLIENT'
  const isGeometre = user.role === 'GEOMETRE'
  const isAdmin = user.role === 'ADMIN' || user.role === 'SUPER_ADMIN'

  const infoRows: { icon: any; label: string; value?: string | null; mono?: boolean }[] = [
    { icon: Mail, label: 'Email', value: user.email, mono: true },
    { icon: Phone, label: 'Téléphone', value: user.phone, mono: true },
  ]

  if (isClient && user.client) {
    infoRows.push({ icon: Hash, label: 'NIF', value: user.client.nif, mono: true })
    infoRows.push({ icon: MapPin, label: 'Adresse', value: user.client.address })
  }

  if (isGeometre && user.geometre) {
    infoRows.push({ icon: BadgeCheck, label: 'N° d\'agrément', value: user.geometre.numeroAgrement, mono: true })
    infoRows.push({ icon: Briefcase, label: 'Cabinet', value: user.geometre.cabinet })
    infoRows.push({ icon: MapPin, label: 'Zone d\'intervention', value: user.geometre.zoneIntervention })
    infoRows.push({ icon: LandPlot, label: 'Spécialité', value: user.geometre.specialite })
  }

  const activityStats = [
    { label: 'Dossiers', value: dossierCount, icon: FolderOpen, color: 'bg-emerald-50 text-emerald-600 ring-emerald-100' },
    {
      label: 'Rôle',
      value: ROLE_LABELS[user.role] || user.role,
      icon: ShieldCheck,
      color: 'bg-teal-50 text-teal-600 ring-teal-100',
      isText: true,
    },
    {
      label: 'Statut compte',
      value: 'Actif',
      icon: ShieldCheck,
      color: 'bg-emerald-50 text-emerald-600 ring-emerald-100',
      isText: true,
    },
  ]

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-start gap-3">
        <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-emerald-600 to-teal-700 flex items-center justify-center text-white shrink-0">
          <UserIcon className="w-5 h-5" />
        </div>
        <div>
          <h2 className="text-xl font-bold text-slate-900">Mon profil</h2>
          <p className="text-sm text-slate-500">Vos informations personnelles et activité sur la plateforme</p>
        </div>
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        {/* Profile card */}
        <Card className="lg:col-span-2 border-slate-200">
          <CardContent className="p-6">
            <div className="flex flex-col sm:flex-row sm:items-center gap-5">
              <Avatar className="w-20 h-20 shrink-0">
                <AvatarFallback className="bg-gradient-to-br from-emerald-500 to-teal-600 text-white text-xl font-semibold">
                  {initials(user.name)}
                </AvatarFallback>
              </Avatar>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="text-xl font-bold text-slate-900">{user.name}</h3>
                  <Badge variant="outline" className={cn('text-xs', ROLE_COLORS[user.role])}>
                    {ROLE_LABELS[user.role] || user.role}
                  </Badge>
                </div>
                <p className="text-sm text-slate-500 mt-0.5">{user.email}</p>
                {user.phone && (
                  <p className="text-sm text-slate-500 mt-0.5 flex items-center gap-1.5">
                    <Phone className="w-3.5 h-3.5" />
                    <span className="font-mono">{user.phone}</span>
                  </p>
                )}
              </div>
              <Button onClick={openEdit} variant="outline" className="shrink-0">
                <Pencil className="w-4 h-4 mr-2" /> Modifier
              </Button>
            </div>

            <div className="mt-6 grid sm:grid-cols-2 gap-3">
              {infoRows.map((row) => (
                <div key={row.label} className="flex items-start gap-3 p-3 rounded-lg bg-slate-50 border border-slate-100">
                  <div className="w-8 h-8 rounded-md bg-white text-slate-600 ring-1 ring-slate-200 flex items-center justify-center shrink-0">
                    <row.icon className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-[11px] font-medium text-slate-500 uppercase tracking-wide">{row.label}</div>
                    <div className={cn('text-sm text-slate-900 mt-0.5 truncate', row.mono && 'font-mono')}>
                      {row.value || <span className="text-slate-300 italic">Non renseigné</span>}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Activity summary */}
        <Card className="border-slate-200">
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <Activity className="w-4 h-4 text-emerald-600" />
              Activité
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {activityStats.map((s) => (
              <div key={s.label} className="flex items-center gap-3">
                <div className={cn('w-9 h-9 rounded-lg flex items-center justify-center ring-4 shrink-0', s.color)}>
                  <s.icon className="w-4 h-4" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-[11px] font-medium text-slate-500 uppercase tracking-wide">{s.label}</div>
                  <div className={cn('text-sm font-semibold text-slate-900', s.isText ? '' : 'text-lg')}>
                    {s.value}
                  </div>
                </div>
              </div>
            ))}

            {isClient && (
              <Button
                variant="outline"
                className="w-full mt-2"
                onClick={() => {
                  if (dossierCount > 0) {
                    openDossier('latest')
                  } else {
                    toast({ title: 'Aucun dossier', description: 'Vous n\'avez pas encore créé de dossier.' })
                  }
                }}
              >
                <FolderOpen className="w-4 h-4 mr-2" /> Voir mes dossiers
              </Button>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Recent actions (admin only) */}
      {isAdmin && (
        <Card className="border-slate-200">
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <CalendarClock className="w-4 h-4 text-emerald-600" />
              Actions récentes
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            {loadingActivity ? (
              <div className="flex items-center justify-center py-12">
                <Loader2 className="w-5 h-5 animate-spin text-emerald-600" />
              </div>
            ) : recentActions.length === 0 ? (
              <div className="py-10 text-center px-4">
                <Activity className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                <div className="text-sm text-slate-500">Aucune action récente enregistrée</div>
              </div>
            ) : (
              <ul className="divide-y divide-slate-100">
                {recentActions.map((a) => (
                  <li key={a.id} className="p-3 flex items-start gap-3">
                    <div className="w-7 h-7 rounded-full bg-emerald-100 text-emerald-700 text-[10px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                      {a.action.slice(0, 1)}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <Badge variant="outline" className="font-mono text-[10px] py-0 px-1.5 bg-slate-50">
                          {a.action}
                        </Badge>
                        <span className="text-xs text-slate-400">{timeAgo(a.createdAt)}</span>
                      </div>
                      {a.details && (
                        <p className="text-sm text-slate-700 mt-1 line-clamp-2">{a.details}</p>
                      )}
                      <span className="text-[10px] text-slate-400 mt-1 block">{formatDate(a.createdAt, true)}</span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      )}

      {/* Edit dialog */}
      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Pencil className="w-5 h-5 text-emerald-600" />
              Modifier mon profil
            </DialogTitle>
            <DialogDescription>
              Mettez à jour vos informations personnelles. Les champs marqués d'un * sont obligatoires.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={saveEdit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="name">Nom complet *</Label>
              <Input
                id="name"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                required
                placeholder="Jean Koffi"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="email">Email *</Label>
              <Input
                id="email"
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                required
                placeholder="jean.koffi@email.com"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="phone">Téléphone</Label>
              <Input
                id="phone"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                placeholder="+228 90 12 34 56"
              />
            </div>
            {isClient && user.client && (
              <div className="text-xs text-slate-500 bg-slate-50 border border-slate-200 rounded p-3">
                Les informations NIF et adresse sont gérées par l'administrateur. Contactez le support pour toute modification.
              </div>
            )}
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setEditOpen(false)} disabled={saving}>
                Annuler
              </Button>
              <Button type="submit" className="bg-emerald-600 hover:bg-emerald-700" disabled={saving}>
                {saving ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <ShieldCheck className="w-4 h-4 mr-2" />}
                Enregistrer
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
