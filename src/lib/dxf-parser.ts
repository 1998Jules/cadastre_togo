/**
 * dxf-parser.ts
 * Parse un fichier DXF, extrait les entités géométriques,
 * valide le système de coordonnées UTM 32631
 * et convertit en GeoJSON WGS84.
 */

// ── Types ──────────────────────────────────────────────────────

export interface DxfParseResult {
  valid: boolean
  layers: string[]
  errors: string[]
  warnings: string[]
  entities: DxfEntity[]
  utmValid: boolean
  utmZone: string | null
  coordinateSystem: string
  // Résultat converti
  geojson: string | null       // GeoJSON Polygon
  centerLat: number | null
  centerLng: number | null
  areaM2: number | null        // Superficie calculée en m²
  vertexCount: number
}

export interface DxfEntity {
  type: string       // LWPOLYLINE, LINE, POLYLINE, POINT
  layer: string
  coordinates: [number, number][]  // [x, y] en coordonnées brutes du DXF
  closed: boolean
}

// ── Constantes UTM Zone 31N (EPSG:32631) ─────────────────────

// Le Togo est couvert par la zone UTM 31N.
// En UTM 31N, les valeurs X (Easting) pour le Togo sont approximativement :
//   - X (Easting) :  200 000 à  900 000 mètres
//   - Y (Northing) :   50 000 à 1 200 000 mètres (hémisphère nord, équateur ~0)
// En WGS84 degrés, le Togo est environ :
//   - Lat : 6°N à 11°N
//   - Lng : -1.5°E à 1.5°E  (soit ~0° à 1.5°E pour la majorité)

const UTM_31N_BOUNDS = {
  minX: 100_000,
  maxX: 1_000_000,
  minY: 0,
  maxY: 1_500_000,
}

const WGS84_BOUNDS = {
  minLat: 5.0,
  maxLat: 12.0,
  minLng: -2.0,
  maxLng: 2.5,
}

// ── Parsing DXF ───────────────────────────────────────────────

/**
 * Parse le contenu texte d'un fichier DXF et extrait les entités géométriques.
 */
export function parseDxf(content: string): DxfEntity[] {
  const lines = content.split(/\r?\n/).map((l) => l.trim())
  const entities: DxfEntity[] = []

  // Trouver la section ENTITIES
  let inEntities = false
  let i = 0

  while (i < lines.length) {
    const line = lines[i].toUpperCase()
    if (line === 'SECTION' && i + 1 < lines.length && lines[i + 1].toUpperCase() === 'ENTITIES') {
      inEntities = true
      i += 2
      continue
    }
    if (line === 'ENDSEC' && inEntities) {
      break
    }
    if (!inEntities) {
      i++
      continue
    }

    // Détecter le type d'entité
    const entityLine = lines[i].toUpperCase()
    if (entityLine === 'LWPOLYLINE' || entityLine === 'LINE' || entityLine === 'POLYLINE' || entityLine === 'POINT') {
      const entityType = entityLine
      i++
      let layer = '0'
      let closed = false
      const coordinates: [number, number][] = []
      let x = 0
      let y = 0
      let inVertex = false

      // Lire les paires code/valeur de l'entité
      while (i < lines.length - 1) {
        const codeLine = lines[i].trim()
        const valueLine = lines[i + 1].trim()

        // Fin de l'entité
        if (codeLine.toUpperCase() === '0') {
          // On a atteint la prochaine entité ou ENDSEC
          if (codeLine.toUpperCase() === 'ENDSEC' ||
              ['LWPOLYLINE', 'LINE', 'POLYLINE', 'POINT', 'ENDSEC'].includes(valueLine.toUpperCase())) {
            break
          }
        }

        const code = parseInt(codeLine, 10)
        if (isNaN(code)) { i += 2; continue }

        // Code 8 = nom du calque
        if (code === 8) layer = valueLine
        // Code 70 = flags (1 = closed pour LWPOLYLINE)
        if (code === 70) closed = (parseInt(valueLine, 10) & 1) === 1

        // LWPOLYLINE : codes 10/20 pour les vertex
        if (entityType === 'LWPOLYLINE') {
          if (code === 10) x = parseFloat(valueLine)
          if (code === 20) {
            y = parseFloat(valueLine)
            coordinates.push([x, y])
          }
        }

        // LINE : codes 10/20 (début) et 11/21 (fin)
        if (entityType === 'LINE') {
          if (code === 10) x = parseFloat(valueLine)
          if (code === 20) { y = parseFloat(valueLine); coordinates.push([x, y]) }
          if (code === 11) x = parseFloat(valueLine)
          if (code === 21) { y = parseFloat(valueLine); coordinates.push([x, y]) }
        }

        // POLYLINE : entités VERTEX imbriquées
        if (entityType === 'POLYLINE') {
          if (valueLine.toUpperCase() === 'VERTEX') {
            inVertex = true
            i += 2
            continue
          }
          if (valueLine.toUpperCase() === 'SEQEND') {
            inVertex = false
            i += 2
            continue
          }
        }
        if (entityType === 'POLYLINE' && inVertex) {
          if (code === 10) x = parseFloat(valueLine)
          if (code === 20) {
            y = parseFloat(valueLine)
            coordinates.push([x, y])
          }
          // Code 70 pour VERTEX : le bit 1 indique le dernier point
          if (code === 70 && (parseInt(valueLine, 10) & 1)) {
            // C'est le dernier vertex → la polyligne est fermée
          }
        }

        // POINT
        if (entityType === 'POINT') {
          if (code === 10) x = parseFloat(valueLine)
          if (code === 20) { y = parseFloat(valueLine); coordinates.push([x, y]) }
        }

        i += 2
      }

      if (coordinates.length > 0) {
        entities.push({ type: entityType, layer, coordinates, closed: entityType === 'LWPOLYLINE' ? closed : false })
      }
    } else {
      i++
    }
  }

  return entities
}

// ── Détection du système de coordonnées ───────────────────────

export type CoordSystem = 'UTM_32631' | 'WGS84' | 'UNKNOWN'

/**
 * Détecte si les coordonnées sont en UTM 32631, en WGS84, ou inconnu.
 */
export function detectCoordSystem(entities: DxfEntity[]): CoordSystem {
  let allX = true, allY = true
  let utmCount = 0
  let wgsCount = 0
  let totalPoints = 0

  for (const ent of entities) {
    for (const [x, y] of ent.coordinates) {
      totalPoints++
      const isUtmX = x >= UTM_31N_BOUNDS.minX && x <= UTM_31N_BOUNDS.maxX
      const isUtmY = y >= UTM_31N_BOUNDS.minY && y <= UTM_31N_BOUNDS.maxY
      const isWgsLng = x >= WGS84_BOUNDS.minLng && x <= WGS84_BOUNDS.maxLng
      const isWgsLat = y >= WGS84_BOUNDS.minLat && y <= WGS84_BOUNDS.maxLat

      if (isUtmX && isUtmY) utmCount++
      if (isWgsLng && isWgsLat) wgsCount++
    }
  }

  if (totalPoints === 0) return 'UNKNOWN'

  // Si plus de 80% des points sont dans la plage UTM 31N
  if (utmCount / totalPoints > 0.8) return 'UTM_32631'
  // Si plus de 80% sont dans la plage WGS84
  if (wgsCount / totalPoints > 0.8) return 'WGS84'

  return 'UNKNOWN'
}

// ── Conversion UTM 32631 → WGS84 ─────────────────────────────

/**
 * Convertit des coordonnées UTM Zone 31N (EPSG:32631) en WGS84 (lat, lng).
 * Formules de conversion transverse de Mercator inverses.
 */
export function utm31nToWgs84(easting: number, northing: number): { lat: number; lng: number } {
  // Paramètres de l'ellipsoïde WGS84
  const a = 6378137.0           // demi-grand axe
  const f = 1 / 298.257223563  // aplatissement
  const k0 = 0.9996            // facteur d'échelle
  const E0 = 500000.0          // faux est (false easting)
  const N0 = 0.0               // faux nord pour l'hémisphère nord
  const zone = 31

  // Constantes dérivées
  const e2 = 2 * f - f * f                      // première excentricité au carré
  const ePrime2 = e2 / (1 - e2)                  // e'²
  const e1 = (1 - Math.sqrt(1 - e2)) / (1 + Math.sqrt(1 - e2)) // e1

  // Soustraire les faux origines
  const x = easting - E0
  const y = northing - N0

  // Mu (paramètre méridien)
  const M = y / k0
  const mu = M / (a * (1 - e2 / 4 - 3 * e2 * e2 / 64 - 5 * Math.pow(e2, 3) / 256))

  // Latitude phi1 (série de puissances)
  const e2sq = e2 * e2
  const e3sq = e2sq * e2
  const phi1 = mu
    + (3 * e1 / 2 - 27 * Math.pow(e1, 3) / 32) * Math.sin(2 * mu)
    + (21 * e1 * e1 / 16 - 55 * Math.pow(e1, 4) / 32) * Math.sin(4 * mu)
    + (151 * Math.pow(e1, 3) / 96) * Math.sin(6 * mu)
    + (1097 * Math.pow(e1, 4) / 512) * Math.sin(8 * mu)

  // Rayon de courbure de la normale
  const N1 = a / Math.sqrt(1 - e2 * Math.sin(phi1) * Math.sin(phi1))

  // Rayon de courbure dans le plan méridien
  const T1 = Math.tan(phi1) * Math.tan(phi1)
  const C1 = ePrime2 * Math.cos(phi1) * Math.cos(phi1)
  const R1 = a * (1 - e2) / Math.pow(1 - e2 * Math.sin(phi1) * Math.sin(phi1), 1.5)
  const D = x / (N1 * k0)

  // Latitude
  const lat = phi1
    - (N1 * Math.tan(phi1) / R1) * (
      D * D / 2
      - (5 + 3 * T1 + 10 * C1 - 4 * C1 * C1 - 9 * ePrime2) * Math.pow(D, 4) / 24
      + (61 + 90 * T1 + 298 * C1 + 45 * T1 * T1 - 252 * ePrime2 - 3 * C1 * C1) * Math.pow(D, 6) / 720
    )

  // Longitude
  const lng = (
    D
    - (1 + 2 * T1 + C1) * Math.pow(D, 3) / 6
    + (5 - 2 * C1 + 28 * T1 - 3 * C1 * C1 + 8 * ePrime2 + 24 * T1 * T1) * Math.pow(D, 5) / 120
  ) / Math.cos(phi1)

  // Longitude du méridien central pour la zone 31
  const lng0 = ((zone - 1) * 6 - 180 + 3) * (Math.PI / 180)

  return {
    lat: lat * (180 / Math.PI),
    lng: (lng + lng0) * (180 / Math.PI),
  }
}

// ── Calcul de superficie (formule de Shoelace) ─────────────────

export function computeAreaM2(coordinates: [number, number][], coordSystem: CoordSystem): number {
  if (coordinates.length < 3) return 0
  let area = 0
  const n = coordinates.length
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n
    area += coordinates[i][0] * coordinates[j][1]
    area -= coordinates[j][0] * coordinates[i][1]
  }
  area = Math.abs(area) / 2

  // Si les coordonnées sont en degrés (WGS84), on ne peut pas directement
  // obtenir des m² avec la formule de Shoelace simple.
  // On retourne la valeur brute pour UTM (déjà en mètres).
  return Math.round(area * 100) / 100
}

// ── Extraction du polygone principal ──────────────────────────

/**
 * Extrait le plus grand polygone fermé des entités parsées.
 * Préfère les couches PARCELLE, LIMITES, puis la plus grande entité.
 */
export function extractMainPolygon(entities: DxfEntity[]): { coordinates: [number, number][]; layer: string } | null {
  // Priorité : couches parcelles/limites, puis entités fermées, puis toutes
  const priorityLayers = ['parcelle', 'limites', 'limite', 'parcelles', 'boundary', 'fond', 'polygone']

  // Essayer d'abord les couches prioritaires
  for (const pl of priorityLayers) {
    const matching = entities.filter(
      (e) => e.layer.toLowerCase().includes(pl) && e.coordinates.length >= 3
    )
    if (matching.length > 0) {
      // Prendre la plus grande
      matching.sort((a, b) => b.coordinates.length - a.coordinates.length)
      const best = matching[0]
      // Fermer le polygone si nécessaire
      const coords = best.closed
        ? best.coordinates
        : [...best.coordinates, best.coordinates[0]]
      return { coordinates: coords, layer: best.layer }
    }
  }

  // Sinon, prendre la plus grande entité fermée
  const closed = entities.filter((e) => e.coordinates.length >= 3)
  if (closed.length > 0) {
    closed.sort((a, b) => b.coordinates.length - a.coordinates.length)
    const best = closed[0]
    const coords = best.closed
      ? best.coordinates
      : [...best.coordinates, best.coordinates[0]]
    return { coordinates: coords, layer: best.layer }
  }

  return null
}

// ── Validation complète du DXF ────────────────────────────────

export function validateAndParseDxf(content: string): DxfParseResult {
  const errors: string[] = []
  const warnings: string[] = []

  // 1. Vérification structurelle
  const contentUpper = content.toUpperCase()
  if (!contentUpper.includes('SECTION') || !contentUpper.includes('ENTITIES')) {
    errors.push('Structure DXF invalide : sections SECTION/ENTITIES manquantes')
  }

  // 2. Parser les entités
  const entities = parseDxf(content)

  // Extraire les calques
  const layerSet = new Set(entities.map((e) => e.layer))
  const layers = Array.from(layerSet)

  if (entities.length === 0) {
    errors.push('Aucune entité géométrique détectée dans le fichier DXF')
    return {
      valid: false, layers, errors, warnings,
      entities, utmValid: false, utmZone: null,
      coordinateSystem: 'INCONNU',
      geojson: null, centerLat: null, centerLng: null,
      areaM2: null, vertexCount: 0,
    }
  }

  // 3. Détecter le système de coordonnées
  const coordSystem = detectCoordSystem(entities)

  let utmValid = false
  let coordinateSystem = 'INCONNU'
  let utmZone: string | null = null

  if (coordSystem === 'UTM_32631') {
    utmValid = true
    coordinateSystem = 'WGS84 / UTM zone 31N (EPSG:32631)'
    utmZone = 'EPSG:32631'
  } else if (coordSystem === 'WGS84') {
    coordinateSystem = 'WGS84 (degrés décimaux)'
    utmZone = 'EPSG:4326'
    warnings.push('Le fichier DXF est en WGS84 (degrés). Il est recommandé d\'utiliser UTM 32631 pour une meilleure précision.')
  } else {
    errors.push('Le système de coordonnées n\'est pas reconnu comme UTM 32631 (EPSG:32631). Vérifiez que vos coordonnées sont en mètres dans la zone UTM 31N.')
    errors.push(`Plage UTM 31N attendue : X [${UTM_31N_BOUNDS.minX.toLocaleString()}, ${UTM_31N_BOUNDS.maxX.toLocaleString()}], Y [${UTM_31N_BOUNDS.minY.toLocaleString()}, ${UTM_31N_BOUNDS.maxY.toLocaleString()}]`)
  }

  // 4. Extraire le polygone principal
  const polygon = extractMainPolygon(entities)

  if (!polygon) {
    errors.push('Aucun polygone valide (min. 3 points) trouvé dans les entités DXF')
    return {
      valid: false, layers, errors, warnings,
      entities, utmValid, utmZone,
      coordinateSystem, geojson: null,
      centerLat: null, centerLng: null,
      areaM2: null, vertexCount: 0,
    }
  }

  // 5. Convertir en WGS84 si UTM
  let wgsCoords: [number, number][]
  if (coordSystem === 'UTM_32631') {
    wgsCoords = polygon.coordinates.map(([x, y]) => {
      const { lat, lng } = utm31nToWgs84(x, y)
      return [lng, lat] as [number, number] // GeoJSON = [lng, lat]
    })
  } else {
    // Déjà en WGS84 (ou inconnu) → on suppose [x=lng, y=lat]
    wgsCoords = polygon.coordinates.map(([x, y]) => [x, y] as [number, number])
  }

  // 6. Calculer le centre
  let centerLat = 0, centerLng = 0
  for (const [lng, lat] of wgsCoords) {
    centerLat += lat
    centerLng += lng
  }
  centerLat /= wgsCoords.length
  centerLng /= wgsCoords.length

  // 7. Calculer la superficie
  const areaM2 = computeAreaM2(polygon.coordinates, coordSystem)

  // 8. Vérifier que le polygone est dans la zone du Togo
  const inTogo = centerLat >= 5 && centerLat <= 12 && centerLng >= -2 && centerLng <= 2.5
  if (!inTogo) {
    warnings.push(`Le centre du polygone (${centerLat.toFixed(4)}, ${centerLng.toFixed(4)}) semble en dehors de la zone du Togo.`)
  }

  // 9. Construire le GeoJSON
  // Fermer le polygone
  if (wgsCoords.length > 0 && wgsCoords[0][0] !== wgsCoords[wgsCoords.length - 1][0]) {
    wgsCoords.push(wgsCoords[0])
  }

  const geojson = JSON.stringify({
    type: 'Polygon',
    coordinates: [wgsCoords],
  })

  const valid = errors.length === 0 && utmValid

  return {
    valid, layers, errors, warnings, entities,
    utmValid, utmZone, coordinateSystem,
    geojson, centerLat, centerLng,
    areaM2, vertexCount: polygon.coordinates.length,
  }
}
