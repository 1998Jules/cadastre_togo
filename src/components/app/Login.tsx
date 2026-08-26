'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { useAppStore } from '@/lib/store'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { useToast } from '@/hooks/use-toast'
import { MapPin, FileCheck, ShieldCheck, Building2, Loader2, LogIn, UserPlus, Eye } from 'lucide-react'
import { ROLE_LABELS } from '@/lib/constants'

const DEMO_ACCOUNTS = [
  { label: 'Client', email: 'koffi.client@email.com', password: 'client123', icon: UserPlus, role: 'CLIENT' },
  { label: 'Géomètre', email: 'agbodjan.geo@cab-geo.tg', password: 'geo123', icon: Building2, role: 'GEOMETRE' },
  { label: 'Admin OGT', email: 'admin@geocadastre.gov', password: 'admin123', icon: ShieldCheck, role: 'ADMIN' },
  { label: 'Super Admin', email: 'superadmin@geocadastre.gov', password: 'admin123', icon: ShieldCheck, role: 'SUPER_ADMIN' },
]

export function Login() {
  const { setUser, setLoading } = useAppStore()
  const { toast } = useToast()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [showRegister, setShowRegister] = useState(false)
  const [showPassword, setShowPassword] = useState(false)

  // Register state
  const [regName, setRegName] = useState('')
  const [regEmail, setRegEmail] = useState('')
  const [regPassword, setRegPassword] = useState('')
  const [regPhone, setRegPhone] = useState('')
  const [regRole, setRegRole] = useState('CLIENT')
  const [regNif, setRegNif] = useState('')
  const [regAddress, setRegAddress] = useState('')
  const [regAgrement, setRegAgrement] = useState('')
  const [regCabinet, setRegCabinet] = useState('')

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault()
    setSubmitting(true)
    setLoading(true)
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Erreur')
      setUser(data)
      toast({ title: 'Connexion réussie', description: `Bienvenue, ${data.name}` })
    } catch (e: any) {
      toast({ title: 'Erreur de connexion', description: e.message, variant: 'destructive' })
    } finally {
      setSubmitting(false)
      setLoading(false)
    }
  }

  async function handleRegister(e: React.FormEvent) {
    e.preventDefault()
    setSubmitting(true)
    setLoading(true)
    try {
      const payload: any = {
        name: regName, email: regEmail, password: regPassword, phone: regPhone, role: regRole,
      }
      if (regRole === 'CLIENT') {
        payload.nif = regNif
        payload.address = regAddress
      } else {
        payload.numeroAgrement = regAgrement
        payload.cabinet = regCabinet
      }
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Erreur')
      setUser(data)
      toast({ title: 'Compte créé', description: `Bienvenue, ${data.name}` })
      setShowRegister(false)
    } catch (e: any) {
      toast({ title: 'Erreur', description: e.message, variant: 'destructive' })
    } finally {
      setSubmitting(false)
      setLoading(false)
    }
  }

  function quickLogin(acc: typeof DEMO_ACCOUNTS[0]) {
    setEmail(acc.email)
    setPassword(acc.password)
    setTimeout(() => {
      const form = document.getElementById('login-form') as HTMLFormElement
      form?.requestSubmit()
    }, 100)
  }

  return (
    <div className="min-h-screen flex flex-col lg:flex-row">
      {/* Panel gauche - Branding */}
      <div className="lg:w-1/2 bg-gradient-to-br from-emerald-700 via-teal-700 to-cyan-800 text-white p-8 lg:p-12 flex flex-col justify-between relative overflow-hidden">
        <div className="absolute inset-0 opacity-10">
          <svg className="w-full h-full" xmlns="http://www.w3.org/2000/svg">
            <defs>
              <pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse">
                <path d="M 40 0 L 0 0 0 40" fill="none" stroke="white" strokeWidth="1" />
              </pattern>
            </defs>
            <rect width="100%" height="100%" fill="url(#grid)" />
          </svg>
        </div>
        <div className="relative z-10">
          <div className="flex items-center gap-3 mb-12">
            <div className="w-12 h-12 bg-white/15 backdrop-blur rounded-xl flex items-center justify-center">
              <MapPin className="w-7 h-7" />
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight">GéoCadastre</h1>
              <p className="text-emerald-100 text-sm">Plateforme des dossiers parcellaires</p>
            </div>
          </div>

          <div className="max-w-md">
            <h2 className="text-3xl lg:text-4xl font-bold leading-tight mb-4">
              Digitalisez le circuit de vos dossiers parcellaires
            </h2>
            <p className="text-emerald-50/90 text-lg leading-relaxed">
              De la transmission client au dépôt au Cadastre, suivez chaque étape en toute sécurité et traçabilité.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-4 mt-10 max-w-md">
            {[
              { icon: FileCheck, label: 'Dossiers sécurisés', value: 'Traçables' },
              { icon: ShieldCheck, label: 'Vignettes numériques', value: 'Vérifiables' },
              { icon: MapPin, label: 'Géoportail', value: 'Intégré' },
              { icon: Building2, label: 'Géomètres agréés', value: 'Contrôlés' },
            ].map((f) => (
              <div key={f.label} className="bg-white/10 backdrop-blur rounded-lg p-3 border border-white/10">
                <f.icon className="w-5 h-5 mb-2 text-emerald-200" />
                <div className="text-xs text-emerald-100">{f.label}</div>
                <div className="font-semibold text-sm">{f.value}</div>
              </div>
            ))}
          </div>
        </div>
        <p className="relative z-10 text-emerald-100/70 text-xs mt-8">
          © {new Date().getFullYear()} GéoCadastre — OGT & Cadastre
        </p>
      </div>

      {/* Panel droit - Connexion */}
      <div className="lg:w-1/2 flex items-center justify-center p-6 lg:p-12 bg-slate-50">
        <div className="w-full max-w-md">
          <Card className="shadow-xl border-slate-200">
            <CardHeader>
              <CardTitle className="text-2xl">Connexion</CardTitle>
              <CardDescription>Accédez à votre espace professionnel</CardDescription>
            </CardHeader>
            <CardContent>
              <form id="login-form" onSubmit={handleLogin} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="email">Email</Label>
                  <Input
                    id="email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="vous@exemple.com"
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="password">Mot de passe</Label>
                  <div className="relative">
                    <Input
                      id="password"
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                    >
                      <Eye className="w-4 h-4" />
                    </button>
                  </div>
                </div>
                <Button type="submit" className="w-full bg-emerald-600 hover:bg-emerald-700" disabled={submitting}>
                  {submitting ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <LogIn className="w-4 h-4 mr-2" />}
                  Se connecter
                </Button>
              </form>

              <div className="mt-6">
                <div className="text-xs text-slate-500 mb-2 font-medium uppercase tracking-wide">Comptes de démonstration</div>
                <div className="grid grid-cols-2 gap-2">
                  {DEMO_ACCOUNTS.map((acc) => (
                    <button
                      key={acc.email}
                      onClick={() => quickLogin(acc)}
                      className="flex items-center gap-2 p-2 rounded-lg border border-slate-200 hover:border-emerald-400 hover:bg-emerald-50 transition text-left text-xs"
                    >
                      <acc.icon className="w-4 h-4 text-emerald-600 shrink-0" />
                      <div className="min-w-0">
                        <div className="font-medium text-slate-700 truncate">{acc.label}</div>
                        <div className="text-slate-400 truncate">{acc.email}</div>
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              <div className="mt-6 text-center">
                <Dialog open={showRegister} onOpenChange={setShowRegister}>
                  <DialogTrigger asChild>
                    <Button variant="link" className="text-emerald-700">
                      Créer un compte
                    </Button>
                  </DialogTrigger>
                  <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
                    <DialogHeader>
                      <DialogTitle>Créer un compte</DialogTitle>
                      <DialogDescription>Inscrivez-vous en tant que client ou géomètre</DialogDescription>
                    </DialogHeader>
                    <form onSubmit={handleRegister} className="space-y-4 mt-2">
                      <Tabs value={regRole} onValueChange={setRegRole}>
                        <TabsList className="grid w-full grid-cols-2">
                          <TabsTrigger value="CLIENT">Client</TabsTrigger>
                          <TabsTrigger value="GEOMETRE">Géomètre</TabsTrigger>
                        </TabsList>
                        <TabsContent value="CLIENT" className="space-y-3 mt-4">
                          <div className="text-sm text-slate-500">Compte client pour transmettre vos dossiers parcellaires.</div>
                          <div className="space-y-2">
                            <Label>NIF (Numéro d'Identification Fiscale)</Label>
                            <Input value={regNif} onChange={(e) => setRegNif(e.target.value)} placeholder="NIF-XXXXXXXX" />
                          </div>
                          <div className="space-y-2">
                            <Label>Adresse</Label>
                            <Input value={regAddress} onChange={(e) => setRegAddress(e.target.value)} placeholder="Votre adresse" />
                          </div>
                        </TabsContent>
                        <TabsContent value="GEOMETRE" className="space-y-3 mt-4">
                          <div className="text-sm text-slate-500">Compte géomètre agréé pour recevoir et déposer les dossiers.</div>
                          <div className="space-y-2">
                            <Label>Numéro d'agrément</Label>
                            <Input value={regAgrement} onChange={(e) => setRegAgrement(e.target.value)} placeholder="AGR-XXX-XXXX" />
                          </div>
                          <div className="space-y-2">
                            <Label>Cabinet</Label>
                            <Input value={regCabinet} onChange={(e) => setRegCabinet(e.target.value)} placeholder="Nom du cabinet" />
                          </div>
                        </TabsContent>
                      </Tabs>

                      <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-2">
                          <Label>Nom complet</Label>
                          <Input value={regName} onChange={(e) => setRegName(e.target.value)} required />
                        </div>
                        <div className="space-y-2">
                          <Label>Téléphone</Label>
                          <Input value={regPhone} onChange={(e) => setRegPhone(e.target.value)} placeholder="+228 ..." />
                        </div>
                      </div>
                      <div className="space-y-2">
                        <Label>Email</Label>
                        <Input type="email" value={regEmail} onChange={(e) => setRegEmail(e.target.value)} required />
                      </div>
                      <div className="space-y-2">
                        <Label>Mot de passe</Label>
                        <Input type="password" value={regPassword} onChange={(e) => setRegPassword(e.target.value)} required />
                      </div>
                      <Button type="submit" className="w-full bg-emerald-600 hover:bg-emerald-700" disabled={submitting}>
                        {submitting ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <UserPlus className="w-4 h-4 mr-2" />}
                        Créer mon compte
                      </Button>
                    </form>
                  </DialogContent>
                </Dialog>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}
