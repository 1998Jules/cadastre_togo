import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { cookies } from 'next/headers'

async function getSession() {
  const cookieStore = await cookies()
  const s = cookieStore.get('session')
  if (!s?.value) return null
  return await db.user.findUnique({
    where: { id: s.value },
    include: { client: true, geometre: true },
  })
}

// GET /api/dossiers - Liste selon le rôle
export async function GET(req: NextRequest) {
  try {
    const user = await getSession()
    if (!user) return NextResponse.json({ error: 'Non authentifié' }, { status: 401 })

    const { searchParams } = new URL(req.url)
    const statut = searchParams.get('statut')
    const search = searchParams.get('search')

    let where: any = {}
    if (user.role === 'CLIENT') {
      where.clientId = user.id
    } else if (user.role === 'GEOMETRE') {
      where.geometreId = user.geometre?.id
    }
    // ADMIN et SUPER_ADMIN voient tout

    if (statut) where.statut = statut
    if (search) {
      where.OR = [
        { numero: { contains: search } },
        { clientName: { contains: search } },
        { clientNif: { contains: search } },
        { commune: { contains: search } },
      ]
    }

    const dossiers = await db.dossier.findMany({
      where,
      include: {
        operationType: true,
        documents: { select: { id: true, nom: true, statut: true, vignetteGeneree: true, documentType: true } },
        _count: { select: { documents: true, vignettes: true } },
      },
      orderBy: { createdAt: 'desc' },
    })

    // Enrichir avec données géomètre si applicable
    const result = await Promise.all(
      dossiers.map(async (d) => {
        let geometre = null
        if (d.geometreId) {
          const g = await db.geometre.findUnique({
            where: { id: d.geometreId },
            include: { user: { select: { name: true, email: true, phone: true } } },
          })
          geometre = g
        }
        return { ...d, geometre }
      })
    )

    return NextResponse.json({ dossiers: result })
  } catch (e: any) {
    console.error('GET dossiers error:', e)
    return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 })
  }
}

// POST /api/dossiers - Création d'un dossier
export async function POST(req: NextRequest) {
  try {
    const user = await getSession()
    if (!user) return NextResponse.json({ error: 'Non authentifié' }, { status: 401 })
    if (user.role !== 'CLIENT') {
      return NextResponse.json({ error: 'Seuls les clients peuvent créer des dossiers' }, { status: 403 })
    }

    const body = await req.json()
    const {
      geometreId,
      clientName, clientNif, clientPhone, clientAddress, clientEmail,
      operationTypeId,
      referenceParcelle, commune, prefecture, canton, quartier, superficie,
      description,
    } = body

    if (!clientName || !operationTypeId || !commune) {
      return NextResponse.json({ error: 'Champs obligatoires manquants' }, { status: 400 })
    }

    const opType = await db.operationType.findUnique({ where: { id: operationTypeId } })
    if (!opType) return NextResponse.json({ error: 'Type d\'opération invalide' }, { status: 400 })

    const nb = await db.dossier.count()
    const numero = `DOS-2025-${(nb + 1).toString().padStart(3, '0')}`

    const dossier = await db.dossier.create({
      data: {
        numero,
        clientId: user.id,
        geometreId: geometreId || null,
        clientName,
        clientNif,
        clientPhone,
        clientAddress,
        clientEmail: clientEmail || user.email,
        operationTypeId,
        referenceParcelle,
        commune,
        prefecture: prefecture || 'Golfe',
        canton,
        quartier,
        superficie: superficie ? parseFloat(superficie) : null,
        description,
        statut: 'BROUILLON',
      },
      include: { operationType: true },
    })

    await db.statusHistory.create({
      data: {
        dossierId: dossier.id,
        ancienStatut: null,
        nouveauStatut: 'BROUILLON',
        commentaire: 'Dossier créé par le client',
      },
    })

    await db.auditLog.create({
      data: {
        userId: user.id,
        action: 'CREATE_DOSSIER',
        entityType: 'DOSSIER',
        entityId: dossier.id,
        details: `Création du dossier ${numero}`,
        dossierId: dossier.id,
      },
    })

    return NextResponse.json({ dossier })
  } catch (e: any) {
    console.error('POST dossiers error:', e)
    return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 })
  }
}
