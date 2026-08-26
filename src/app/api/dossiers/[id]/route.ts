import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { cookies } from 'next/headers'

async function getSession() {
  const cookieStore = await cookies()
  const s = cookieStore.get('session')
  if (!s?.value) return null
  return db.user.findUnique({
    where: { id: s.value },
    include: { client: true, geometre: true },
  })
}

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await getSession()
    if (!user) return NextResponse.json({ error: 'Non authentifié' }, { status: 401 })
    const { id } = await params

    const dossier = await db.dossier.findUnique({
      where: { id },
      include: {
        operationType: true,
        documents: { include: { documentType: true, vignette: true } },
        dxfFile: true,
        vignettes: { include: { document: true, verifications: true } },
        statusHistory: { orderBy: { createdAt: 'desc' } },
        parcelle: true,
      },
    })

    if (!dossier) return NextResponse.json({ error: 'Dossier introuvable' }, { status: 404 })

    // Vérifier l'accès
    if (user.role === 'CLIENT' && dossier.clientId !== user.id) {
      return NextResponse.json({ error: 'Accès refusé' }, { status: 403 })
    }
    if (user.role === 'GEOMETRE' && dossier.geometreId && dossier.geometreId !== user.geometre?.id) {
      return NextResponse.json({ error: 'Accès refusé' }, { status: 403 })
    }

    // Enrichir avec infos géomètre et client
    let geometre = null
    if (dossier.geometreId) {
      geometre = await db.geometre.findUnique({
        where: { id: dossier.geometreId },
        include: { user: { select: { name: true, email: true, phone: true } } },
      })
    }
    const clientUser = await db.user.findUnique({
      where: { id: dossier.clientId },
      select: { name: true, email: true, phone: true },
    })

    return NextResponse.json({ dossier: { ...dossier, geometre, clientUser } })
  } catch (e: any) {
    console.error('GET dossier error:', e)
    return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 })
  }
}

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await getSession()
    if (!user) return NextResponse.json({ error: 'Non authentifié' }, { status: 401 })
    const { id } = await params

    const dossier = await db.dossier.findUnique({ where: { id } })
    if (!dossier) return NextResponse.json({ error: 'Dossier introuvable' }, { status: 404 })

    const body = await req.json()
    const allowedFields = [
      'geometreId', 'clientName', 'clientNif', 'clientPhone', 'clientAddress', 'clientEmail',
      'operationTypeId', 'referenceParcelle', 'commune', 'prefecture', 'canton', 'quartier',
      'superficie', 'description',
    ]
    const data: any = {}
    for (const f of allowedFields) {
      if (body[f] !== undefined) data[f] = body[f]
    }
    if (data.superficie) data.superficie = parseFloat(data.superficie)

    const updated = await db.dossier.update({ where: { id }, data, include: { operationType: true } })

    await db.auditLog.create({
      data: {
        userId: user.id,
        action: 'UPDATE_DOSSIER',
        entityType: 'DOSSIER',
        entityId: id,
        details: `Modification du dossier ${dossier.numero}`,
        dossierId: id,
      },
    })

    return NextResponse.json({ dossier: updated })
  } catch (e: any) {
    console.error('PATCH dossier error:', e)
    return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 })
  }
}
