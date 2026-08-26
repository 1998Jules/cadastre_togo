import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { cookies } from 'next/headers'

async function getSession() {
  const cookieStore = await cookies()
  const s = cookieStore.get('session')
  if (!s?.value) return null
  return db.user.findUnique({ where: { id: s.value }, include: { client: true, geometre: true } })
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await getSession()
    if (!user) return NextResponse.json({ error: 'Non authentifié' }, { status: 401 })
    const { id } = await params
    const body = await req.json()
    const { documentTypeId, nom, fileName, fileSize, mimeType, url } = body

    const doc = await db.document.create({
      data: {
        dossierId: id,
        documentTypeId,
        nom,
        fileName,
        fileSize,
        mimeType,
        url: url || `/uploads/${fileName}`,
        auteurId: user.id,
        statut: 'EN_ATTENTE',
      },
      include: { documentType: true },
    })

    await db.auditLog.create({
      data: {
        userId: user.id,
        action: 'ADD_DOCUMENT',
        entityType: 'DOCUMENT',
        entityId: doc.id,
        details: `Ajout du document ${nom} au dossier`,
        dossierId: id,
      },
    })

    return NextResponse.json({ document: doc })
  } catch (e: any) {
    console.error('Add document error:', e)
    return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 })
  }
}
