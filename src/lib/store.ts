import { create } from 'zustand'

export type View =
  | 'dashboard'
  | 'dossiers'
  | 'dossier-detail'
  | 'nouveau-dossier'
  | 'geoportal'
  | 'notifications'
  | 'audit'
  | 'utilisateurs'
  | 'parametres'
  | 'geometres'
  | 'profil'
  | 'verification-vignette'
  | 'stats'

interface AppState {
  user: any | null
  setUser: (u: any | null) => void

  view: View
  setView: (v: View) => void

  selectedDossierId: string | null
  openDossier: (id: string) => void

  notificationsOpen: boolean
  setNotificationsOpen: (o: boolean) => void

  loading: boolean
  setLoading: (l: boolean) => void
}

export const useAppStore = create<AppState>((set) => ({
  user: null,
  setUser: (u) => set({ user: u }),

  view: 'dashboard',
  setView: (v) => set({ view: v }),

  selectedDossierId: null,
  openDossier: (id) => set({ selectedDossierId: id, view: 'dossier-detail' }),

  notificationsOpen: false,
  setNotificationsOpen: (o) => set({ notificationsOpen: o }),

  loading: false,
  setLoading: (l) => set({ loading: l }),
}))
