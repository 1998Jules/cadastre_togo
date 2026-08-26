import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'

export async function GET() {
  try {
    const operations = await db.operationType.findMany({
      orderBy: { ordre: 'asc' },
    })
    const documents = await db.documentType.findMany({
      orderBy: { libelle: 'asc' },
    })
    return NextResponse.json({ operations, documents })
  } catch (e: any) {
    console.error('GET operations error:', e)
    return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 })
  }
}
