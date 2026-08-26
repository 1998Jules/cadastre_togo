'use client'

import { useEffect, useMemo, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { useToast } from '@/hooks/use-toast'
import { cn } from '@/lib/utils'
import {
  Settings as SettingsIcon, Loader2, Save, X, Pencil, RefreshCw,
  Cog, Map, BellRing, Database, ShieldCheck, Check,
} from 'lucide-react'

interface SettingRow {
  id: string
  key: string
  value: string | null
  description: string | null
}

// Group settings by key prefix
const CATEGORY_META: { label: string; icon: any; prefixes: string[]; color: string }[] = [
  { label: 'Système', icon: Cog, prefixes: ['APP_', 'SYSTEM_', 'SITE_', 'PLATFORM_'], color: 'bg-slate-100 text-slate-600 ring-slate-200' },
  { label: 'Cadastre', icon: Map, prefixes: ['CADASTRE_', 'DOSSIER_', 'PARCELLE_', 'TARIF_', 'DELAI_'], color: 'bg-emerald-50 text-emerald-600 ring-emerald-100' },
  { label: 'Notifications', icon: BellRing, prefixes: ['NOTIF_', 'EMAIL_', 'MAIL_'], color: 'bg-teal-50 text-teal-600 ring-teal-100' },
]

function categoryFor(key: string) {
  const upper = key.toUpperCase()
  const cat = CATEGORY_META.find((c) => c.prefixes.some((p) => upper.startsWith(p)))
  return cat || { label: 'Autres', icon: Database, color: 'bg-violet-50 text-violet-600 ring-violet-100' }
}

export function SettingsView() {
  const { toast } = useToast()
  const [settings, setSettings] = useState<SettingRow[]>([])
  const [loading, setLoading] = useState(true)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [draft, setDraft] = useState<string>('')
  const [saving, setSaving] = useState(false)

  async function load() {
    setLoading(true)
    try {
      const res = await fetch('/api/settings')
      const data = await res.json()
      setSettings(data.settings || [])
    } catch {
      toast({ title: 'Erreur', description: 'Impossible de charger les paramètres', variant: 'destructive' })
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
  }, [])

  function startEdit(s: SettingRow) {
    setEditingId(s.id)
    setDraft(s.value || '')
  }

  function cancelEdit() {
    setEditingId(null)
    setDraft('')
  }

  async function save(s: SettingRow) {
    setSaving(true)
    try {
      const res = await fetch('/api/settings', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ key: s.key, value: draft, description: s.description }),
      })
      if (!res.ok) {
        const d = await res.json()
        throw new Error(d.error || 'Échec de l\'enregistrement')
      }
      setSettings((prev) => prev.map((x) => (x.id === s.id ? { ...x, value: draft } : x)))
      toast({ title: 'Paramètre enregistré', description: `${s.key} mis à jour` })
      setEditingId(null)
      setDraft('')
    } catch (e: any) {
      toast({ title: 'Erreur', description: e.message, variant: 'destructive' })
    } finally {
      setSaving(false)
    }
  }

  // Group settings by category
  const grouped = useMemo(() => {
    const map = new Map<string, SettingRow[]>()
    for (const s of settings) {
      const cat = categoryFor(s.key).label
      if (!map.has(cat)) map.set(cat, [])
      map.get(cat)!.push(s)
    }
    return Array.from(map.entries())
  }, [settings])

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-emerald-600 to-teal-700 flex items-center justify-center text-white shrink-0">
            <SettingsIcon className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-slate-900">Paramètres système</h2>
            <p className="text-sm text-slate-500">
              {settings.length} paramètre(s) configurable(s) · accès super administrateur requis
            </p>
          </div>
        </div>
        <Button onClick={load} variant="secondary" className="shrink-0">
          <RefreshCw className="w-4 h-4 mr-2" /> Actualiser
        </Button>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="w-6 h-6 animate-spin text-emerald-600" />
        </div>
      ) : settings.length === 0 ? (
        <Card className="border-slate-200">
          <CardContent className="py-20 text-center px-4">
            <Database className="w-10 h-10 text-slate-300 mx-auto mb-3" />
            <div className="text-slate-500 font-medium">Aucun paramètre</div>
            <div className="text-sm text-slate-400 mt-1">Aucun paramètre système n'a été configuré.</div>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-6">
          {grouped.map(([category, rows]) => {
            const meta = CATEGORY_META.find((m) => m.label === category) || categoryFor(rows[0].key)
            return (
              <Card key={category} className="border-slate-200">
                <CardHeader className="pb-3">
                  <CardTitle className="text-base flex items-center gap-2">
                    <div className={cn('w-8 h-8 rounded-md flex items-center justify-center ring-2', meta.color)}>
                      <meta.icon className="w-4 h-4" />
                    </div>
                    {meta.label}
                    <Badge variant="secondary" className="ml-auto">{rows.length}</Badge>
                  </CardTitle>
                </CardHeader>
                <CardContent className="p-0">
                  <div className="divide-y divide-slate-100">
                    {rows.map((s) => {
                      const isEditing = editingId === s.id
                      return (
                        <div key={s.id} className="p-4 grid grid-cols-1 md:grid-cols-12 gap-3 items-start hover:bg-slate-50/50 transition-colors">
                          {/* Key & description */}
                          <div className="md:col-span-5 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <code className="text-xs font-mono bg-slate-100 text-slate-700 px-2 py-0.5 rounded break-all">
                                {s.key}
                              </code>
                            </div>
                            {s.description && (
                              <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">{s.description}</p>
                            )}
                          </div>
                          {/* Value / Edit input */}
                          <div className="md:col-span-5">
                            {isEditing ? (
                              <Input
                                value={draft}
                                onChange={(e) => setDraft(e.target.value)}
                                autoFocus
                                placeholder="Valeur..."
                                className="font-mono text-sm"
                                disabled={saving}
                              />
                            ) : (
                              <div className="min-h-9 flex items-center">
                                <span className="font-mono text-sm text-slate-800 break-all bg-slate-50 border border-slate-200 rounded px-2.5 py-1 w-full truncate">
                                  {s.value || <span className="text-slate-300 italic">vide</span>}
                                </span>
                              </div>
                            )}
                          </div>
                          {/* Actions */}
                          <div className="md:col-span-2 flex items-center gap-2 justify-end">
                            {isEditing ? (
                              <>
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  className="h-8 text-xs"
                                  onClick={cancelEdit}
                                  disabled={saving}
                                >
                                  <X className="w-3.5 h-3.5 mr-1" /> Annuler
                                </Button>
                                <Button
                                  size="sm"
                                  className="h-8 text-xs bg-emerald-600 hover:bg-emerald-700"
                                  onClick={() => save(s)}
                                  disabled={saving}
                                >
                                  {saving ? <Loader2 className="w-3.5 h-3.5 mr-1 animate-spin" /> : <Save className="w-3.5 h-3.5 mr-1" />}
                                  Enregistrer
                                </Button>
                              </>
                            ) : (
                              <Button
                                size="sm"
                                variant="outline"
                                className="h-8 text-xs"
                                onClick={() => startEdit(s)}
                              >
                                <Pencil className="w-3.5 h-3.5 mr-1" /> Modifier
                              </Button>
                            )}
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </CardContent>
              </Card>
            )
          })}

          {/* Footer info */}
          <Card className="border-emerald-200 bg-emerald-50/50">
            <CardContent className="p-4 flex items-start gap-3">
              <div className="w-8 h-8 rounded-md bg-emerald-100 text-emerald-600 flex items-center justify-center shrink-0">
                <ShieldCheck className="w-4 h-4" />
              </div>
              <div>
                <div className="text-sm font-medium text-emerald-800 flex items-center gap-2">
                  Sécurité & traçabilité
                  <Check className="w-3.5 h-3.5" />
                </div>
                <p className="text-xs text-emerald-700 mt-0.5 leading-relaxed">
                  Toute modification d'un paramètre est enregistrée dans le journal d'audit avec horodatage et identité de l'administrateur.
                </p>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  )
}
