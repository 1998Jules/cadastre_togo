'use client'

import { useEffect, useState } from 'react'
import dynamic from 'next/dynamic'
import { useAppStore } from '@/lib/store'
import { Login } from '@/components/app/Login'
import { AppShell } from '@/components/app/AppShell'
import { ClientDashboard } from '@/components/app/ClientDashboard'
import { GeometreDashboard } from '@/components/app/GeometreDashboard'
import { AdminDashboard } from '@/components/app/AdminDashboard'
import { DossierList } from '@/components/app/DossierList'
import { DossierDetail } from '@/components/app/DossierDetail'
import { DossierWizard } from '@/components/app/DossierWizard'
import { NotificationsView } from '@/components/app/NotificationsView'
import { AuditLogView } from '@/components/app/AuditLogView'
import { UsersView } from '@/components/app/UsersView'
import { GeometresView } from '@/components/app/GeometresView'
import { SettingsView } from '@/components/app/SettingsView'
import { ProfileView } from '@/components/app/ProfileView'
import { VignetteVerification } from '@/components/app/VignetteVerification'
import { Loader2 } from 'lucide-react'

const Geoportal = dynamic(() => import('@/components/app/Geoportal').then((m) => m.Geoportal), {
  ssr: false,
  loading: () => <div className="h-[600px] flex items-center justify-center bg-slate-50 rounded-lg"><Loader2 className="w-6 h-6 animate-spin text-emerald-600" /></div>,
})

export default function Home() {
  const { user, setUser, view } = useAppStore()
  const [checking, setChecking] = useState(true)

  useEffect(() => {
    async function checkSession() {
      try {
        const res = await fetch('/api/auth/me')
        const data = await res.json()
        if (data.user) setUser(data.user)
      } catch {}
      setChecking(false)
    }
    checkSession()
  }, [setUser])

  if (checking) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <Loader2 className="w-8 h-8 animate-spin text-emerald-600" />
      </div>
    )
  }

  if (!user) return <Login />

  return (
    <AppShell>
      {renderView(view, user)}
    </AppShell>
  )
}

function renderView(view: string, user: any) {
  switch (view) {
    case 'dashboard':
      if (user.role === 'CLIENT') return <ClientDashboard />
      if (user.role === 'GEOMETRE') return <GeometreDashboard />
      return <AdminDashboard />

    case 'dossiers':
      return <DossierList />

    case 'dossier-detail':
      return <DossierDetail />

    case 'nouveau-dossier':
      return <DossierWizard />

    case 'geoportal':
      return <Geoportal />

    case 'notifications':
      return <NotificationsView />

    case 'audit':
      return <AuditLogView />

    case 'utilisateurs':
      return <UsersView />

    case 'geometres':
      return <GeometresView />

    case 'parametres':
      return <SettingsView />

    case 'profil':
      return <ProfileView />

    case 'verification-vignette':
      return <VignetteVerification />

    case 'stats':
      return <AdminDashboard />

    default:
      return <ClientDashboard />
  }
}

