'use client'

import { useEffect, useState } from 'react'
import { useAppStore } from '@/lib/store'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Badge } from '@/components/ui/badge'
import { StatusBadge } from './StatusBadge'
import { useToast } from '@/hooks/use-toast'
import { STATUTS, formatDate, formatBytes } from '@/lib/constants'
import { Search, FolderOpen, FileText, Eye, Plus, Filter, Inbox, Loader2 } from 'lucide-react'
import { cn } from '@/lib/utils'

export function DossierList() {
  const { user, openDossier, setView } = useAppStore()
  const { toast } = useToast()
  const [dossiers, setDossiers] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [statut, setStatut] = useState('all')

  useEffect(() => {
    load()
  }, [statut])

  async function load() {
    setLoading(true)
    try {
      const params = new URLSearchParams()
      if (statut !== 'all') params.set('statut', statut)
      if (search) params.set('search', search)
      const res = await fetch('/api/dossiers?' + params.toString())
      const data = await res.json()
      setDossiers(data.dossiers || [])
    } catch (e) {
      toast({ title: 'Erreur', description: 'Impossible de charger les dossiers', variant: 'destructive' })
    } finally {
      setLoading(false)
    }
  }

  const filtered = dossiers

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
        <div className="flex flex-col sm:flex-row gap-2 flex-1">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && load()}
              placeholder="Rechercher (numéro, client, NIF, commune...)"
              className="pl-9"
            />
          </div>
          <Select value={statut} onValueChange={setStatut}>
            <SelectTrigger className="w-full sm:w-52">
              <Filter className="w-4 h-4 mr-2" />
              <SelectValue placeholder="Tous les statuts" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Tous les statuts</SelectItem>
              {Object.entries(STATUTS).map(([k, v]) => (
                <SelectItem key={k} value={k}>{v.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button onClick={load} variant="secondary">Actualiser</Button>
        </div>
        {user?.role === 'CLIENT' && (
          <Button onClick={() => setView('nouveau-dossier')} className="bg-emerald-600 hover:bg-emerald-700 shrink-0">
            <Plus className="w-4 h-4 mr-2" /> Nouveau dossier
          </Button>
        )}
      </div>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <FolderOpen className="w-4 h-4 text-emerald-600" />
            {user?.role === 'CLIENT' ? 'Mes dossiers' : user?.role === 'GEOMETRE' ? 'Dossiers reçus' : 'Tous les dossiers'}
            <Badge variant="secondary" className="ml-auto">{filtered.length}</Badge>
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {loading ? (
            <div className="flex items-center justify-center py-16">
              <Loader2 className="w-6 h-6 animate-spin text-emerald-600" />
            </div>
          ) : filtered.length === 0 ? (
            <div className="text-center py-16 px-4">
              <Inbox className="w-10 h-10 text-slate-300 mx-auto mb-3" />
              <div className="text-slate-500 font-medium">Aucun dossier</div>
              <div className="text-sm text-slate-400 mt-1">Les dossiers apparaîtront ici une fois créés.</div>
            </div>
          ) : (
            <>
              {/* Desktop table */}
              <div className="hidden md:block overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-slate-50">
                      <TableHead className="w-32">Numéro</TableHead>
                      <TableHead>Client</TableHead>
                      <TableHead>Opération</TableHead>
                      <TableHead>Commune</TableHead>
                      <TableHead>Date soumission</TableHead>
                      <TableHead>Statut</TableHead>
                      <TableHead className="w-20">Docs</TableHead>
                      <TableHead className="w-16 text-right">Action</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filtered.map((d) => (
                      <TableRow key={d.id} className="hover:bg-slate-50 cursor-pointer" onClick={() => openDossier(d.id)}>
                        <TableCell className="font-mono text-xs font-semibold text-emerald-700">{d.numero}</TableCell>
                        <TableCell>
                          <div className="font-medium text-sm text-slate-900">{d.clientName}</div>
                          <div className="text-xs text-slate-500">{d.clientNif}</div>
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline" className="font-normal">{d.operationType?.libelle}</Badge>
                        </TableCell>
                        <TableCell className="text-sm">
                          <div>{d.commune}</div>
                          <div className="text-xs text-slate-500">{d.quartier}</div>
                        </TableCell>
                        <TableCell className="text-sm text-slate-600">{formatDate(d.dateSoumission || d.createdAt)}</TableCell>
                        <TableCell><StatusBadge statut={d.statut} /></TableCell>
                        <TableCell>
                          <div className="flex items-center gap-1 text-xs text-slate-500">
                            <FileText className="w-3 h-3" /> {d._count?.documents || 0}
                            {d._count?.vignettes > 0 && <Badge className="bg-emerald-100 text-emerald-700 hover:bg-emerald-100 text-[10px] h-4 px-1 ml-1">V{d._count.vignettes}</Badge>}
                          </div>
                        </TableCell>
                        <TableCell className="text-right">
                          <Button size="sm" variant="ghost" onClick={(e) => { e.stopPropagation(); openDossier(d.id) }}>
                            <Eye className="w-4 h-4" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              {/* Mobile cards */}
              <div className="md:hidden divide-y">
                {filtered.map((d) => (
                  <div key={d.id} className="p-4 hover:bg-slate-50" onClick={() => openDossier(d.id)}>
                    <div className="flex justify-between items-start gap-2 mb-2">
                      <div className="font-mono text-xs font-semibold text-emerald-700">{d.numero}</div>
                      <StatusBadge statut={d.statut} />
                    </div>
                    <div className="font-medium text-sm">{d.clientName}</div>
                    <div className="text-xs text-slate-500 mt-1">{d.operationType?.libelle} • {d.commune} • {d.quartier}</div>
                    <div className="text-xs text-slate-400 mt-2 flex items-center gap-3">
                      <span className="flex items-center gap-1"><FileText className="w-3 h-3" /> {d._count?.documents || 0} docs</span>
                      <span>{formatDate(d.dateSoumission || d.createdAt)}</span>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
