'use client'

import { useState, useEffect } from 'react'
import { useAppStore } from '@/lib/store'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Badge } from '@/components/ui/badge'
import { useToast } from '@/hooks/use-toast'
import {
  ArrowLeft, ArrowRight, Check, Upload, FileText, MapPin, User, FileCheck, Send, Loader2,
  Building2, Map as MapIcon, CheckCircle2, AlertCircle, Layers, AlertTriangle, XCircle,
  FileUp, Info, RefreshCw, Eye,
} from 'lucide-react'
import { cn } from '@/lib/utils'

const STEPS = [
  { id: 0, label: 'Géomètre', icon: Building2 },
  { id: 1, label: 'Client', icon: User },
  { id: 2, label: 'Dossier', icon: FileText },
  { id: 3, label: 'Documents', icon: FileCheck },
  { id: 4, label: 'DXF', icon: MapIcon },
  { id: 5, label: 'Récapitulatif', icon: Check },
]

export function DossierWizard() {
  const { user, setView } = useAppStore()
  const { toast } = useToast()
  const [step, setStep] = useState(0)
  const [geometres, setGeometres] = useState<any[]>([])
  const [operations, setOperations] = useState<any[]>([])
  const [docTypes, setDocTypes] = useState<any[]>([])
  const [submitting, setSubmitting] = useState(false)

  const [form, setForm] = useState<any>({
    geometreId: '',
    clientName: user?.name || '',
    clientNif: user?.client?.nif || '',
    clientPhone: user?.phone || '',
    clientAddress: user?.client?.address || '',
    clientEmail: user?.email || '',
    operationTypeId: '',
    referenceParcelle: '',
    commune: '',
    prefecture: 'Golfe',
    canton: '',
    quartier: '',
    superficie: '',
    description: '',
  })
  const [documents, setDocuments] = useState<any[]>([])
  const [dxfFile, setDxfFile] = useState<any>(null)
  const [dxfValidation, setDxfValidation] = useState<any>(null)

  useEffect(() => {
    Promise.all([
      fetch('/api/geometres').then((r) => r.json()),
      fetch('/api/operations').then((r) => r.json()),
    ]).then(([g, o]) => {
      setGeometres(g.geometres || [])
      setOperations((o.operations || []).filter((op: any) => op.active))
      setDocTypes(o.documents || [])
    })
  }, [])

  function next() { setStep((s) => Math.min(s + 1, STEPS.length - 1)) }
  function prev() { setStep((s) => Math.max(s - 1, 0)) }

  function toggleDocument(docType: any) {
    const exists = documents.find((d) => d.documentTypeId === docType.id)
    if (exists) {
      setDocuments(documents.filter((d) => d.documentTypeId !== docType.id))
    } else {
      setDocuments([...documents, {
        documentTypeId: docType.id,
        nom: `${docType.libelle}`,
        fileName: `${docType.code.toLowerCase()}_${Date.now()}.pdf`,
        fileSize: 50000 + Math.floor(Math.random() * 500000),
        mimeType: 'application/pdf',
        url: `/uploads/${docType.code.toLowerCase()}_${Date.now()}.pdf`,
        docType,
      }])
    }
  }

  function removeDocument(docTypeId: string) {
    setDocuments(documents.filter((d) => d.documentTypeId !== docTypeId))
  }

  async function handleDxfUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    setDxfFile(file)
    setDxfValidation({ loading: true, valid: false, errors: [], warnings: [], coordSystem: '', layers: [], vertexCount: 0, areaM2: null, center: null })

    // Envoyer le contenu au serveur pour validation réelle
    try {
      const text = await file.text()
      // Validation côté serveur (API DXF)
      const res = await fetch('/api/dxf/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content: text.slice(0, 500000), fileName: file.name, fileSize: file.size }),
      })
      const data = await res.json()
      setDxfValidation({
        loading: false,
        valid: data.valid,
        errors: data.errors || [],
        warnings: data.warnings || [],
        coordSystem: data.coordinateSystem || '',
        layers: data.layers || [],
        vertexCount: data.vertexCount || 0,
        areaM2: data.areaM2 || null,
        center: data.centerLat && data.centerLng ? { lat: data.centerLat, lng: data.centerLng } : null,
      })
    } catch {
      setDxfValidation({ loading: false, valid: false, errors: ['Erreur lors de la validation du fichier'], warnings: [], coordSystem: '', layers: [], vertexCount: 0, areaM2: null, center: null })
    }
  }

  function clearDxf() {
    setDxfFile(null)
    setDxfValidation(null)
  }

  async function submit(finalSubmit = false) {
    if (!form.geometreId || !form.operationTypeId || !form.commune || !form.clientName) {
      toast({ title: 'Champs manquants', description: 'Veuillez compléter le formulaire', variant: 'destructive' })
      return
    }
    setSubmitting(true)
    try {
      // 1. Créer le dossier
      const res = await fetch('/api/dossiers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error)
      const dossierId = data.dossier.id

      // 2. Ajouter les documents
      for (const doc of documents) {
        await fetch(`/api/dossiers/${dossierId}/documents`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(doc),
        })
      }

      // 3. Importer le DXF (envoyer le contenu complet pour parsing UTM 32631)
      if (dxfFile) {
        const text = await dxfFile.text()
        const dxfRes = await fetch(`/api/dossiers/${dossierId}/dxf`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            fileName: dxfFile.name,
            fileSize: dxfFile.size,
            content: text,
          }),
        })
        const dxfData = await dxfRes.json()
        if (!dxfRes.ok || !dxfData.dxf?.valid) {
          toast({
            title: 'DXF non conforme',
            description: dxfData.dxf?.errors?.join(', ') || 'Le fichier DXF n\'est pas en UTM 32631',
            variant: 'destructive',
          })
        }
      }

      // 4. Soumettre si demandé
      if (finalSubmit) {
        await fetch(`/api/dossiers/${dossierId}/status`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'SOUMETTRE' }),
        })
        toast({ title: 'Dossier soumis', description: 'Le géomètre a été notifié.' })
      } else {
        toast({ title: 'Brouillon enregistré', description: `Dossier ${data.dossier.numero} créé` })
      }
      setView('dossiers')
    } catch (e: any) {
      toast({ title: 'Erreur', description: e.message, variant: 'destructive' })
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="space-y-4 max-w-4xl mx-auto">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" onClick={() => setView('dossiers')}><ArrowLeft className="w-5 h-5" /></Button>
        <div>
          <h2 className="text-xl font-bold">Nouveau dossier parcellaire</h2>
          <p className="text-sm text-slate-500">Suivez les étapes pour créer et transmettre votre dossier</p>
        </div>
      </div>

      {/* Stepper */}
      <div className="flex items-center justify-between bg-white border border-slate-200 rounded-lg p-3 overflow-x-auto">
        {STEPS.map((s, i) => (
          <div key={s.id} className="flex items-center flex-1 min-w-0">
            <div className={cn(
              'flex items-center gap-2 px-2 py-1.5 rounded-lg transition',
              i === step ? 'bg-emerald-50 text-emerald-700' : i < step ? 'text-emerald-600' : 'text-slate-400'
            )}>
              <div className={cn(
                'w-7 h-7 rounded-full flex items-center justify-center text-xs font-semibold shrink-0',
                i === step ? 'bg-emerald-600 text-white' : i < step ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-400'
              )}>
                {i < step ? <Check className="w-4 h-4" /> : i + 1}
              </div>
              <span className="text-xs font-medium hidden sm:inline truncate">{s.label}</span>
            </div>
            {i < STEPS.length - 1 && <div className={cn('flex-1 h-0.5 mx-1', i < step ? 'bg-emerald-300' : 'bg-slate-200')} />}
          </div>
        ))}
      </div>

      <Card>
        <CardContent className="p-6">
          {/* Étape 0 : Choix du géomètre */}
          {step === 0 && (
            <div className="space-y-4">
              <div>
                <h3 className="font-semibold text-lg mb-1">Choisissez un géomètre agréé</h3>
                <p className="text-sm text-slate-500">Sélectionnez le professionnel à qui transmettre votre dossier.</p>
              </div>
              <div className="grid gap-3">
                {geometres.filter((g) => g.statut === 'ACTIF').map((g) => (
                  <button
                    key={g.id}
                    onClick={() => setForm({ ...form, geometreId: g.id })}
                    className={cn(
                      'flex items-start gap-3 p-4 rounded-lg border-2 text-left transition',
                      form.geometreId === g.id ? 'border-emerald-500 bg-emerald-50' : 'border-slate-200 hover:border-slate-300'
                    )}
                  >
                    <div className="w-10 h-10 bg-gradient-to-br from-emerald-500 to-teal-600 rounded-lg flex items-center justify-center text-white shrink-0">
                      <Building2 className="w-5 h-5" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-semibold">{g.user.name}</span>
                        <Badge variant="outline" className="text-[10px]">{g.numeroAgrement}</Badge>
                        <Badge className="bg-emerald-100 text-emerald-700 hover:bg-emerald-100 text-[10px]">Actif</Badge>
                      </div>
                      <div className="text-sm text-slate-600 mt-0.5">{g.cabinet}</div>
                      <div className="text-xs text-slate-500 mt-1 flex items-center gap-3">
                        <span className="flex items-center gap-1"><MapPin className="w-3 h-3" /> {g.zoneIntervention}</span>
                        <span>{g.specialite}</span>
                      </div>
                      <div className="text-xs text-slate-400 mt-1">{g._count?.dossiers} dossiers • {g._count?.parcelles} parcelles traitées</div>
                    </div>
                    {form.geometreId === g.id && <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Étape 1 : Infos client */}
          {step === 1 && (
            <div className="space-y-4">
              <div>
                <h3 className="font-semibold text-lg mb-1">Vos informations</h3>
                <p className="text-sm text-slate-500">Vérifiez vos informations de client.</p>
              </div>
              <div className="grid sm:grid-cols-2 gap-4">
                <Field label="Nom complet *"><Input value={form.clientName} onChange={(e) => setForm({ ...form, clientName: e.target.value })} /></Field>
                <Field label="NIF"><Input value={form.clientNif} onChange={(e) => setForm({ ...form, clientNif: e.target.value })} placeholder="NIF-XXXXXXXX" /></Field>
                <Field label="Téléphone"><Input value={form.clientPhone} onChange={(e) => setForm({ ...form, clientPhone: e.target.value })} placeholder="+228 ..." /></Field>
                <Field label="Email"><Input value={form.clientEmail} onChange={(e) => setForm({ ...form, clientEmail: e.target.value })} /></Field>
                <Field label="Adresse" className="sm:col-span-2"><Input value={form.clientAddress} onChange={(e) => setForm({ ...form, clientAddress: e.target.value })} /></Field>
              </div>
            </div>
          )}

          {/* Étape 2 : Infos dossier */}
          {step === 2 && (
            <div className="space-y-4">
              <div>
                <h3 className="font-semibold text-lg mb-1">Informations du dossier</h3>
                <p className="text-sm text-slate-500">Renseignez les détails de l'opération parcellaire.</p>
              </div>
              <div className="grid sm:grid-cols-2 gap-4">
                <Field label="Type d'opération *">
                  <Select value={form.operationTypeId} onValueChange={(v) => setForm({ ...form, operationTypeId: v })}>
                    <SelectTrigger><SelectValue placeholder="Sélectionner" /></SelectTrigger>
                    <SelectContent>
                      {operations.map((op) => <SelectItem key={op.id} value={op.id}>{op.libelle}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </Field>
                <Field label="Référence parcelle"><Input value={form.referenceParcelle} onChange={(e) => setForm({ ...form, referenceParcelle: e.target.value })} placeholder="P-XXXXX" /></Field>
                <Field label="Commune *"><Input value={form.commune} onChange={(e) => setForm({ ...form, commune: e.target.value })} placeholder="Lomé" /></Field>
                <Field label="Préfecture"><Input value={form.prefecture} onChange={(e) => setForm({ ...form, prefecture: e.target.value })} /></Field>
                <Field label="Canton"><Input value={form.canton} onChange={(e) => setForm({ ...form, canton: e.target.value })} /></Field>
                <Field label="Quartier / Village"><Input value={form.quartier} onChange={(e) => setForm({ ...form, quartier: e.target.value })} /></Field>
                <Field label="Superficie (m²)"><Input type="number" value={form.superficie} onChange={(e) => setForm({ ...form, superficie: e.target.value })} /></Field>
              </div>
              <Field label="Description">
                <Textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} rows={3} placeholder="Précisez les détails de l'opération..." />
              </Field>
            </div>
          )}

          {/* Étape 3 : Documents */}
          {step === 3 && (
            <div className="space-y-4">
              <div>
                <h3 className="font-semibold text-lg mb-1">Pièces justificatives</h3>
                <p className="text-sm text-slate-500">Sélectionnez les pièces à fournir pour votre dossier. Les pièces obligatoires sont marquées d'une étoile.</p>
              </div>

              {/* Pièces obligatoires */}
              <div>
                <div className="flex items-center gap-2 mb-2">
                  <AlertTriangle className="w-4 h-4 text-amber-500" />
                  <span className="text-sm font-semibold text-amber-700">Pièces obligatoires</span>
                </div>
                <div className="grid gap-2 sm:grid-cols-2">
                  {docTypes.filter((dt: any) => dt.obligatoire).map((dt: any) => {
                    const selected = documents.some((d) => d.documentTypeId === dt.id)
                    return (
                      <button
                        key={dt.id}
                        onClick={() => toggleDocument(dt)}
                        className={cn(
                          'flex items-center gap-3 p-3 rounded-lg border-2 text-left transition',
                          selected
                            ? 'border-emerald-500 bg-emerald-50'
                            : 'border-slate-200 hover:border-amber-300 hover:bg-amber-50/50'
                        )}
                      >
                        <div className={cn(
                          'w-9 h-9 rounded-lg flex items-center justify-center shrink-0',
                          selected ? 'bg-emerald-500 text-white' : 'bg-amber-100 text-amber-600'
                        )}>
                          {selected ? <Check className="w-4 h-4" /> : <span className="text-xs font-bold">*</span>}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="font-medium text-sm">{dt.libelle}</div>
                          <div className="text-xs text-slate-500 truncate">{dt.description || dt.code}</div>
                        </div>
                        {selected && <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />}
                      </button>
                    )
                  })}
                </div>
              </div>

              {/* Pièces facultatives */}
              <div>
                <div className="flex items-center gap-2 mb-2">
                  <FileText className="w-4 h-4 text-slate-400" />
                  <span className="text-sm font-semibold text-slate-600">Pièces facultatives</span>
                  <span className="text-xs text-slate-400">(selon le type d'opération)</span>
                </div>
                <div className="grid gap-2 sm:grid-cols-2">
                  {docTypes.filter((dt: any) => !dt.obligatoire).map((dt: any) => {
                    const selected = documents.some((d) => d.documentTypeId === dt.id)
                    return (
                      <button
                        key={dt.id}
                        onClick={() => toggleDocument(dt)}
                        className={cn(
                          'flex items-center gap-3 p-3 rounded-lg border text-left transition',
                          selected
                            ? 'border-emerald-500 bg-emerald-50'
                            : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50'
                        )}
                      >
                        <div className={cn(
                          'w-9 h-9 rounded-lg flex items-center justify-center shrink-0',
                          selected ? 'bg-emerald-500 text-white' : 'bg-slate-100 text-slate-500'
                        )}>
                          {selected ? <Check className="w-4 h-4" /> : <Upload className="w-4 h-4" />}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="font-medium text-sm">{dt.libelle}</div>
                          <div className="text-xs text-slate-500 truncate">{dt.description || dt.code}</div>
                        </div>
                        {selected && <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />}
                      </button>
                    )
                  })}
                </div>
              </div>

              {/* Résumé des pièces sélectionnées */}
              {documents.length > 0 && (
                <div className="space-y-2">
                  <div className="text-sm font-medium text-slate-700">
                    Pièces sélectionnées ({documents.length})
                    <span className="ml-2 text-xs text-slate-400">
                      {docTypes.filter((d: any) => d.obligatoire).length > 0 && (
                        <>
                          — {documents.filter((d) => d.docType?.obligatoire).length}/{docTypes.filter((d: any) => d.obligatoire).length} obligatoires
                        </>
                      )}
                    </span>
                  </div>
                  <div className="grid gap-1.5">
                    {documents.map((d) => (
                      <div key={d.documentTypeId} className="flex items-center gap-2 p-2 rounded-lg bg-slate-50 border border-slate-200">
                        {d.docType?.obligatoire
                          ? <AlertTriangle className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                          : <FileCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                        }
                        <span className="text-sm flex-1">{d.nom}</span>
                        <Button size="sm" variant="ghost" className="text-slate-400 hover:text-red-500 h-7" onClick={() => removeDocument(d.documentTypeId)}>
                          <XCircle className="w-4 h-4" />
                        </Button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Étape 4 : DXF */}
          {step === 4 && (
            <div className="space-y-4">
              <div>
                <h3 className="font-semibold text-lg mb-1">Import du fichier DXF</h3>
                <p className="text-sm text-slate-500">Importez le plan parcellaire au format DXF. Le fichier doit être en <strong>UTM 32631</strong> (WGS 84 / UTM zone 31N).</p>
              </div>

              {/* Zone d'upload */}
              {!dxfFile ? (
                <label className="block">
                  <div className="border-2 border-dashed border-slate-300 rounded-lg p-8 text-center cursor-pointer hover:border-emerald-400 hover:bg-emerald-50/50 transition">
                    <FileUp className="w-10 h-10 text-slate-400 mx-auto mb-2" />
                    <div className="font-medium text-slate-700">Cliquez pour sélectionner un fichier .dxf</div>
                    <div className="text-xs text-slate-500 mt-1">Taille maximale : 50 Mo</div>
                  </div>
                  <input type="file" accept=".dxf" className="hidden" onChange={handleDxfUpload} />
                </label>
              ) : (
                <div className="space-y-3">
                  {/* Fichier uploadé */}
                  <div className={cn(
                    'flex items-center gap-3 p-4 rounded-lg border-2',
                    dxfValidation?.valid ? 'border-emerald-400 bg-emerald-50' : dxfValidation?.loading ? 'border-sky-400 bg-sky-50' : 'border-red-400 bg-red-50'
                  )}>
                    {dxfValidation?.loading ? (
                      <Loader2 className="w-8 h-8 text-sky-600 animate-spin shrink-0" />
                    ) : dxfValidation?.valid ? (
                      <CheckCircle2 className="w-8 h-8 text-emerald-600 shrink-0" />
                    ) : (
                      <XCircle className="w-8 h-8 text-red-600 shrink-0" />
                    )}
                    <div className="flex-1 min-w-0">
                      <div className="font-medium text-slate-900">{dxfFile.name}</div>
                      <div className="text-xs text-slate-500">{(dxfFile.size / 1024).toFixed(1)} Ko</div>
                    </div>
                    <Button size="sm" variant="ghost" className="text-slate-400 hover:text-red-500" onClick={clearDxf}>
                      <RefreshCw className="w-4 h-4" />
                    </Button>
                  </div>

                  {/* Résultats de la validation */}
                  {dxfValidation && !dxfValidation.loading && (
                    <div className="space-y-3">
                      {/* Système de coordonnées */}
                      <div className={cn(
                        'flex items-center gap-3 p-3 rounded-lg border',
                        dxfValidation.utmValid ? 'border-emerald-200 bg-emerald-50' : 'border-red-200 bg-red-50'
                      )}>
                        {dxfValidation.utmValid
                          ? <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                          : <XCircle className="w-5 h-5 text-red-600" />
                        }
                        <div>
                          <div className="text-sm font-medium">{dxfValidation.coordSystem || 'Système non détecté'}</div>
                          <div className="text-xs text-slate-500">
                            {dxfValidation.utmValid
                              ? 'Coordonnées valides en UTM Zone 31N'
                              : 'Le fichier doit être en UTM 32631 (X: 100 000 - 1 000 000, Y: 0 - 1 500 000)'
                            }
                          </div>
                        </div>
                      </div>

                      {/* Infos extraites */}
                      {dxfValidation.valid && (
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                          <div className="bg-white rounded-lg border border-slate-200 p-3 text-center">
                            <div className="text-xs text-slate-500">Sommets</div>
                            <div className="text-lg font-bold text-emerald-700">{dxfValidation.vertexCount}</div>
                          </div>
                          <div className="bg-white rounded-lg border border-slate-200 p-3 text-center">
                            <div className="text-xs text-slate-500">Superficie</div>
                            <div className="text-lg font-bold text-emerald-700">{dxfValidation.areaM2 ? `${Math.round(dxfValidation.areaM2)} m²` : '-'}</div>
                          </div>
                          <div className="bg-white rounded-lg border border-slate-200 p-3 text-center">
                            <div className="text-xs text-slate-500">Couches</div>
                            <div className="text-lg font-bold text-emerald-700">{dxfValidation.layers.length}</div>
                          </div>
                          <div className="bg-white rounded-lg border border-slate-200 p-3 text-center">
                            <div className="text-xs text-slate-500">Centre</div>
                            <div className="text-sm font-bold text-emerald-700">
                              {dxfValidation.center
                                ? `${dxfValidation.center.lat.toFixed(4)}, ${dxfValidation.center.lng.toFixed(4)}`
                                : '-'
                              }
                            </div>
                          </div>
                        </div>
                      )}

                      {/* Couches détectées */}
                      {dxfValidation.layers.length > 0 && (
                        <div className="bg-white rounded-lg border border-slate-200 p-3">
                          <div className="text-xs font-medium text-slate-500 mb-1.5">Couches DXF détectées</div>
                          <div className="flex flex-wrap gap-1.5">
                            {dxfValidation.layers.map((l: string) => (
                              <Badge key={l} variant="outline" className="text-xs font-mono">{l}</Badge>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Erreurs */}
                      {dxfValidation.errors.length > 0 && (
                        <div className="bg-red-50 border border-red-200 rounded-lg p-3">
                          <div className="flex items-center gap-2 text-sm font-medium text-red-700 mb-1.5">
                            <AlertCircle className="w-4 h-4" /> Erreurs détectées
                          </div>
                          <ul className="text-xs text-red-600 space-y-1 list-disc list-inside">
                            {dxfValidation.errors.map((err: string, i: number) => <li key={i}>{err}</li>)}
                          </ul>
                        </div>
                      )}

                      {/* Avertissements */}
                      {dxfValidation.warnings.length > 0 && (
                        <div className="bg-amber-50 border border-amber-200 rounded-lg p-3">
                          <div className="flex items-center gap-2 text-sm font-medium text-amber-700 mb-1.5">
                            <AlertTriangle className="w-4 h-4" /> Avertissements
                          </div>
                          <ul className="text-xs text-amber-600 space-y-1 list-disc list-inside">
                            {dxfValidation.warnings.map((w: string, i: number) => <li key={i}>{w}</li>)}
                          </ul>
                        </div>
                      )}

                      {/* Info parcelle auto-créée */}
                      {dxfValidation.valid && (
                        <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-3 flex gap-2">
                          <Info className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                          <div className="text-xs text-emerald-700">
                            La géométrie du DXF sera automatiquement injectée dans la parcelle et sera visible sur le géoportail après validation par le géomètre.
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Re-upload */}
                  <label className="block">
                    <div className="border border-dashed border-slate-300 rounded-lg p-3 text-center cursor-pointer hover:border-emerald-400 hover:bg-slate-50 transition">
                      <div className="text-xs text-slate-500">Cliquer pour remplacer le fichier DXF</div>
                    </div>
                    <input type="file" accept=".dxf" className="hidden" onChange={handleDxfUpload} />
                  </label>
                </div>
              )}

              {/* Rappel des exigences */}
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
                <div className="flex items-center gap-2 text-sm font-medium text-blue-700 mb-2">
                  <Layers className="w-4 h-4" /> Exigences du fichier DXF
                </div>
                <ul className="text-xs text-blue-600 space-y-1 list-disc list-inside">
                  <li>Format DXF (AutoCAD)</li>
                  <li>Coordonnées en <strong>UTM 32631</strong> (WGS 84 / UTM zone 31N)</li>
                  <li>Entités géométriques : LWPOLYLINE, POLYLINE ou LINE</li>
                  <li>Couches recommandées : PARCELLE, LIMITES, BORNES, TEXTE</li>
                  <li>Polygone fermé représentant la parcelle</li>
                </ul>
              </div>
            </div>
          )}

          {/* Étape 5 : Récapitulatif */}
          {step === 5 && (
            <div className="space-y-4">
              <div>
                <h3 className="font-semibold text-lg mb-1">Récapitulatif</h3>
                <p className="text-sm text-slate-500">Vérifiez les informations avant de soumettre.</p>
              </div>
              <div className="grid gap-3">
                <RecapItem icon={Building2} title="Géomètre" value={geometres.find((g) => g.id === form.geometreId)?.user.name} sub={geometres.find((g) => g.id === form.geometreId)?.numeroAgrement} />
                <RecapItem icon={User} title="Client" value={form.clientName} sub={`${form.clientNif || '-'} • ${form.clientPhone || '-'}`} />
                <RecapItem icon={FileText} title="Opération" value={operations.find((o) => o.id === form.operationTypeId)?.libelle} sub={`Parcelle: ${form.referenceParcelle || '-'} • ${form.superficie || '-'} m²`} />
                <RecapItem icon={MapPin} title="Localisation" value={`${form.commune}, ${form.quartier || '-'}`} sub={`${form.prefecture} • ${form.canton || '-'}`} />
                <RecapItem icon={FileCheck} title="Documents" value={`${documents.length} fichier(s)`} sub={documents.map((d) => d.nom).join(', ')} />
                <RecapItem icon={MapIcon} title="Fichier DXF" value={dxfFile?.name || 'Non importé'} sub={dxfFile ? `${(dxfFile.size / 1024).toFixed(1)} Ko` : ''} />
              </div>
              <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 flex gap-2">
                <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <div className="text-xs text-amber-700">
                  En soumettant, le dossier sera transmis au géomètre qui procédera au contrôle.
                  Vous pourrez suivre son évolution depuis votre tableau de bord.
                </div>
              </div>
            </div>
          )}

          {/* Navigation */}
          <div className="flex justify-between pt-4 border-t">
            <Button variant="outline" onClick={prev} disabled={step === 0}>
              <ArrowLeft className="w-4 h-4 mr-2" /> Précédent
            </Button>
            {step < STEPS.length - 1 ? (
              <Button onClick={next} className="bg-emerald-600 hover:bg-emerald-700">
                Suivant <ArrowRight className="w-4 h-4 ml-2" />
              </Button>
            ) : (
              <div className="flex gap-2">
                <Button variant="outline" onClick={() => submit(false)} disabled={submitting}>
                  {submitting ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : null} Enregistrer en brouillon
                </Button>
                <Button onClick={() => submit(true)} className="bg-emerald-600 hover:bg-emerald-700" disabled={submitting}>
                  {submitting ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Send className="w-4 h-4 mr-2" />}
                  Soumettre au géomètre
                </Button>
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

function Field({ label, children, className }: { label: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={cn('space-y-1.5', className)}>
      <Label className="text-sm font-medium">{label}</Label>
      {children}
    </div>
  )
}

function RecapItem({ icon: Icon, title, value, sub }: { icon: any; title: string; value?: string; sub?: string }) {
  return (
    <div className="flex items-start gap-3 p-3 rounded-lg bg-slate-50 border border-slate-200">
      <div className="w-9 h-9 bg-white rounded-lg flex items-center justify-center shrink-0 border border-slate-200">
        <Icon className="w-4 h-4 text-emerald-600" />
      </div>
      <div className="flex-1 min-w-0">
        <div className="text-xs text-slate-500 uppercase tracking-wide">{title}</div>
        <div className="font-medium text-slate-900">{value || '-'}</div>
        {sub && <div className="text-xs text-slate-500 truncate">{sub}</div>}
      </div>
    </div>
  )
}
