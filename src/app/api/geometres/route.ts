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
    const { searchParams } = new URL(req.url)
    const search = searchParams.get('search')
    const statut = searchParams.get('statut')

    let where: any = {}
    if (search) {
      where.OR = [
        { numeroAgrement: { contains: search } },
        { cabinet: { contains: search } },
        { zoneIntervention: { contains: search } },
        { user: { name: { contains: search } } },
      ]
    }
    if (statut) where.statut = statut

    const geometres = await db.geometre.findMany({
      where,
      include: {
        user: { select: { id: true, name: true, email: true, phone: true, avatar: true, active: true } },
        _count: { select: { dossiers: true, parcelles: true, vignettes: true } },
      },
      orderBy: { createdAt: 'desc' },
    })

    return NextResponse.json({ geometres })
  } catch (e: any) {
    console.error('GET geometres error:', e)
    return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 })
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const user = await getSession()
    if (!user) return NextResponse.json({ error: 'Non authentifié' }, { status: 401 })
    if (!['ADMIN', 'SUPER_ADMIN'].includes(user.role)) {
      return NextResponse.json({ error: 'Accès refusé' }, { status: 403 })
    }

    const body = await req.json()
    const { id, statut, cabinet, zoneIntervention, specialite } = body

    const data: any = {}
    if (statut) data.statut = statut
    if (cabinet !== undefined) data.cabinet = cabinet
    if (zoneIntervention !== undefined) data.zoneIntervention = zoneIntervention
    if (specialite !== undefined) data.specialite = specialite

    const updated = await db.geometre.update({ where: { id }, data })

    await db.auditLog.create({
      data: {
        userId: user.id,
        action: 'UPDATE_GEOMETRE',
        entityType: 'GEOMETRE',
        entityId: id,
        details: `Mise à jour du géomètre (statut: ${statut || 'inchangé'})`,
      },
    })

    return NextResponse.json({ geometre: updated })
  } catch (e: any) {
    console.error('PATCH geometres error:', e)
    return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 })
  }
}
