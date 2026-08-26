'use client'

import { useState } from 'react'
import { useAppStore } from '@/lib/store'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { useToast } from '@/hooks/use-toast'
import { formatDate } from '@/lib/constants'
import { cn } from '@/lib/utils'
import {
  ShieldCheck, Search, Loader2, CheckCircle2, XCircle, ArrowRight, Info,
  Hash, FileText, Building2, User, Calendar, KeyRound, History, FolderOpen,
} from 'lucide-react'

interface VerificationResult {
  valide: boolean
  message: string
  vignette?: {
    identifiant: string
    numeroDossier: string
    numeroAgrement: string
    dateGeneration: string
    signature: string
    geometre?: { name?: string; email?: string; phone?: string } | null
    cabinet?: string | null
    document?: string | null
    dossier?: any
    verification?: { id: string; createdAt: string }
  }
}

export function VignetteVerification() {
  const { openDossier } = useAppStore()
  const { toast } = useToast()
  const [identifiant, setIdentifiant] = useState('')
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState<VerificationResult | null>(null)
  const [history, setHistory] = useState<{ id: string; identifiant: string; valide: boolean; at: string }[]>([])

  async function verify(e?: React.FormEvent) {
    e?.preventDefault()
    const value = identifiant.trim().toUpperCase()
    if (!value) {
      toast({ title: 'Identifiant requis', description: 'Saisissez un identifiant de vignette.', variant: 'destructive' })
      return
    }
    setLoading(true)
    setResult(null)
    try {
      const res = await fetch('/api/vignettes/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifiant: value }),
      })
      const data = await res.json()
      if (data.error) throw new Error(data.error)
      setResult(data)
      setHistory((prev) => [
        { id: Date.now().toString(), identifiant: value, valide: !!data.valide, at: new Date().toISOString() },
        ...prev,
      ].slice(0, 8))
    } catch (e: any) {
      toast({ title: 'Erreur', description: e.message, variant: 'destructive' })
    } finally {
      setLoading(false)
    }
  }

  function quickFill(example: string) {
    setIdentifiant(example)
    setResult(null)
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-start gap-3">
        <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-emerald-600 to-teal-700 flex items-center justify-center text-white shrink-0">
          <ShieldCheck className="w-5 h-5" />
        </div>
        <div>
          <h2 className="text-xl font-bold text-slate-900">Vérification d'une vignette</h2>
          <p className="text-sm text-slate-500">
            Authentifiez une vignette cadastrale par son identifiant unique
          </p>
        </div>
      </div>

      {/* Search form */}
      <Card className="border-slate-200 bg-gradient-to-br from-emerald-50/50 to-teal-50/30">
        <CardContent className="p-6">
          <form onSubmit={verify} className="space-y-3">
            <label htmlFor="vignette-id" className="text-sm font-medium text-slate-700 block">
              Identifiant de la vignette
            </label>
            <div className="flex flex-col sm:flex-row gap-2">
              <div className="relative flex-1">
                <Hash className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <Input
                  id="vignette-id"
                  value={identifiant}
                  onChange={(e) => setIdentifiant(e.target.value)}
                  placeholder="ex. VIG-2025-000001"
                  className="pl-9 font-mono uppercase"
                  autoComplete="off"
                  spellCheck={false}
                />
              </div>
              <Button
                type="submit"
                disabled={loading}
                className="bg-emerald-600 hover:bg-emerald-700 shrink-0"
              >
                {loading ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Search className="w-4 h-4 mr-2" />}
                Vérifier
              </Button>
            </div>
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <span>Exemples :</span>
              {['VIG-2025-000001', 'VIG-2025-000007'].map((ex) => (
                <button
                  key={ex}
                  type="button"
                  onClick={() => quickFill(ex)}
                  className="font-mono px-2 py-0.5 rounded bg-white border border-emerald-200 text-emerald-700 hover:bg-emerald-50 transition-colors"
                >
                  {ex}
                </button>
              ))}
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Result */}
      {loading && (
        <Card className="border-slate-200">
          <CardContent className="py-12 flex flex-col items-center justify-center gap-3">
            <Loader2 className="w-8 h-8 animate-spin text-emerald-600" />
            <p className="text-sm text-slate-500">Vérification en cours...</p>
          </CardContent>
        </Card>
      )}

      {!loading && result && (
        <Card
          className={cn(
            'border-2',
            result.valide
              ? 'border-emerald-300 bg-emerald-50/40'
              : 'border-red-300 bg-red-50/40',
          )}
        >
          <CardContent className="p-6">
            <div className="flex items-start gap-4">
              <div
                className={cn(
                  'w-12 h-12 rounded-full flex items-center justify-center shrink-0',
                  result.valide ? 'bg-emerald-100 text-emerald-600' : 'bg-red-100 text-red-600',
                )}
              >
                {result.valide ? <CheckCircle2 className="w-7 h-7" /> : <XCircle className="w-7 h-7" />}
              </div>
              <div className="flex-1 min-w-0">
                <div
                  className={cn(
                    'text-lg font-bold',
                    result.valide ? 'text-emerald-800' : 'text-red-800',
                  )}
                >
                  {result.valide ? 'Vignette authentique' : 'Vignette non valide'}
                </div>
                <p className={cn('text-sm mt-0.5', result.valide ? 'text-emerald-700' : 'text-red-700')}>
                  {result.message}
                </p>

                {result.valide && result.vignette && (
                  <div className="mt-5 grid sm:grid-cols-2 gap-3">
                    <InfoRow icon={Hash} label="Identifiant" value={result.vignette.identifiant} mono />
                    <InfoRow icon={FolderOpen} label="N° dossier" value={result.vignette.numeroDossier} mono />
                    <InfoRow icon={BadgeCheck} label="N° d'agrément" value={result.vignette.numeroAgrement} mono />
                    <InfoRow icon={Calendar} label="Date génération" value={formatDate(result.vignette.dateGeneration, true)} />
                    <InfoRow icon={User} label="Géomètre" value={result.vignette.geometre?.name} />
                    <InfoRow icon={Building2} label="Cabinet" value={result.vignette.cabinet} />
                    <InfoRow icon={FileText} label="Document" value={result.vignette.document} />
                    <InfoRow
                      icon={KeyRound}
                      label="Signature"
                      value={result.vignette.signature}
                      mono
                      truncate
                    />
                  </div>
                )}

                {result.valide && result.vignette?.dossier && (
                  <div className="mt-4 flex flex-wrap gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      className="border-emerald-300 text-emerald-700 hover:bg-emerald-50"
                      onClick={() => {
                        if (result.vignette?.dossier?.id) {
                          openDossier(result.vignette.dossier.id)
                        } else if (result.vignette?.dossier?.numero) {
                          toast({
                            title: 'Ouvrir le dossier',
                            description: `Dossier ${result.vignette.dossier.numero}`,
                          })
                        } else {
                          toast({ title: 'Dossier indisponible', description: 'Aucun identifiant de dossier associé.' })
                        }
                      }}
                    >
                      <ArrowRight className="w-4 h-4 mr-2" /> Voir le dossier
                    </Button>
                  </div>
                )}
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Info card */}
      <Card className="border-slate-200">
        <CardContent className="p-5">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-lg bg-teal-50 text-teal-600 ring-4 ring-teal-100 flex items-center justify-center shrink-0">
              <Info className="w-4 h-4" />
            </div>
            <div className="flex-1">
              <h3 className="text-sm font-semibold text-slate-900">Qu'est-ce qu'une vignette cadastrale ?</h3>
              <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                La vignette est un certificat numérique d'authenticité apposé sur les documents produits par un géomètre
                agréé. Elle comporte un identifiant unique (format <code className="font-mono">VIG-AAAA-NNNNNN</code>),
                une signature cryptographique, le numéro d'agrément du géomètre et le numéro du dossier associé.
              </p>
              <div className="mt-3 grid sm:grid-cols-3 gap-2 text-xs">
                <div className="flex items-start gap-2 p-2 rounded bg-slate-50 border border-slate-100">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 mt-0.5 shrink-0" />
                  <div>
                    <div className="font-medium text-slate-800">Authentification</div>
                    <div className="text-slate-500">Vérifie la validité et l'origine de la vignette.</div>
                  </div>
                </div>
                <div className="flex items-start gap-2 p-2 rounded bg-slate-50 border border-slate-100">
                  <KeyRound className="w-3.5 h-3.5 text-teal-600 mt-0.5 shrink-0" />
                  <div>
                    <div className="font-medium text-slate-800">Signature</div>
                    <div className="text-slate-500">Chaque vignette est cryptographiquement signée.</div>
                  </div>
                </div>
                <div className="flex items-start gap-2 p-2 rounded bg-slate-50 border border-slate-100">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 mt-0.5 shrink-0" />
                  <div>
                    <div className="font-medium text-slate-800">Traçabilité</div>
                    <div className="text-slate-500">Chaque vérification est enregistrée pour audit.</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Recent verifications */}
      {history.length > 0 && (
        <Card className="border-slate-200">
          <CardContent className="p-5">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <History className="w-4 h-4 text-slate-500" />
                <h3 className="text-sm font-semibold text-slate-900">Vérifications récentes</h3>
              </div>
              <Badge variant="secondary">{history.length}</Badge>
            </div>
            <ul className="space-y-1.5">
              {history.map((h) => (
                <li
                  key={h.id}
                  className="flex items-center gap-3 px-3 py-2 rounded-lg bg-slate-50 border border-slate-100"
                >
                  {h.valide ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  ) : (
                    <XCircle className="w-4 h-4 text-red-500 shrink-0" />
                  )}
                  <code className="text-xs font-mono text-slate-700 flex-1 truncate">{h.identifiant}</code>
                  <span className="text-[11px] text-slate-400">{formatDate(h.at, true)}</span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}
    </div>
  )
}

function InfoRow({
  icon: Icon,
  label,
  value,
  mono,
  truncate,
}: {
  icon: any
  label: string
  value?: string | null
  mono?: boolean
  truncate?: boolean
}) {
  return (
    <div className="flex items-start gap-2.5 p-2.5 rounded-lg bg-white border border-emerald-100">
      <Icon className="w-4 h-4 text-emerald-600 mt-0.5 shrink-0" />
      <div className="min-w-0 flex-1">
        <div className="text-[10px] font-medium text-slate-500 uppercase tracking-wide">{label}</div>
        <div
          className={cn(
            'text-sm text-slate-900 mt-0.5',
            mono && 'font-mono',
            truncate && 'truncate',
            !value && 'italic text-slate-300',
          )}
        >
          {value || 'Non renseigné'}
        </div>
      </div>
    </div>
  )
}
