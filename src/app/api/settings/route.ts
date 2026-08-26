import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { cookies } from 'next/headers'

async function getSession() {
  const cookieStore = await cookies()
  const s = cookieStore.get('session')
  if (!s?.value) return null
  return db.user.findUnique({ where: { id: s.value } })
}

export async function GET() {
  try {
    const settings = await db.systemSetting.findMany({ orderBy: { key: 'asc' } })
    return NextResponse.json({ settings })
  } catch (e: any) {
    console.error('GET settings error:', e)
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
    const { key, value, description } = body

    const setting = await db.systemSetting.upsert({
      where: { key },
      update: { value, description },
      create: { key, value, description },
    })

    await db.auditLog.create({
      data: {
        userId: user.id,
        action: 'UPDATE_SETTING',
        entityType: 'SETTING',
        entityId: setting.id,
        details: `Paramètre ${key} mis à jour`,
      },
    })

    return NextResponse.json({ setting })
  } catch (e: any) {
    console.error('PATCH settings error:', e)
    return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 })
  }
}
