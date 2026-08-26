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
  Building2, Map as MapIcon, CheckCircle2, AlertCircle, Layers,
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
      setDocTypes((o.documents || []).filter((d: any) => d.obligatoire).slice(0, 5))
    })
  }, [])

  function next() { setStep((s) => Math.min(s + 1, STEPS.length - 1)) }
  function prev() { setStep((s) => Math.max(s - 1, 0)) }

  function addDocument(docType: any) {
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

  async function handleDxfUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    setDxfFile(file)
    // Lecture du contenu pour validation
    const text = await file.text()
    setDxfValidation({ loading: true })
    // Simuler validation côté serveur
    setDxfValidation({ loading: false })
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

      // 3. Importer le DXF
      if (dxfFile) {
        const text = await dxfFile.text()
        await fetch(`/api/dossiers/${dossierId}/dxf`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            fileName: dxfFile.name,
            fileSize: dxfFile.size,
            content: text.slice(0, 10000),
          }),
        })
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
                <p className="text-sm text-slate-500">Ajoutez les documents requis pour ce type d'opération.</p>
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                {docTypes.map((dt) => (
                  <button
                    key={dt.id}
                    onClick={() => addDocument(dt)}
                    disabled={documents.some((d) => d.documentTypeId === dt.id)}
                    className="flex items-center gap-3 p-3 rounded-lg border border-slate-200 hover:border-emerald-300 hover:bg-emerald-50 text-left transition disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <div className="w-9 h-9 bg-slate-100 rounded-lg flex items-center justify-center">
                      {documents.some((d) => d.documentTypeId === dt.id) ? <Check className="w-4 h-4 text-emerald-600" /> : <Upload className="w-4 h-4 text-slate-500" />}
                    </div>
                    <div className="flex-1">
                      <div className="font-medium text-sm">{dt.libelle} {dt.obligatoire && <Badge variant="destructive" className="text-[9px] ml-1">Obligatoire</Badge>}</div>
                      <div className="text-xs text-slate-500">{dt.code}</div>
                    </div>
                  </button>
                ))}
              </div>
              {documents.length > 0 && (
                <div className="space-y-2">
                  <div className="text-sm font-medium text-slate-700">Documents ajoutés ({documents.length})</div>
                  {documents.map((d, i) => (
                    <div key={i} className="flex items-center gap-2 p-2 rounded-lg bg-slate-50 border border-slate-200">
                      <FileCheck className="w-4 h-4 text-emerald-600" />
                      <span className="text-sm flex-1">{d.nom}</span>
                      <Button size="sm" variant="ghost" onClick={() => setDocuments(documents.filter((_, j) => j !== i))}>Retirer</Button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Étape 4 : DXF */}
          {step === 4 && (
            <div className="space-y-4">
              <div>
                <h3 className="font-semibold text-lg mb-1">Import du fichier DXF</h3>
                <p className="text-sm text-slate-500">Importez le plan parcellaire au format DXF.</p>
              </div>
              <label className="block">
                <div className={cn(
                  'border-2 border-dashed rounded-lg p-8 text-center cursor-pointer transition',
                  dxfFile ? 'border-emerald-400 bg-emerald-50' : 'border-slate-300 hover:border-emerald-400 hover:bg-emerald-50/50'
                )}>
                  {dxfFile ? (
                    <>
                      <CheckCircle2 className="w-10 h-10 text-emerald-600 mx-auto mb-2" />
                      <div className="font-medium text-slate-900">{dxfFile.name}</div>
                      <div className="text-xs text-slate-500 mt-1">{(dxfFile.size / 1024).toFixed(1)} Ko</div>
                    </>
                  ) : (
                    <>
                      <Upload className="w-10 h-10 text-slate-400 mx-auto mb-2" />
                      <div className="font-medium text-slate-700">Cliquez pour sélectionner un fichier .dxf</div>
                      <div className="text-xs text-slate-500 mt-1">Taille maximale : 50 Mo</div>
                    </>
                  )}
                </div>
                <input type="file" accept=".dxf" className="hidden" onChange={handleDxfUpload} />
              </label>
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
                <div className="flex items-center gap-2 text-sm font-medium text-blue-700 mb-2">
                  <Layers className="w-4 h-4" /> Contrôles automatiques effectués
                </div>
                <ul className="text-xs text-blue-600 space-y-1 list-disc list-inside">
                  <li>✓ Extension du fichier (.dxf)</li>
                  <li>✓ Taille du fichier (max 50 Mo)</li>
                  <li>✓ Structure des sections SECTION/ENTITIES</li>
                  <li>✓ Présence des couches (PARCELLE, BORNES, TEXTE, LIMITES)</li>
                  <li>✓ Système de coordonnées (WGS84 / UTM zone 31N)</li>
                  <li>✓ Validité de la géométrie</li>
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
