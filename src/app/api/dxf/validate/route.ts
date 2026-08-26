import { NextRequest, NextResponse } from 'next/server'
import { validateAndParseDxf } from '@/lib/dxf-parser'

/**
 * POST /api/dxf/validate
 * Valide un fichier DXF côté serveur sans le sauvegarder.
 * Utilisé par le wizard pour le feedback en temps réel.
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const { content, fileName, fileSize } = body

    if (!content) {
      return NextResponse.json({ valid: false, errors: ['Contenu DXF vide'] }, { status: 400 })
    }

    // Vérification basique de l'extension
    if (fileName && !fileName.toLowerCase().endsWith('.dxf')) {
      return NextResponse.json({ valid: false, errors: ['Le fichier doit avoir l\'extension .dxf'] })
    }

    // Taille max 50 Mo
    if (fileSize && fileSize > 50 * 1024 * 1024) {
      return NextResponse.json({ valid: false, errors: ['Le fichier dépasse 50 Mo'] })
    }

    // Validation et parsing complet
    const result = validateAndParseDxf(content)

    return NextResponse.json({
      valid: result.valid,
      errors: result.errors,
      warnings: result.warnings,
      layers: result.layers,
      coordinateSystem: result.coordinateSystem,
      utmValid: result.utmValid,
      utmZone: result.utmZone,
      vertexCount: result.vertexCount,
      areaM2: result.areaM2,
      centerLat: result.centerLat,
      centerLng: result.centerLng,
    })
  } catch (e: any) {
    console.error('DXF validate error:', e)
    return NextResponse.json({ valid: false, errors: ['Erreur serveur lors de la validation'] }, { status: 500 })
  }
}
