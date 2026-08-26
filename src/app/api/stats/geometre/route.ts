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
    if (!user.geometre) return NextResponse.json({ error: 'Profil géomètre requis' }, { status: 403 })

    const dossiers = await db.dossier.findMany({
      where: { geometreId: user.geometre.id },
      include: { operationType: true },
    })

    const totalRecus = dossiers.length
    const enAttente = dossiers.filter((d) => ['SOUMIS', 'EN_CONTROLE'].includes(d.statut)).length
    const aCorriger = dossiers.filter((d) => d.statut === 'CORRECTION_DEMANDEE').length
    const valides = dossiers.filter((d) => ['VALIDE', 'PRET_DEPOT'].includes(d.statut)).length
    const plansDeposes = dossiers.filter((d) => ['DEPOSE', 'EN_TRAITEMENT', 'TRAITE'].includes(d.statut)).length
    const plansRefuses = dossiers.filter((d) => d.statut === 'REFUSE').length
    const totalVignettes = await db.vignette.count({ where: { geometreId: user.geometre.id } })

    const now = new Date()
    const debutMois = new Date(now.getFullYear(), now.getMonth(), 1)
    const debutAnnee = new Date(now.getFullYear(), 0, 1)
    const depotsCeMois = dossiers.filter((d) => d.dateDepot && d.dateDepot >= debutMois).length
    const depotsCetteAnnee = dossiers.filter((d) => d.dateDepot && d.dateDepot >= debutAnnee).length

    const evolution: { mois: string; dossiers: number; depots: number }[] = []
    for (let i = 5; i >= 0; i--) {
      const debut = new Date(now.getFullYear(), now.getMonth() - i, 1)
      const fin = new Date(now.getFullYear(), now.getMonth() - i + 1, 1)
      const docsMois = dossiers.filter((d) => d.createdAt >= debut && d.createdAt < fin).length
      const depotsMois = dossiers.filter((d) => d.dateDepot && d.dateDepot >= debut && d.dateDepot < fin).length
      evolution.push({ mois: debut.toLocaleDateString('fr-FR', { month: 'short' }), dossiers: docsMois, depots: depotsMois })
    }

    const byOperation: Record<string, number> = {}
    dossiers.forEach((d) => { byOperation[d.operationType.libelle] = (byOperation[d.operationType.libelle] || 0) + 1 })

    return NextResponse.json({
      stats: {
        totalRecus,
        enAttente,
        aCorriger,
        valides,
        plansDeposes,
        plansRefuses,
        totalVignettes,
        depotsCeMois,
        depotsCetteAnnee,
      },
      charts: { evolution, byOperation },
    })
  } catch (e: any) {
    console.error('Stats geometre error:', e)
    return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 })
  }
}
