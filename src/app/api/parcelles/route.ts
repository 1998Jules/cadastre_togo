import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { cookies } from 'next/headers'

async function getSession() {
  const cookieStore = await cookies()
  const s = cookieStore.get('session')
  if (!s?.value) return null
  return db.user.findUnique({ where: { id: s.value } })
}

export async function GET(req: NextRequest) {
  try {
    const user = await getSession()
    if (!user) return NextResponse.json({ error: 'Non authentifié' }, { status: 401 })

    const { searchParams } = new URL(req.url)
    const search = searchParams.get('search')
    const commune = searchParams.get('commune')
    const limit = parseInt(searchParams.get('limit') || '100')

    let where: any = {}
    if (search) {
      where.OR = [
        { reference: { contains: search } },
        { proprietaire: { contains: search } },
        { commune: { contains: search } },
        { quartier: { contains: search } },
      ]
    }
    if (commune) where.commune = commune

    const parcelles = await db.parcelle.findMany({
      where,
      include: {
        geometre: { include: { user: { select: { name: true } } } },
        operations: { orderBy: { date: 'desc' } },
        dossier: { select: { numero: true, statut: true, operationType: { select: { libelle: true } } } },
      },
      orderBy: { dateOperation: 'desc' },
      take: limit,
    })

    return NextResponse.json({ parcelles })
  } catch (e: any) {
    console.error('GET parcelles error:', e)
    return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 })
  }
}
