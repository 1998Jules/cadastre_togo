import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { cookies } from 'next/headers'

export async function GET() {
  try {
    const cookieStore = await cookies()
    const session = cookieStore.get('session')
    if (!session?.value) {
      return NextResponse.json({ user: null })
    }

    const user = await db.user.findUnique({
      where: { id: session.value },
      include: { client: true, geometre: true },
    })

    if (!user || !user.active) {
      return NextResponse.json({ user: null })
    }

    return NextResponse.json({
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        phone: user.phone,
        avatar: user.avatar,
        client: user.client,
        geometre: user.geometre,
      },
    })
  } catch {
    return NextResponse.json({ user: null })
  }
}
