import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { cookies } from 'next/headers'

async function getSession() {
  const cookieStore = await cookies()
  const s = cookieStore.get('session')
  if (!s?.value) return null
  return db.user.findUnique({ where: { id: s.value }, include: { client: true, geometre: true } })
}

// Contrôle automatique du fichier DXF
function validateDxfContent(content: string): { valid: boolean; layers: string[]; errors: string[] } {
  const errors: string[] = []
  const contentUpper = content.toUpperCase()

  // Détection des sections
  if (!contentUpper.includes('SECTION') && !contentUpper.includes('ENTITIES')) {
    errors.push('Structure DXF invalide : sections SECTION/ENTITIES manquantes')
  }

  // Extraction des calques réellement utilisés par les entités (code de groupe 8).
  // Le format DXF alterne strictement ligne de code / ligne de valeur : on parcourt
  // donc les lignes par paires plutôt que de chercher un "8" isolé (qui pourrait
  // correspondre à la valeur d'un tout autre code de groupe).
  const lines = content.split(/\r?\n/).map((l) => l.trim())
  const layers = new Set<string>()
  for (let i = 0; i < lines.length - 1; i += 2) {
    const code = lines[i]
    const value = lines[i + 1]
    if (code === '8' && value) layers.add(value)
  }
  const layerList = Array.from(layers)

  // Validation : au moins 1 calque réel détecté dans un fichier structurellement valide
  const minLayers = 1
  const valid = errors.length === 0 && layerList.length >= minLayers
  if (layerList.length < minLayers) {
    errors.push(`Aucun calque détecté dans le fichier DXF (minimum ${minLayers} requis)`)
  }

  return { valid, layers: layerList, errors }
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await getSession()
    if (!user) return NextResponse.json({ error: 'Non authentifié' }, { status: 401 })
    const { id } = await params
    const body = await req.json()
    const { fileName, fileSize, content } = body

    // Contrôles automatiques
    const maxSize = 50 * 1024 * 1024 // 50 Mo
    const errors: string[] = []
    let valid = true

    if (!fileName?.toLowerCase().endsWith('.dxf')) {
      errors.push('Le fichier doit avoir l\'extension .dxf')
      valid = false
    }
    if (fileSize && fileSize > maxSize) {
      errors.push(`Taille dépassée : ${fileSize} octets (max ${maxSize})`)
      valid = false
    }

    const ext = fileName?.split('.').pop()?.toUpperCase()
    if (ext !== 'DXF') {
      errors.push(`Extension non supportée : ${ext}`)
      valid = false
    }

    let layers: string[] = []
    if (content) {
      const check = validateDxfContent(content)
      valid = valid && check.valid
      errors.push(...check.errors)
      layers = check.layers
    }

    // Génération d'une géométrie simulée (polygon aléatoire autour de Lomé)
    const lat = 6.1 + (Math.random() - 0.5) * 0.3
    const lng = 1.25 + (Math.random() - 0.5) * 0.3
    const size = 0.003 + Math.random() * 0.005
    const points: [number, number][] = []
    for (let i = 0; i <= 4; i++) {
      const angle = (i / 4) * 2 * Math.PI
      points.push([lng + Math.cos(angle) * size, lat + Math.sin(angle) * size])
    }
    const geometry = JSON.stringify({ type: 'Polygon', coordinates: [points] })

    const dxf = await db.dxfFile.create({
      data: {
        dossierId: id,
        fileName,
        fileSize: fileSize || 0,
        layers: JSON.stringify(layers),
        coordSystem: 'WGS84 / UTM zone 31N (EPSG:32631)',
        geometry,
        valid,
        errors: errors.length ? JSON.stringify(errors) : null,
      },
    })

    await db.auditLog.create({
      data: {
        userId: user.id,
        action: 'UPLOAD_DXF',
        entityType: 'DXF',
        entityId: dxf.id,
        details: `Import du fichier DXF ${fileName} (${valid ? 'valide' : 'invalide'})`,
        dossierId: id,
      },
    })

    return NextResponse.json({ dxf })
  } catch (e: any) {
    console.error('DXF upload error:', e)
    return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 })
  }
}