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
    const role = searchParams.get('role')
    const search = searchParams.get('search')

    let where: any = {}
    if (role) where.role = role
    if (search) {
      where.OR = [{ name: { contains: search } }, { email: { contains: search } }]
    }

    const users = await db.user.findMany({
      where,
      include: { client: true, geometre: true, _count: { select: { dossiers: true } } },
      orderBy: { createdAt: 'desc' },
    })

    return NextResponse.json({ users })
  } catch (e: any) {
    console.error('GET users error:', e)
    return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 })
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const user = await getSession()
    if (!user) return NextResponse.json({ error: 'Non authentifié' }, { status: 401 })
    if (user.role !== 'SUPER_ADMIN') {
      return NextResponse.json({ error: 'Accès super admin requis' }, { status: 403 })
    }

    const body = await req.json()
    const { id, active, role } = body

    const data: any = {}
    if (active !== undefined) data.active = active
    if (role) data.role = role

    const updated = await db.user.update({ where: { id }, data })

    await db.auditLog.create({
      data: {
        userId: user.id,
        action: 'UPDATE_USER',
        entityType: 'USER',
        entityId: id,
        details: `Mise à jour utilisateur (${role ? `rôle: ${role}` : ''} ${active !== undefined ? `actif: ${active}` : ''})`,
      },
    })

    return NextResponse.json({ user: updated })
  } catch (e: any) {
    console.error('PATCH users error:', e)
    return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 })
  }
}
