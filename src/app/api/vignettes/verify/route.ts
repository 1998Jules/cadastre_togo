import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { cookies } from 'next/headers'

async function getSession() {
  const cookieStore = await cookies()
  const s = cookieStore.get('session')
  if (!s?.value) return null
  return db.user.findUnique({ where: { id: s.value }, include: { client: true, geometre: true } })
}

// Vérification d'authenticité d'une vignette
export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const { identifiant } = body

    if (!identifiant) return NextResponse.json({ error: 'Identifiant requis' }, { status: 400 })

    const vignette = await db.vignette.findUnique({
      where: { identifiant },
      include: { document: true, dossier: { include: { operationType: true } } },
    })

    if (!vignette) {
      return NextResponse.json({ valide: false, message: 'Vignette introuvable - identifiant invalide' })
    }

    if (!vignette.active) {
      return NextResponse.json({ valide: false, message: 'Vignette désactivée', vignette })
    }

    // Enregistrer la vérification
    const user = await getSession()
    const ip = req.headers.get('x-forwarded-for') || 'unknown'

    const verification = await db.verification.create({
      data: {
        vignetteId: vignette.id,
        verificateur: user?.email || 'anonyme',
        ipAdresse: ip,
        resultat: 'VALIDE',
      },
    })

    const geometre = await db.geometre.findUnique({
      where: { id: vignette.geometreId },
      include: { user: { select: { name: true, email: true, phone: true } } },
    })

    return NextResponse.json({
      valide: true,
      message: 'Vignette authentique et active',
      vignette: {
        identifiant: vignette.identifiant,
        numeroDossier: vignette.numeroDossier,
        numeroAgrement: vignette.numeroAgrement,
        dateGeneration: vignette.dateGeneration,
        signature: vignette.signature,
        geometre: geometre?.user,
        cabinet: geometre?.cabinet,
        document: vignette.document?.nom,
        dossier: vignette.dossier,
        verification,
      },
    })
  } catch (e: any) {
    console.error('Verify vignette error:', e)
    return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 })
  }
}
