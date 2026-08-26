import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { cookies } from 'next/headers'
import { validateAndParseDxf } from '@/lib/dxf-parser'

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
    const { fileName, fileSize, content } = body

    // ── Contrôles basiques ──
    const maxSize = 50 * 1024 * 1024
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

    // ── Parsing et validation DXF complet avec UTM 32631 ──
    let layers: string[] = []
    let coordSystem = 'INCONNU'
    let utmValid = false
    let geometry: string | null = null
    let centerLat: number | null = null
    let centerLng: number | null = null
    let areaM2: number | null = null
    let vertexCount = 0

    if (content) {
      const result = validateAndParseDxf(content)

      layers = result.layers
      coordSystem = result.coordinateSystem
      utmValid = result.utmValid
      geometry = result.geojson
      centerLat = result.centerLat
      centerLng = result.centerLng
      areaM2 = result.areaM2
      vertexCount = result.vertexCount

      if (!result.utmValid) {
        errors.push(...result.errors)
        valid = false
      }
      if (result.warnings.length > 0) {
        // les warnings ne bloquent pas
      }

      if (!result.geojson) {
        errors.push('Aucune géométrie de polygone n\'a pu être extraite du DXF')
        valid = false
      }
    } else {
      errors.push('Contenu DXF manquant')
      valid = false
    }

    // ── Sauvegarder le DXF ──
    const dxf = await db.dxfFile.create({
      data: {
        dossierId: id,
        fileName,
        fileSize: fileSize || 0,
        layers: JSON.stringify(layers),
        coordSystem: utmValid ? 'WGS84 / UTM zone 31N (EPSG:32631)' : coordSystem,
        geometry,
        valid,
        errors: errors.length ? JSON.stringify(errors) : null,
      },
    })

    // ── Injecter la géométrie dans la Parcelle si DXF valide ──
    if (valid && geometry && centerLat && centerLng) {
      const dossier = await db.dossier.findUnique({
        where: { id },
        include: { operationType: true, parcelle: true },
      })

      if (dossier) {
        const parcelleData = {
          reference: dossier.referenceParcelle || `P-${Math.floor(10000 + Math.random() * 89999)}`,
          superficie: areaM2 || dossier.superficie || 0,
          commune: dossier.commune,
          prefecture: dossier.prefecture || 'Golfe',
          canton: dossier.canton,
          quartier: dossier.quartier,
          proprietaire: dossier.clientName,
          geometry,
          centerLat,
          centerLng,
          operationType: dossier.operationType?.libelle,
          geometreId: dossier.geometreId,
          dateOperation: new Date(),
          statut: 'EN_ATTENTE' as string,
          dossierId: id,
        }

        if (dossier.parcelle) {
          // Mettre à jour la parcelle existante
          await db.parcelle.update({
            where: { id: dossier.parcelle.id },
            data: parcelleData,
          })
        } else {
          // Créer la parcelle
          await db.parcelle.create({ data: parcelleData })
        }
      }
    }

    // ── Audit ──
    await db.auditLog.create({
      data: {
        userId: user.id,
        action: 'UPLOAD_DXF',
        entityType: 'DXF',
        entityId: dxf.id,
        details: `Import DXF ${fileName} — ${valid ? 'valide UTM 32631' : 'invalide'} — ${layers.length} couches, ${vertexCount} sommets${areaM2 ? `, ${Math.round(areaM2)} m²` : ''}`,
        dossierId: id,
      },
    })

    return NextResponse.json({
      dxf: {
        ...dxf,
        utmValid,
        layers,
        vertexCount,
        areaM2,
        centerLat,
        centerLng,
      },
    })
  } catch (e: any) {
    console.error('DXF upload error:', e)
    return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 })
  }
}
