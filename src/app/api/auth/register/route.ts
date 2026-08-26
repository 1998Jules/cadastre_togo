import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { cookies } from 'next/headers'

export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const { email, password, name, phone, nif, address, role } = body

    if (!email || !password || !name) {
      return NextResponse.json({ error: 'Champs requis manquants' }, { status: 400 })
    }

    const existing = await db.user.findUnique({ where: { email: email.toLowerCase() } })
    if (existing) {
      return NextResponse.json({ error: 'Cet email est déjà utilisé' }, { status: 409 })
    }

    const userRole = role === 'GEOMETRE' ? 'GEOMETRE' : 'CLIENT'

    const user = await db.user.create({
      data: {
        email: email.toLowerCase(),
        password,
        name,
        role: userRole,
        phone,
        ...(userRole === 'CLIENT'
          ? { client: { create: { nif, address } } }
          : { geometre: { create: {
              numeroAgrement: body.numeroAgrement || `AGR-NEW-${Date.now()}`,
              cabinet: body.cabinet,
              zoneIntervention: body.zone,
              specialite: body.specialite,
              statut: 'ACTIF',
            } } }),
      },
      include: { client: true, geometre: true },
    })

    const cookieStore = await cookies()
    cookieStore.set('session', user.id, {
      httpOnly: true,
      sameSite: 'lax',
      maxAge: 60 * 60 * 24 * 7,
      path: '/',
    })

    await db.auditLog.create({
      data: {
        userId: user.id,
        action: 'REGISTER',
        entityType: 'AUTH',
        entityId: user.id,
        details: `Création de compte ${userRole} : ${user.name}`,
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
    console.error('Register error:', e)
    return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 })
  }
}
