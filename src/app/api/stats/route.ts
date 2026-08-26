import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { cookies } from 'next/headers'

async function getSession() {
  const cookieStore = await cookies()
  const s = cookieStore.get('session')
  if (!s?.value) return null
  return db.user.findUnique({ where: { id: s.value }, include: { client: true, geometre: true } })
}

export async function GET(req: NextRequest) {
  try {
    const user = await getSession()
    if (!user) return NextResponse.json({ error: 'Non authentifié' }, { status: 401 })
    if (!['ADMIN', 'SUPER_ADMIN'].includes(user.role)) {
      return NextResponse.json({ error: 'Accès refusé' }, { status: 403 })
    }

    const { searchParams } = new URL(req.url)
    const filterGeometre = searchParams.get('geometreId')
    const filterStatut = searchParams.get('statut')
    const filterCommune = searchParams.get('commune')
    const filterOp = searchParams.get('operationTypeId')
    const period = searchParams.get('period') // MONTH | YEAR | ALL

    let where: any = {}
    if (filterGeometre) where.geometreId = filterGeometre
    if (filterStatut) where.statut = filterStatut
    if (filterCommune) where.commune = filterCommune
    if (filterOp) where.operationTypeId = filterOp
    if (period === 'MONTH') {
      const d = new Date()
      d.setMonth(d.getMonth() - 1)
      where.createdAt = { gte: d }
    } else if (period === 'YEAR') {
      const d = new Date()
      d.setFullYear(d.getFullYear() - 1)
      where.createdAt = { gte: d }
    }

    const dossiers = await db.dossier.findMany({
      where,
      include: { operationType: true, geometre: { include: { user: true } } },
    })

    // Statistiques générales
    const totalClients = await db.user.count({ where: { role: 'CLIENT' } })
    const totalGeometres = await db.geometre.count()
    const totalGeometresActifs = await db.geometre.count({ where: { statut: 'ACTIF' } })
    const totalDossiers = dossiers.length
    const totalPlansDeposes = dossiers.filter((d) => ['DEPOSE', 'EN_TRAITEMENT', 'TRAITE'].includes(d.statut)).length
    const dossiersEnAttente = dossiers.filter((d) => ['SOUMIS', 'EN_CONTROLE'].includes(d.statut)).length
    const dossiersEnCorrection = dossiers.filter((d) => d.statut === 'CORRECTION_DEMANDEE').length
    const dossiersValides = dossiers.filter((d) => ['VALIDE', 'PRET_DEPOT', 'DEPOSE', 'EN_TRAITEMENT', 'TRAITE'].includes(d.statut)).length
    const dossiersRefuses = dossiers.filter((d) => d.statut === 'REFUSE').length
    const dossiersTraites = dossiers.filter((d) => d.statut === 'TRAITE').length
    const totalVignettes = await db.vignette.count()

    // Répartition par statut
    const byStatut: Record<string, number> = {}
    dossiers.forEach((d) => { byStatut[d.statut] = (byStatut[d.statut] || 0) + 1 })

    // Répartition par type d'opération
    const byOperation: Record<string, number> = {}
    dossiers.forEach((d) => { byOperation[d.operationType.libelle] = (byOperation[d.operationType.libelle] || 0) + 1 })

    // Répartition par commune
    const byCommune: Record<string, number> = {}
    dossiers.forEach((d) => { byCommune[d.commune] = (byCommune[d.commune] || 0) + 1 })

    // Classement des géomètres
    const byGeometre: Record<string, { nom: string; agrément: string; cabinet: string; dossiers: number; depots: number; refuses: number; enCours: number }> = {}
    for (const d of dossiers) {
      if (!d.geometre) continue
      const key = d.geometre.id
      if (!byGeometre[key]) {
        byGeometre[key] = {
          nom: d.geometre.user.name,
          agrément: d.geometre.numeroAgrement,
          cabinet: d.geometre.cabinet || '-',
          dossiers: 0,
          depots: 0,
          refuses: 0,
          enCours: 0,
        }
      }
      byGeometre[key].dossiers++
      if (['DEPOSE', 'EN_TRAITEMENT', 'TRAITE'].includes(d.statut)) byGeometre[key].depots++
      if (d.statut === 'REFUSE') byGeometre[key].refuses++
      if (['SOUMIS', 'EN_CONTROLE', 'CORRECTION_DEMANDEE', 'VALIDE', 'PRET_DEPOT'].includes(d.statut)) byGeometre[key].enCours++
    }
    const geometresRanking = Object.values(byGeometre).sort((a, b) => b.depots - a.depots)

    // Évolution mensuelle des dépôts (12 derniers mois)
    const evolutionMensuelle: { mois: string; depots: number; dossiers: number }[] = []
    const now = new Date()
    for (let i = 11; i >= 0; i--) {
      const debut = new Date(now.getFullYear(), now.getMonth() - i, 1)
      const fin = new Date(now.getFullYear(), now.getMonth() - i + 1, 1)
      const docsMois = dossiers.filter((d) => d.createdAt >= debut && d.createdAt < fin)
      const depotsMois = docsMois.filter((d) => ['DEPOSE', 'EN_TRAITEMENT', 'TRAITE'].includes(d.statut))
      evolutionMensuelle.push({
        mois: debut.toLocaleDateString('fr-FR', { month: 'short' }),
        dossiers: docsMois.length,
        depots: depotsMois.length,
      })
    }

    return NextResponse.json({
      stats: {
        totalClients,
        totalGeometres,
        totalGeometresActifs,
        totalDossiers,
        totalPlansDeposes,
        totalVignettes,
        dossiersEnAttente,
        dossiersEnCorrection,
        dossiersValides,
        dossiersRefuses,
        dossiersTraites,
      },
      charts: {
        byStatut,
        byOperation,
        byCommune,
        geometresRanking,
        evolutionMensuelle,
      },
    })
  } catch (e: any) {
    console.error('Stats admin error:', e)
    return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 })
  }
}
