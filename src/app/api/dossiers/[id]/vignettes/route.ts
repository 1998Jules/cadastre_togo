import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { cookies } from 'next/headers'
import QRCode from 'qrcode'

async function getSession() {
  const cookieStore = await cookies()
  const s = cookieStore.get('session')
  if (!s?.value) return null
  return db.user.findUnique({ where: { id: s.value }, include: { client: true, geometre: true } })
}

// POST : générer une vignette pour un document
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await getSession()
    if (!user) return NextResponse.json({ error: 'Non authentifié' }, { status: 401 })
    const { id } = await params
    const body = await req.json()
    const { documentId } = body

    if (!user.geometre) {
      return NextResponse.json({ error: 'Seul un géomètre agréé peut générer une vignette' }, { status: 403 })
    }

    const dossier = await db.dossier.findUnique({ where: { id } })
    if (!dossier) return NextResponse.json({ error: 'Dossier introuvable' }, { status: 404 })

    const doc = await db.document.findUnique({ where: { id: documentId } })
    if (!doc || doc.dossierId !== id) {
      return NextResponse.json({ error: 'Document introuvable' }, { status: 404 })
    }

    // Vérifier qu'il n'existe pas déjà une vignette
    const existing = await db.vignette.findUnique({ where: { documentId } })
    if (existing) {
      return NextResponse.json({ vignette: existing })
    }

    const nb = await db.vignette.count()
    const identifiant = `VIG-2025-${(nb + 1).toString().padStart(6, '0')}`

    const qrPayload = JSON.stringify({
      vigId: identifiant,
      dossier: dossier.numero,
      geometre: user.geometre.numeroAgrement,
      date: new Date().toISOString(),
      document: doc.fileName,
    })

    const qrCode = await QRCode.toDataURL(qrPayload, { width: 200, margin: 1 })
    const signature = `SIG-${user.id.slice(0, 8).toUpperCase()}-${Date.now().toString(36).toUpperCase()}`

    const vignette = await db.vignette.create({
      data: {
        identifiant,
        dossierId: id,
        documentId,
        geometreId: user.geometre.id,
        numeroAgrement: user.geometre.numeroAgrement,
        numeroDossier: dossier.numero,
        qrCode: qrPayload,
        signature,
      },
    })

    await db.document.update({ where: { id: documentId }, data: { vignetteGeneree: true, statut: 'VALIDE' } })

    await db.auditLog.create({
      data: {
        userId: user.id,
        action: 'GENERATE_VIGNETTE',
        entityType: 'VIGNETTE',
        entityId: vignette.id,
        details: `Génération de la vignette ${identifiant} pour le document ${doc.nom}`,
        dossierId: id,
      },
    })

    return NextResponse.json({ vignette: { ...vignette, qrCodeDataUrl: qrCode } })
  } catch (e: any) {
    console.error('Generate vignette error:', e)
    return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 })
  }
}

// GET : lister les vignettes d'un dossier
export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params
    const vignettes = await db.vignette.findMany({
      where: { dossierId: id },
      include: { document: true, verifications: true },
    })

    // Générer les QR codes en data URL
    const result = await Promise.all(
      vignettes.map(async (v) => {
        let qrCodeDataUrl = null
        try {
          if (v.qrCode) qrCodeDataUrl = await QRCode.toDataURL(v.qrCode, { width: 200, margin: 1 })
        } catch {}
        return { ...v, qrCodeDataUrl }
      })
    )

    return NextResponse.json({ vignettes: result })
  } catch (e: any) {
    console.error('List vignettes error:', e)
    return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 })
  }
}
