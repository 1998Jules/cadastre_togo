'use client'

import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { ScrollArea } from '@/components/ui/scroll-area'
import { useToast } from '@/hooks/use-toast'
import { ROLE_COLORS, ROLE_LABELS } from '@/lib/constants'
import { cn } from '@/lib/utils'
import {
  Users, Search, Loader2, Filter, Phone, FolderOpen, ShieldCheck, ShieldOff,
  ChevronDown, RefreshCw, UserCog,
} from 'lucide-react'

interface UserRow {
  id: string
  name: string
  email: string
  role: string
  phone: string | null
  active: boolean
  client?: any
  geometre?: any
  _count?: { dossiers: number }
}

function initials(name: string) {
  return name.split(' ').map((n) => n[0]).slice(0, 2).join('').toUpperCase()
}

export function UsersView() {
  const { toast } = useToast()
  const [users, setUsers] = useState<UserRow[]>([])
  const [loading, setLoading] = useState(true)
  const [role, setRole] = useState<string>('all')
  const [search, setSearch] = useState('')

  // Confirm toggle state
  const [confirmTarget, setConfirmTarget] = useState<UserRow | null>(null)
  const [toggling, setToggling] = useState(false)

  // Role change inline select state
  const [roleEditingId, setRoleEditingId] = useState<string | null>(null)
  const [roleChangeTarget, setRoleChangeTarget] = useState<UserRow | null>(null)
  const [changingRole, setChangingRole] = useState(false)

  async function load() {
    setLoading(true)
    try {
      const params = new URLSearchParams()
      if (role !== 'all') params.set('role', role)
      if (search.trim()) params.set('search', search.trim())
      const res = await fetch('/api/users?' + params.toString())
      const data = await res.json()
      setUsers(data.users || [])
    } catch {
      toast({ title: 'Erreur', description: 'Impossible de charger les utilisateurs', variant: 'destructive' })
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
  }, [role])

  async function confirmToggle() {
    if (!confirmTarget) return
    setToggling(true)
    const next = !confirmTarget.active
    try {
      const res = await fetch('/api/users', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: confirmTarget.id, active: next }),
      })
      if (!res.ok) {
        const d = await res.json()
        throw new Error(d.error || 'Échec de la mise à jour')
      }
      setUsers((prev) => prev.map((u) => (u.id === confirmTarget.id ? { ...u, active: next } : u)))
      toast({
        title: next ? 'Utilisateur activé' : 'Utilisateur désactivé',
        description: `${confirmTarget.name} est maintenant ${next ? 'actif' : 'désactivé'}`,
      })
      setConfirmTarget(null)
    } catch (e: any) {
      toast({ title: 'Erreur', description: e.message, variant: 'destructive' })
    } finally {
      setToggling(false)
    }
  }

  async function applyRoleChange(newRole: string) {
    if (!roleChangeTarget || newRole === roleChangeTarget.role) {
      setRoleChangeTarget(null)
      setRoleEditingId(null)
      return
    }
    setChangingRole(true)
    try {
      const res = await fetch('/api/users', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: roleChangeTarget.id, role: newRole }),
      })
      if (!res.ok) {
        const d = await res.json()
        throw new Error(d.error || 'Échec du changement de rôle')
      }
      setUsers((prev) => prev.map((u) => (u.id === roleChangeTarget.id ? { ...u, role: newRole } : u)))
      toast({
        title: 'Rôle mis à jour',
        description: `${roleChangeTarget.name} est maintenant ${ROLE_LABELS[newRole] || newRole}`,
      })
      setRoleChangeTarget(null)
      setRoleEditingId(null)
    } catch (e: any) {
      toast({ title: 'Erreur', description: e.message, variant: 'destructive' })
    } finally {
      setChangingRole(false)
    }
  }

  const counts = users.reduce<Record<string, number>>((acc, u) => {
    acc[u.role] = (acc[u.role] || 0) + 1
    acc._total = (acc._total || 0) + 1
    if (u.active) acc._active = (acc._active || 0) + 1
    return acc
  }, {} as Record<string, number>)

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-start gap-3">
        <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-emerald-600 to-teal-700 flex items-center justify-center text-white shrink-0">
          <Users className="w-5 h-5" />
        </div>
        <div>
          <h2 className="text-xl font-bold text-slate-900">Gestion des utilisateurs</h2>
          <p className="text-sm text-slate-500">
            {counts._total || 0} utilisateur(s) — {counts._active || 0} actif(s)
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && load()}
            placeholder="Rechercher par nom ou email..."
            className="pl-9"
          />
        </div>
        <Select value={role} onValueChange={setRole}>
          <SelectTrigger className="w-full sm:w-56">
            <Filter className="w-4 h-4 mr-2 text-slate-400" />
            <SelectValue placeholder="Tous les rôles" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Tous les rôles</SelectItem>
            <SelectItem value="CLIENT">Client</SelectItem>
            <SelectItem value="GEOMETRE">Géomètre agréé</SelectItem>
            <SelectItem value="ADMIN">Administrateur / OGT</SelectItem>
            <SelectItem value="SUPER_ADMIN">Super administrateur</SelectItem>
          </SelectContent>
        </Select>
        <Button onClick={load} variant="secondary" className="shrink-0">
          <RefreshCw className="w-4 h-4 mr-2" /> Actualiser
        </Button>
      </div>

      {/* Table */}
      <Card className="border-slate-200">
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <UserCog className="w-4 h-4 text-emerald-600" />
            Utilisateurs
            <Badge variant="secondary" className="ml-auto">{users.length}</Badge>
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {loading ? (
            <div className="flex items-center justify-center py-20">
              <Loader2 className="w-6 h-6 animate-spin text-emerald-600" />
            </div>
          ) : users.length === 0 ? (
            <div className="text-center py-20 px-4">
              <Users className="w-10 h-10 text-slate-300 mx-auto mb-3" />
              <div className="text-slate-500 font-medium">Aucun utilisateur</div>
              <div className="text-sm text-slate-400 mt-1">Aucun utilisateur ne correspond à vos critères.</div>
            </div>
          ) : (
            <ScrollArea className="max-h-[600px]">
              <Table>
                <TableHeader className="sticky top-0 bg-slate-50 z-10">
                  <TableRow>
                    <TableHead className="min-w-56">Utilisateur</TableHead>
                    <TableHead className="w-44">Rôle</TableHead>
                    <TableHead className="w-40">Téléphone</TableHead>
                    <TableHead className="w-24 text-center">Dossiers</TableHead>
                    <TableHead className="w-32">Statut</TableHead>
                    <TableHead className="w-48 text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {users.map((u) => {
                    const isEditing = roleEditingId === u.id
                    return (
                      <TableRow key={u.id} className="hover:bg-slate-50">
                        <TableCell>
                          <div className="flex items-center gap-3">
                            <Avatar className="w-9 h-9">
                              <AvatarFallback className="bg-emerald-100 text-emerald-700 text-xs font-semibold">
                                {initials(u.name)}
                              </AvatarFallback>
                            </Avatar>
                            <div className="min-w-0">
                              <div className="text-sm font-medium text-slate-900 truncate">{u.name}</div>
                              <div className="text-xs text-slate-500 truncate">{u.email}</div>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell>
                          {isEditing ? (
                            <Select
                              defaultValue={u.role}
                              onValueChange={(v) => {
                                setRoleChangeTarget(u)
                                applyRoleChange(v)
                              }}
                              disabled={changingRole}
                            >
                              <SelectTrigger className="h-8 w-36 text-xs">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                {Object.entries(ROLE_LABELS).map(([k, label]) => (
                                  <SelectItem key={k} value={k}>{label}</SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          ) : (
                            <Badge variant="outline" className={cn('text-xs', ROLE_COLORS[u.role])}>
                              {ROLE_LABELS[u.role] || u.role}
                            </Badge>
                          )}
                        </TableCell>
                        <TableCell className="text-sm text-slate-600">
                          {u.phone ? (
                            <span className="flex items-center gap-1.5">
                              <Phone className="w-3 h-3 text-slate-400" />
                              <span className="font-mono text-xs">{u.phone}</span>
                            </span>
                          ) : (
                            <span className="text-slate-300 text-xs italic">—</span>
                          )}
                        </TableCell>
                        <TableCell className="text-center">
                          <span className="inline-flex items-center gap-1 text-sm text-slate-700">
                            <FolderOpen className="w-3.5 h-3.5 text-slate-400" />
                            {u._count?.dossiers || 0}
                          </span>
                        </TableCell>
                        <TableCell>
                          {u.active ? (
                            <Badge variant="outline" className="bg-emerald-50 text-emerald-700 border-emerald-200 text-xs">
                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 mr-1.5" />
                              Actif
                            </Badge>
                          ) : (
                            <Badge variant="outline" className="bg-slate-100 text-slate-500 border-slate-200 text-xs">
                              <span className="w-1.5 h-1.5 rounded-full bg-slate-400 mr-1.5" />
                              Désactivé
                            </Badge>
                          )}
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-1 justify-end">
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-8 text-xs"
                              onClick={() => {
                                setRoleEditingId(isEditing ? null : u.id)
                                setRoleChangeTarget(null)
                              }}
                              disabled={changingRole && isEditing}
                            >
                              <ChevronDown className="w-3.5 h-3.5 mr-1" />
                              {isEditing ? 'Fermer' : 'Rôle'}
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              className={cn(
                                'h-8 text-xs',
                                u.active
                                  ? 'text-red-600 hover:bg-red-50 hover:text-red-700'
                                  : 'text-emerald-600 hover:bg-emerald-50 hover:text-emerald-700',
                              )}
                              onClick={() => setConfirmTarget(u)}
                            >
                              {u.active ? (
                                <>
                                  <ShieldOff className="w-3.5 h-3.5 mr-1" /> Désactiver
                                </>
                              ) : (
                                <>
                                  <ShieldCheck className="w-3.5 h-3.5 mr-1" /> Activer
                                </>
                              )}
                            </Button>
                          </div>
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

      {/* Confirm toggle AlertDialog */}
      <AlertDialog open={!!confirmTarget} onOpenChange={(o) => !o && setConfirmTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2">
              {confirmTarget?.active ? (
                <ShieldOff className="w-5 h-5 text-red-600" />
              ) : (
                <ShieldCheck className="w-5 h-5 text-emerald-600" />
              )}
              {confirmTarget?.active ? 'Désactiver l\'utilisateur' : 'Activer l\'utilisateur'}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {confirmTarget?.active
                ? `Voulez-vous vraiment désactiver le compte de ${confirmTarget?.name} ? Il ne pourra plus se connecter à la plateforme.`
                : `Voulez-vous réactiver le compte de ${confirmTarget?.name} ? Il pourra de nouveau se connecter.`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={toggling}>Annuler</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault()
                confirmToggle()
              }}
              disabled={toggling}
              className={cn(
                confirmTarget?.active
                  ? 'bg-red-600 hover:bg-red-700'
                  : 'bg-emerald-600 hover:bg-emerald-700',
              )}
            >
              {toggling ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : null}
              Confirmer
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
