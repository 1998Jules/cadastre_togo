import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { cookies } from 'next/headers'

export async function POST(req: NextRequest) {
  try {
    const { email, password } = await req.json()
    if (!email || !password) {
      return NextResponse.json({ error: 'Email et mot de passe requis' }, { status: 400 })
    }

    const user = await db.user.findUnique({
      where: { email: email.toLowerCase() },
      include: {
        client: true,
        geometre: true,
      },
    })

    if (!user || user.password !== password) {
      return NextResponse.json({ error: 'Identifiants incorrects' }, { status: 401 })
    }

    if (!user.active) {
      return NextResponse.json({ error: 'Compte désactivé' }, { status: 403 })
    }

    // Créer une session simple (cookie contenant l'userId)
    const cookieStore = await cookies()
    cookieStore.set('session', user.id, {
      httpOnly: true,
      sameSite: 'lax',
      maxAge: 60 * 60 * 24 * 7, // 7 jours
      path: '/',
    })

    // Audit log
    await db.auditLog.create({
      data: {
        userId: user.id,
        action: 'LOGIN',
        entityType: 'AUTH',
        entityId: user.id,
        ipAddress: req.headers.get('x-forwarded-for') || 'unknown',
        details: `Connexion de ${user.name}`,
      },
    })

    return NextResponse.json({
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      phone: user.phone,
      client: user.client,
      geometre: user.geometre,
    })
  } catch (e: any) {
    console.error('Login error:', e)
    return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 })
  }
}
