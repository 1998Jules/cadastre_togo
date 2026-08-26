'use client'

import { useEffect, useState, useRef } from 'react'
import { useAppStore, type View } from '@/lib/store'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Sheet, SheetContent, SheetTrigger } from '@/components/ui/sheet'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { useToast } from '@/hooks/use-toast'
import { ROLE_LABELS, ROLE_COLORS, timeAgo } from '@/lib/constants'
import {
  LayoutDashboard, FolderOpen, MapPin, Plus, Bell, Users, ScrollText, Settings, LogOut,
  Menu, ShieldCheck, FileText, ChevronRight, Building2, ShieldAlert, CheckCheck, AlertCircle, BarChart3,
} from 'lucide-react'
import { cn } from '@/lib/utils'

interface NavItem {
  view: View
  label: string
  icon: any
  roles: string[]
  badge?: 'newDossiers' | 'newNotifs'
}

const NAV_ITEMS: NavItem[] = [
  { view: 'dashboard', label: 'Tableau de bord', icon: LayoutDashboard, roles: ['CLIENT', 'GEOMETRE', 'ADMIN', 'SUPER_ADMIN'] },
  { view: 'dossiers', label: 'Mes dossiers', icon: FolderOpen, roles: ['CLIENT', 'GEOMETRE'] },
  { view: 'dossiers', label: 'Tous les dossiers', icon: FolderOpen, roles: ['ADMIN', 'SUPER_ADMIN'] },
  { view: 'nouveau-dossier', label: 'Nouveau dossier', icon: Plus, roles: ['CLIENT'] },
  { view: 'geoportal', label: 'Géoportail', icon: MapPin, roles: ['GEOMETRE', 'ADMIN', 'SUPER_ADMIN'] },
  { view: 'geometres', label: 'Géomètres agréés', icon: Building2, roles: ['ADMIN', 'SUPER_ADMIN'] },
  { view: 'stats', label: 'Statistiques OGT', icon: BarChart3, roles: ['ADMIN', 'SUPER_ADMIN'] },
  { view: 'utilisateurs', label: 'Utilisateurs', icon: Users, roles: ['SUPER_ADMIN'] },
  { view: 'audit', label: "Journal d'audit", icon: ScrollText, roles: ['ADMIN', 'SUPER_ADMIN'] },
  { view: 'verification-vignette', label: 'Vérifier une vignette', icon: ShieldCheck, roles: ['CLIENT', 'GEOMETRE', 'ADMIN', 'SUPER_ADMIN'] },
  { view: 'parametres', label: 'Paramètres système', icon: Settings, roles: ['SUPER_ADMIN'] },
  { view: 'profil', label: 'Mon profil', icon: FileText, roles: ['CLIENT', 'GEOMETRE', 'ADMIN', 'SUPER_ADMIN'] },
]

function SidebarContent({ mobileOpen, setMobileOpen }: { mobileOpen: boolean; setMobileOpen: (o: boolean) => void }) {
  const { user, setUser, view, setView } = useAppStore()
  const { toast } = useToast()
  const [notifications, setNotifications] = useState<any[]>([])

  useEffect(() => {
    if (!user) return
    fetch('/api/notifications').then((r) => r.json()).then((d) => setNotifications(d.notifications || [])).catch(() => {})
  }, [user])

  if (!user) return null
  const items = NAV_ITEMS.filter((i) => i.roles.includes(user.role))
  const initials = user.name.split(' ').map((n: string) => n[0]).slice(0, 2).join('').toUpperCase()

  async function logout() {
    await fetch('/api/auth/logout', { method: 'POST' })
    setUser(null)
    toast({ title: 'Déconnexion', description: 'À bientôt' })
  }

  return (
    <div className="flex flex-col h-full">
      <div className="px-6 py-5 border-b border-slate-200">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 bg-gradient-to-br from-emerald-600 to-teal-700 rounded-lg flex items-center justify-center text-white">
            <MapPin className="w-5 h-5" />
          </div>
          <div>
            <div className="font-bold text-slate-900 leading-tight">GéoCadastre</div>
            <div className="text-[10px] text-slate-500 uppercase tracking-wide">Plateforme parcellaire</div>
          </div>
        </div>
      </div>

      <ScrollArea className="flex-1 px-3 py-4">
        <nav className="space-y-1">
          {items.map((item) => (
            <button
              key={item.view + item.label}
              onClick={() => { setView(item.view); setMobileOpen(false) }}
              className={cn(
                'w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors',
                view === item.view
                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                  : 'text-slate-600 hover:bg-slate-100 border border-transparent'
              )}
            >
              <item.icon className="w-4 h-4 shrink-0" />
              <span className="flex-1 text-left truncate">{item.label}</span>
              {item.view === 'dossiers' && user.role === 'GEOMETRE' && notifications.filter((n) => n.type === 'DOSSIER_RECU').length > 0 && (
                <Badge className="bg-emerald-100 text-emerald-700 hover:bg-emerald-100 text-[10px] h-4 px-1">
                  {notifications.filter((n) => n.type === 'DOSSIER_RECU').length}
                </Badge>
              )}
            </button>
          ))}
        </nav>
      </ScrollArea>

      <div className="border-t border-slate-200 p-3">
        <div className="flex items-center gap-3 p-2 rounded-lg hover:bg-slate-100">
          <Avatar className="w-9 h-9">
            <AvatarFallback className="bg-emerald-100 text-emerald-700 text-sm font-semibold">{initials}</AvatarFallback>
          </Avatar>
          <div className="flex-1 min-w-0">
            <div className="text-sm font-medium text-slate-900 truncate">{user.name}</div>
            <div className="text-xs text-slate-500 truncate">{user.email}</div>
          </div>
          <button onClick={logout} className="p-1.5 rounded-md hover:bg-slate-200 text-slate-500" title="Déconnexion">
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  )
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const { user, view } = useAppStore()
  const [notifications, setNotifications] = useState<any[]>([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [mobileOpen, setMobileOpen] = useState(false)
  const notifRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!user) return
    async function loadNotifications() {
      try {
        const res = await fetch('/api/notifications')
        const data = await res.json()
        setNotifications(data.notifications || [])
        setUnreadCount(data.unreadCount || 0)
      } catch {}
    }
    loadNotifications()
    const interval = setInterval(loadNotifications, 30000)
    return () => clearInterval(interval)
  }, [user])

  async function markAllRead() {
    await fetch('/api/notifications', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ markAllRead: true }),
    })
    const res = await fetch('/api/notifications')
    const data = await res.json()
    setNotifications(data.notifications || [])
    setUnreadCount(data.unreadCount || 0)
  }

  if (!user) return null

  const items = NAV_ITEMS.filter((i) => i.roles.includes(user.role))
  const initials = user.name.split(' ').map((n: string) => n[0]).slice(0, 2).join('').toUpperCase()

  return (
    <div className="min-h-screen flex bg-slate-50">
      {/* Sidebar desktop */}
      <aside className="hidden lg:flex w-64 bg-white border-r border-slate-200 flex-col fixed inset-y-0 left-0 z-30">
        <SidebarContent mobileOpen={mobileOpen} setMobileOpen={setMobileOpen} />
      </aside>

      {/* Sidebar mobile */}
      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent side="left" className="w-72 p-0">
          <SidebarContent mobileOpen={mobileOpen} setMobileOpen={setMobileOpen} />
        </SheetContent>
      </Sheet>

      <div className="flex-1 lg:ml-64 flex flex-col min-h-screen">
        {/* Topbar */}
        <header className="sticky top-0 z-20 bg-white/80 backdrop-blur-md border-b border-slate-200 h-16 flex items-center px-4 lg:px-8 gap-3">
          <button className="lg:hidden p-2 -ml-2" onClick={() => setMobileOpen(true)}>
            <Menu className="w-5 h-5" />
          </button>

          <div className="flex-1 min-w-0">
            <h1 className="text-base lg:text-lg font-semibold text-slate-900 truncate">
              {items.find((i) => i.view === view)?.label || 'GéoCadastre'}
            </h1>
          </div>

          <Badge className={cn('hidden sm:inline-flex border', ROLE_COLORS[user.role])}>
            {ROLE_LABELS[user.role]}
          </Badge>

          {/* Notifications */}
          <Popover>
            <PopoverTrigger asChild>
              <Button ref={notifRef} variant="ghost" size="icon" className="relative">
                <Bell className="w-5 h-5" />
                {unreadCount > 0 && (
                  <span className="absolute top-1 right-1 w-4 h-4 bg-red-500 text-white text-[10px] font-bold rounded-full flex items-center justify-center">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-80 p-0" align="end">
              <div className="flex items-center justify-between p-3 border-b">
                <div className="font-semibold text-sm">Notifications</div>
                {unreadCount > 0 && (
                  <Button variant="ghost" size="sm" className="text-xs h-7" onClick={markAllRead}>
                    <CheckCheck className="w-3 h-3 mr-1" /> Tout marquer lu
                  </Button>
                )}
              </div>
              <ScrollArea className="h-80">
                {notifications.length === 0 ? (
                  <div className="p-6 text-center text-sm text-slate-400">Aucune notification</div>
                ) : (
                  <div className="divide-y">
                    {notifications.slice(0, 20).map((n) => (
                      <div key={n.id} className={cn('p-3 hover:bg-slate-50', !n.lu && 'bg-emerald-50/50')}>
                        <div className="flex gap-2">
                          <div className={cn('w-2 h-2 rounded-full mt-1.5 shrink-0', n.lu ? 'bg-slate-300' : 'bg-emerald-500')} />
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
            </PopoverContent>
          </Popover>

          <Avatar className="w-8 h-8 lg:hidden">
            <AvatarFallback className="bg-emerald-100 text-emerald-700 text-xs font-semibold">{initials}</AvatarFallback>
          </Avatar>
        </header>

        <main className="flex-1 p-4 lg:p-8">{children}</main>

        <footer className="mt-auto border-t border-slate-200 bg-white px-4 lg:px-8 py-4 text-xs text-slate-500 flex flex-col sm:flex-row justify-between gap-2">
          <div>© {new Date().getFullYear()} GéoCadastre — Plateforme de gestion des dossiers parcellaires</div>
          <div className="flex items-center gap-4">
            <span className="flex items-center gap-1"><ShieldAlert className="w-3 h-3" /> Traçabilité complète</span>
            <span className="flex items-center gap-1"><ShieldCheck className="w-3 h-3" /> Données sécurisées</span>
          </div>
        </footer>
      </div>
    </div>
  )
}
