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
    const onlyUnread = searchParams.get('unread') === 'true'

    const notifications = await db.notification.findMany({
      where: {
        userId: user.id,
        ...(onlyUnread ? { lu: false } : {}),
      },
      include: { dossier: { select: { numero: true, statut: true } } },
      orderBy: { createdAt: 'desc' },
      take: 50,
    })

    const unreadCount = await db.notification.count({ where: { userId: user.id, lu: false } })

    return NextResponse.json({ notifications, unreadCount })
  } catch (e: any) {
    console.error('GET notifications error:', e)
    return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 })
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const user = await getSession()
    if (!user) return NextResponse.json({ error: 'Non authentifié' }, { status: 401 })
    const body = await req.json()
    const { id, lu, markAllRead } = body

    if (markAllRead) {
      await db.notification.updateMany({
        where: { userId: user.id, lu: false },
        data: { lu: true },
      })
      return NextResponse.json({ success: true })
    }

    if (id) {
      const notif = await db.notification.update({
        where: { id },
        data: { lu: lu ?? true },
      })
      return NextResponse.json({ notification: notif })
    }

    return NextResponse.json({ error: 'Action invalide' }, { status: 400 })
  } catch (e: any) {
    console.error('PATCH notifications error:', e)
    return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 })
  }
}
