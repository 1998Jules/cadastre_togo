'use client'

import { useEffect, useState } from 'react'
import { useAppStore } from '@/lib/store'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { StatusBadge } from './StatusBadge'
import { StatusTimeline } from './StatusTimeline'
import { useToast } from '@/hooks/use-toast'
import { STATUTS, formatDate, formatBytes } from '@/lib/constants'
import {
  ArrowLeft, FileText, Download, MapPin, User, Building, CheckCircle2, XCircle, AlertTriangle,
  Stamp, Send, ShieldCheck, Loader2, FileCheck2, Layers, Ruler, Calendar, Hash, Map as MapIcon,
} from 'lucide-react'
import dynamic from 'next/dynamic'
import { cn } from '@/lib/utils'

const DxfMap = dynamic(() => import('./DxfMap').then((m) => m.DxfMap), { ssr: false, loading: () => <div className="h-64 flex items-center justify-center bg-slate-50 rounded-lg"><Loader2 className="w-5 h-5 animate-spin text-emerald-600" /></div> })

export function DossierDetail() {
  const { user, selectedDossierId, setView } = useAppStore()
  const { toast } = useToast()
  const [dossier, setDossier] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [actionLoading, setActionLoading] = useState(false)
  const [commentaire, setCommentaire] = useState('')
  const [motifRefus, setMotifRefus] = useState('')
  const [vignettes, setVignettes] = useState<any[]>([])

  useEffect(() => {
    if (selectedDossierId) load()
  }, [selectedDossierId])

  async function load() {
    setLoading(true)
    try {
      const res = await fetch('/api/dossiers/' + selectedDossierId)
      const data = await res.json()
      setDossier(data.dossier)
      // Charger les vignettes
      const vigRes = await fetch('/api/dossiers/' + selectedDossierId + '/vignettes')
      const vigData = await vigRes.json()
      setVignettes(vigData.vignettes || [])
    } catch {
      toast({ title: 'Erreur', description: 'Dossier introuvable', variant: 'destructive' })
    } finally {
      setLoading(false)
    }
  }

  async function doAction(action: string, extra?: any) {
    setActionLoading(true)
    try {
      const res = await fetch(`/api/dossiers/${selectedDossierId}/status`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, ...extra }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error)
      toast({ title: 'Action effectuée', description: 'Le statut du dossier a été mis à jour.' })
      setCommentaire('')
      setMotifRefus('')
      load()
    } catch (e: any) {
      toast({ title: 'Erreur', description: e.message, variant: 'destructive' })
    } finally {
      setActionLoading(false)
    }
  }

  async function generateVignette(documentId: string) {
    setActionLoading(true)
    try {
      const res = await fetch(`/api/dossiers/${selectedDossierId}/vignettes`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ documentId }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error)
      toast({ title: 'Vignette générée', description: `Identifiant: ${data.vignette.identifiant}` })
      load()
    } catch (e: any) {
      toast({ title: 'Erreur', description: e.message, variant: 'destructive' })
    } finally {
      setActionLoading(false)
    }
  }

  if (loading) return <div className="flex justify-center py-16"><Loader2 className="w-6 h-6 animate-spin text-emerald-600" /></div>
  if (!dossier) return <div className="text-center py-16 text-slate-500">Dossier introuvable</div>

  const isClient = user?.role === 'CLIENT' && dossier.clientId === user.id
  const isGeometre = user?.role === 'GEOMETRE' && dossier.geometre?.userId === user.id
  const isAdmin = user?.role === 'ADMIN' || user?.role === 'SUPER_ADMIN'
  const canControl = isGeometre || isAdmin

  const dxf = dossier.dxfFile?.[0]
  const dxfErrors = dxf?.errors ? JSON.parse(dxf.errors) : []
  const dxfLayers = dxf?.layers ? JSON.parse(dxf.layers) : []

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={() => setView('dossiers')}>
            <ArrowLeft className="w-5 h-5" />
          </Button>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-xl font-bold text-slate-900 font-mono">{dossier.numero}</h2>
              <StatusBadge statut={dossier.statut} />
            </div>
            <p className="text-sm text-slate-500">{dossier.operationType?.libelle} • {dossier.commune}, {dossier.quartier}</p>
          </div>
        </div>
      </div>

      {dossier.statut === 'CORRECTION_DEMANDEE' && isClient && (
        <div className="bg-orange-50 border border-orange-200 rounded-lg p-4 flex gap-3">
          <AlertTriangle className="w-5 h-5 text-orange-600 shrink-0 mt-0.5" />
          <div className="flex-1">
            <div className="font-semibold text-orange-900 text-sm">Correction demandée par le géomètre</div>
            <div className="text-sm text-orange-800 mt-1">{dossier.commentaireCorrection}</div>
            <Button size="sm" className="mt-3 bg-orange-600 hover:bg-orange-700" onClick={() => doAction('CORRIGER')} disabled={actionLoading}>
              <CheckCircle2 className="w-4 h-4 mr-1" /> Marquer comme corrigé
            </Button>
          </div>
        </div>
      )}

      {dossier.statut === 'REFUSE' && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4 flex gap-3">
          <XCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
          <div>
            <div className="font-semibold text-red-900 text-sm">Dossier refusé</div>
            <div className="text-sm text-red-800 mt-1">{dossier.motifRefus}</div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Colonne principale */}
        <div className="lg:col-span-2 space-y-4">
          <Tabs defaultValue="infos">
            <TabsList className="w-full justify-start overflow-x-auto">
              <TabsTrigger value="infos"><FileText className="w-4 h-4 mr-1" /> Informations</TabsTrigger>
              <TabsTrigger value="documents"><FileText className="w-4 h-4 mr-1" /> Documents ({dossier.documents.length})</TabsTrigger>
              <TabsTrigger value="dxf"><MapPin className="w-4 h-4 mr-1" /> Fichier DXF</TabsTrigger>
              <TabsTrigger value="vignettes"><Stamp className="w-4 h-4 mr-1" /> Vignettes ({vignettes.length})</TabsTrigger>
              <TabsTrigger value="historique"><Calendar className="w-4 h-4 mr-1" /> Historique</TabsTrigger>
            </TabsList>

            {/* Informations */}
            <TabsContent value="infos" className="space-y-4">
              <Card>
                <CardHeader><CardTitle className="text-base">Informations du client</CardTitle></CardHeader>
                <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Info icon={User} label="Nom" value={dossier.clientName} />
                  <Info icon={Hash} label="NIF" value={dossier.clientNif} />
                  <Info icon={FileText} label="Téléphone" value={dossier.clientPhone} />
                  <Info icon={FileText} label="Email" value={dossier.clientEmail} />
                  <Info icon={MapPin} label="Adresse" value={dossier.clientAddress} className="sm:col-span-2" />
                </CardContent>
              </Card>

              <Card>
                <CardHeader><CardTitle className="text-base">Informations du dossier</CardTitle></CardHeader>
                <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Info icon={FileText} label="Type d'opération" value={dossier.operationType?.libelle} />
                  <Info icon={Hash} label="Référence parcelle" value={dossier.referenceParcelle} />
                  <Info icon={MapPin} label="Commune" value={dossier.commune} />
                  <Info icon={MapPin} label="Préfecture" value={dossier.prefecture} />
                  <Info icon={MapPin} label="Canton" value={dossier.canton} />
                  <Info icon={MapPin} label="Quartier" value={dossier.quartier} />
                  <Info icon={Ruler} label="Superficie" value={dossier.superficie ? `${dossier.superficie} m²` : '-'} />
                  <Info icon={Calendar} label="Date de création" value={formatDate(dossier.createdAt)} />
                </CardContent>
              </Card>

              {dossier.description && (
                <Card>
                  <CardHeader><CardTitle className="text-base">Description</CardTitle></CardHeader>
                  <CardContent><p className="text-sm text-slate-600">{dossier.description}</p></CardContent>
                </Card>
              )}
            </TabsContent>

            {/* Documents */}
            <TabsContent value="documents" className="space-y-3">
              {dossier.documents.map((doc: any) => (
                <Card key={doc.id}>
                  <CardContent className="p-4">
                    <div className="flex items-start gap-3">
                      <div className={cn('w-10 h-10 rounded-lg flex items-center justify-center shrink-0', doc.vignetteGeneree ? 'bg-emerald-100' : 'bg-slate-100')}>
                        {doc.vignetteGeneree ? <FileCheck2 className="w-5 h-5 text-emerald-600" /> : <FileText className="w-5 h-5 text-slate-500" />}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-medium text-sm">{doc.nom}</span>
                          <Badge variant="outline" className="text-[10px]">{doc.documentType?.libelle}</Badge>
                          {doc.vignetteGeneree && <Badge className="bg-emerald-100 text-emerald-700 hover:bg-emerald-100 text-[10px]"><Stamp className="w-3 h-3 mr-1" /> Vignette</Badge>}
                        </div>
                        <div className="text-xs text-slate-500 mt-1 flex items-center gap-3">
                          <span>{doc.fileName}</span>
                          <span>{formatBytes(doc.fileSize)}</span>
                          <span>{formatDate(doc.createdAt)}</span>
                        </div>
                        {doc.statut === 'REJETE' && <Badge variant="destructive" className="mt-1 text-[10px]">Rejeté</Badge>}
                      </div>
                      <div className="flex flex-col gap-1">
                        <Button variant="ghost" size="icon" className="h-8 w-8" title="Télécharger">
                          <Download className="w-4 h-4" />
                        </Button>
                        {canControl && !doc.vignetteGeneree && dossier.statut === 'VALIDE' && (
                          <Button size="sm" variant="outline" className="text-emerald-700 border-emerald-300 hover:bg-emerald-50" onClick={() => generateVignette(doc.id)} disabled={actionLoading}>
                            <Stamp className="w-3 h-3 mr-1" /> Vignette
                          </Button>
                        )}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </TabsContent>

            {/* DXF */}
            <TabsContent value="dxf" className="space-y-3">
              {dxf ? (
                <>
                  <Card>
                    <CardHeader>
                      <CardTitle className="text-base flex items-center gap-2">
                        <FileText className="w-4 h-4 text-emerald-600" /> {dxf.fileName}
                        {dxf.valid ? (
                          <Badge className="bg-emerald-100 text-emerald-700 hover:bg-emerald-100"><CheckCircle2 className="w-3 h-3 mr-1" /> Valide</Badge>
                        ) : (
                          <Badge variant="destructive"><XCircle className="w-3 h-3 mr-1" /> Invalide</Badge>
                        )}
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">
                        <Info icon={Ruler} label="Taille" value={formatBytes(dxf.fileSize)} small />
                        <Info icon={Layers} label="Système" value={dxf.coordSystem?.split(' ')[0]} small />
                        <Info icon={Layers} label="Couches" value={`${dxfLayers.length}/4`} small />
                        <Info icon={Calendar} label="Importé le" value={formatDate(dxf.createdAt)} small />
                      </div>
                      <div>
                        <div className="text-xs font-medium text-slate-500 mb-1.5 uppercase">Couches détectées</div>
                        <div className="flex flex-wrap gap-1.5">
                          {dxfLayers.map((l: string) => (
                            <Badge key={l} variant="outline" className="bg-emerald-50 text-emerald-700">{l}</Badge>
                          ))}
                        </div>
                      </div>
                      {dxfErrors.length > 0 && (
                        <div className="bg-red-50 border border-red-200 rounded-lg p-3">
                          <div className="flex items-center gap-2 text-sm font-medium text-red-700 mb-1">
                            <AlertTriangle className="w-4 h-4" /> Erreurs détectées
                          </div>
                          <ul className="text-xs text-red-600 list-disc list-inside space-y-0.5">
                            {dxfErrors.map((e: string, i: number) => <li key={i}>{e}</li>)}
                          </ul>
                        </div>
                      )}
                    </CardContent>
                  </Card>

                  <Card>
                    <CardHeader><CardTitle className="text-base flex items-center gap-2"><MapIcon className="w-4 h-4 text-emerald-600" /> Prévisualisation de la géométrie</CardTitle></CardHeader>
                    <CardContent>
                      {dxf.geometry && <DxfMap geometry={dxf.geometry} />}
                    </CardContent>
                  </Card>
                </>
              ) : (
                <div className="text-center py-12 text-slate-400">
                  <FileText className="w-10 h-10 mx-auto mb-2 text-slate-300" />
                  Aucun fichier DXF importé
                </div>
              )}
            </TabsContent>

            {/* Vignettes */}
            <TabsContent value="vignettes" className="space-y-3">
              {vignettes.length === 0 ? (
                <div className="text-center py-12 text-slate-400">
                  <Stamp className="w-10 h-10 mx-auto mb-2 text-slate-300" />
                  Aucune vignette générée pour ce dossier
                </div>
              ) : (
                vignettes.map((v) => (
                  <Card key={v.id} className="overflow-hidden">
                    <CardContent className="p-0">
                      <div className="flex flex-col sm:flex-row">
                        {v.qrCodeDataUrl && (
                          <div className="bg-white p-4 flex items-center justify-center border-b sm:border-b-0 sm:border-r">
                            <img src={v.qrCodeDataUrl} alt="QR Code" className="w-32 h-32" />
                          </div>
                        )}
                        <div className="flex-1 p-4">
                          <div className="flex items-center justify-between mb-2">
                            <div className="flex items-center gap-2">
                              <ShieldCheck className="w-5 h-5 text-emerald-600" />
                              <span className="font-mono font-bold text-emerald-700">{v.identifiant}</span>
                            </div>
                            <Badge className="bg-emerald-100 text-emerald-700 hover:bg-emerald-100">Active</Badge>
                          </div>
                          <div className="grid grid-cols-2 gap-2 text-sm">
                            <div><span className="text-slate-500">Dossier:</span> <span className="font-medium">{v.numeroDossier}</span></div>
                            <div><span className="text-slate-500">Agrément:</span> <span className="font-medium">{v.numeroAgrement}</span></div>
                            <div><span className="text-slate-500">Date:</span> <span className="font-medium">{formatDate(v.dateGeneration, true)}</span></div>
                            <div><span className="text-slate-500">Signature:</span> <span className="font-mono text-xs">{v.signature}</span></div>
                            <div className="col-span-2"><span className="text-slate-500">Document:</span> <span className="font-medium">{v.document?.nom}</span></div>
                          </div>
                          <Button size="sm" variant="outline" className="mt-3" onClick={() => setView('verification-vignette')}>
                            <ShieldCheck className="w-3 h-3 mr-1" /> Vérifier l'authenticité
                          </Button>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))
              )}
            </TabsContent>

            {/* Historique */}
            <TabsContent value="historique">
              <StatusHistory history={dossier.statusHistory} />
            </TabsContent>
          </Tabs>
        </div>

        {/* Sidebar actions */}
        <div className="space-y-4">
          <Card>
            <CardHeader><CardTitle className="text-base">Statut & Actions</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              <div className="flex flex-col gap-2">
                <div className="text-xs text-slate-500">Statut actuel</div>
                <StatusBadge statut={dossier.statut} />
              </div>

              <StatusTimeline statut={dossier.statut} />

              {/* Actions selon le rôle */}
              <div className="pt-3 border-t space-y-2">
                {isClient && dossier.statut === 'BROUILLON' && (
                  <Button className="w-full bg-emerald-600 hover:bg-emerald-700" onClick={() => doAction('SOUMETTRE')} disabled={actionLoading}>
                    <Send className="w-4 h-4 mr-2" /> Soumettre au géomètre
                  </Button>
                )}

                {canControl && dossier.statut === 'SOUMIS' && (
                  <Button className="w-full bg-blue-600 hover:bg-blue-700" onClick={() => doAction('OUVRIR_CONTROLE')} disabled={actionLoading}>
                    Ouvrir pour contrôle
                  </Button>
                )}

                {canControl && dossier.statut === 'EN_CONTROLE' && (
                  <>
                    <Button className="w-full bg-emerald-600 hover:bg-emerald-700" onClick={() => doAction('VALIDER')} disabled={actionLoading}>
                      <CheckCircle2 className="w-4 h-4 mr-2" /> Accepter le dossier
                    </Button>
                    <Textarea value={commentaire} onChange={(e) => setCommentaire(e.target.value)} placeholder="Commentaire pour la correction..." className="text-sm" rows={3} />
                    <Button className="w-full bg-orange-600 hover:bg-orange-700" onClick={() => doAction('DEMANDER_CORRECTION', { commentaire })} disabled={actionLoading || !commentaire}>
                      <AlertTriangle className="w-4 h-4 mr-2" /> Demander correction
                    </Button>
                    <Textarea value={motifRefus} onChange={(e) => setMotifRefus(e.target.value)} placeholder="Motif du refus..." className="text-sm" rows={2} />
                    <Button variant="destructive" className="w-full" onClick={() => doAction('REFUSER', { motifRefus })} disabled={actionLoading || !motifRefus}>
                      <XCircle className="w-4 h-4 mr-2" /> Refuser
                    </Button>
                  </>
                )}

                {isGeometre && dossier.statut === 'VALIDE' && (
                  <>
                    <div className="text-xs text-slate-500">
                      Générez les vignettes sur les documents obligatoires avant le dépôt.
                    </div>
                    <div className="text-xs">
                      Documents avec vignette: {dossier.documents.filter((d: any) => d.vignetteGeneree).length}/{dossier.documents.length}
                    </div>
                    <Button className="w-full bg-teal-600 hover:bg-teal-700" onClick={() => doAction('MARQUER_PRET')} disabled={actionLoading || dossier.documents.filter((d: any) => d.vignetteGeneree).length === 0}>
                      <Stamp className="w-4 h-4 mr-2" /> Marquer prêt pour dépôt
                    </Button>
                  </>
                )}

                {isGeometre && dossier.statut === 'PRET_DEPOT' && (
                  <Button className="w-full bg-indigo-600 hover:bg-indigo-700" onClick={() => doAction('DEPOSER_CADASTRE')} disabled={actionLoading}>
                    <Send className="w-4 h-4 mr-2" /> Déposer au Cadastre
                  </Button>
                )}

                {(canControl || isGeometre) && ['DEPOSE', 'EN_TRAITEMENT'].includes(dossier.statut) && (
                  <Button className="w-full bg-green-600 hover:bg-green-700" onClick={() => doAction('TRAITER')} disabled={actionLoading}>
                    <CheckCircle2 className="w-4 h-4 mr-2" /> Marquer comme traité
                  </Button>
                )}

                {['DEPOSE', 'EN_TRAITEMENT', 'TRAITE'].includes(dossier.statut) && dossier.parcelle && (
                  <Button variant="outline" className="w-full" onClick={() => setView('geoportal')}>
                    <MapPin className="w-4 h-4 mr-2" /> Voir sur le géoportail
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>

          {dossier.geometre && (
            <Card>
              <CardHeader><CardTitle className="text-base">Géomètre en charge</CardTitle></CardHeader>
              <CardContent className="space-y-2">
                <Info icon={User} label="Nom" value={dossier.geometre.user.name} small />
                <Info icon={Hash} label="N° agrément" value={dossier.geometre.numeroAgrement} small />
                <Info icon={Building} label="Cabinet" value={dossier.geometre.cabinet} small />
                <Info icon={FileText} label="Téléphone" value={dossier.geometre.user.phone} small />
                <Info icon={MapPin} label="Zone" value={dossier.geometre.zoneIntervention} small />
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  )
}

function Info({ icon: Icon, label, value, small, className }: { icon: any; label: string; value?: string | null; small?: boolean; className?: string }) {
  return (
    <div className={className}>
      <div className={cn('flex items-center gap-1.5 text-slate-500 mb-0.5', small ? 'text-xs' : 'text-sm')}>
        <Icon className="w-3.5 h-3.5" /> {label}
      </div>
      <div className={cn('text-slate-900 font-medium', small ? 'text-sm' : 'text-sm')}>{value || '-'}</div>
    </div>
  )
}

function StatusHistory({ history }: { history: any[] }) {
  if (!history?.length) return <div className="text-center py-8 text-slate-400">Aucun historique</div>
  return (
    <Card>
      <CardContent className="p-0">
        <div className="divide-y">
          {history.map((h, i) => (
            <div key={h.id} className="p-4 flex gap-3">
              <div className="flex flex-col items-center">
                <div className={cn('w-2.5 h-2.5 rounded-full', i === 0 ? 'bg-emerald-500' : 'bg-slate-300')} />
                {i < history.length - 1 && <div className="w-0.5 flex-1 bg-slate-200 my-1" />}
              </div>
              <div className="flex-1 pb-2">
                <div className="flex items-center gap-2 flex-wrap">
                  {h.nouveauStatut && <StatusBadge statut={h.nouveauStatut} />}
                  {h.ancienStatut && <span className="text-xs text-slate-400">depuis {STATUTS[h.ancienStatut as keyof typeof STATUTS]?.label || h.ancienStatut}</span>}
                </div>
                <div className="text-sm text-slate-700 mt-1">{h.commentaire}</div>
                <div className="text-xs text-slate-400 mt-1">{formatDate(h.createdAt, true)}</div>
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  )
}
