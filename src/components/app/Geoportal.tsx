'use client'

import { useState, useEffect, useRef, useCallback, useMemo } from 'react'
import dynamic from 'next/dynamic'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import {
  MapPin,
  Search,
  Layers,
  Filter,
  X,
  Building2,
  Calendar,
  Ruler,
  User,
  Maximize2,
  Loader2,
  LandPlot,
  CheckCircle2,
  LocateFixed,
  Satellite,
  Mountain,
  Map as MapIcon,
  Grid3x3,
  Eye,
  EyeOff,
  ChevronDown,
  Globe2,
  FileStack,
  Compass,
} from 'lucide-react'

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog'
import { ScrollArea } from '@/components/ui/scroll-area'
import { cn } from '@/lib/utils'
import { formatDate, STATUTS, type StatutKey } from '@/lib/constants'
import { StatusBadge } from './StatusBadge'

// ----------------------------------------------------------------------------
// Types
// ----------------------------------------------------------------------------
interface OperationHistory {
  id: string
  date: string
  typeOperation: string
  geometreNom: string
  statut: string
  details?: string | null
}

interface Parcelle {
  id: string
  reference: string
  superficie: number
  commune: string
  quartier?: string | null
  proprietaire?: string | null
  geometry: string // GeoJSON string
  centerLat: number
  centerLng: number
  operationType?: string | null
  dateOperation?: string | null
  statut: string
  geometre?: { user?: { name?: string | null } | null } | null
  operations?: OperationHistory[]
}

// ----------------------------------------------------------------------------
// Fix Leaflet default marker icons (unpkg CDN)
// ----------------------------------------------------------------------------
delete (L.Icon.Default.prototype as any)._getIconUrl
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
})

// ----------------------------------------------------------------------------
// Basemaps configuration
// ----------------------------------------------------------------------------
interface BasemapConfig {
  id: string
  label: string
  description: string
  icon: any
  url: string
  attribution: string
  maxZoom: number
  subdomains?: string
  layers?: string // for WMS
  format?: string
  isWMS?: boolean
}

const BASEMAPS: BasemapConfig[] = [
  {
    id: 'osm',
    label: 'OpenStreetMap',
    description: 'Carte routière standard',
    icon: MapIcon,
    url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution: '© OpenStreetMap contributeurs',
    maxZoom: 19,
    subdomains: 'abc',
  },
  {
    id: 'osm-fr',
    label: 'OSM France',
    description: 'Style OSM France',
    icon: Globe2,
    url: 'https://{s}.tile.openstreetmap.fr/osmfr/{z}/{x}/{y}.png',
    attribution: '© OpenStreetMap France',
    maxZoom: 20,
    subdomains: 'abc',
  },
  {
    id: 'satellite',
    label: 'Satellite (Esri)',
    description: 'Imagerie satellite mondiale',
    icon: Satellite,
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    attribution: '© Esri, Maxar, Earthstar Geographics',
    maxZoom: 19,
  },
  {
    id: 'esri-street',
    label: 'Esri Streets',
    description: 'Carte des rues Esri',
    icon: MapIcon,
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}',
    attribution: '© Esri',
    maxZoom: 19,
  },
  {
    id: 'topo',
    label: 'OpenTopoMap',
    description: 'Carte topographique',
    icon: Mountain,
    url: 'https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png',
    attribution: '© OpenTopoMap (CC-BY-SA)',
    maxZoom: 17,
    subdomains: 'abc',
  },
  {
    id: 'positron',
    label: 'CartoDB Clair',
    description: 'Fond clair minimaliste',
    icon: Compass,
    url: 'https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png',
    attribution: '© CartoDB, © OpenStreetMap',
    maxZoom: 20,
    subdomains: 'abcd',
  },
  {
    id: 'voyager',
    label: 'CartoDB Voyager',
    description: 'Fond coloré moderne',
    icon: Globe2,
    url: 'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png',
    attribution: '© CartoDB, © OpenStreetMap',
    maxZoom: 20,
    subdomains: 'abcd',
  },
  {
    id: 'esri-imagery-labels',
    label: 'Satellite + Légendes',
    description: 'Satellite avec noms de lieux',
    icon: Satellite,
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}',
    attribution: '© Esri',
    maxZoom: 19,
    isWMS: false,
  },
]

// ----------------------------------------------------------------------------
// Overlay layers configuration (thematic layers)
// ----------------------------------------------------------------------------
interface OverlayConfig {
  id: string
  label: string
  description: string
  icon: any
  defaultVisible: boolean
}

const OVERLAYS: OverlayConfig[] = [
  { id: 'parcelles', label: 'Parcelles cadastrales', description: 'Polygones des parcelles', icon: LandPlot, defaultVisible: true },
  { id: 'planches', label: 'Planches cadastrales', description: 'Découpage en planches 1/2000', icon: FileStack, defaultVisible: false },
  { id: 'sections', label: 'Sections cadastrales', description: 'Sections communales', icon: Grid3x3, defaultVisible: false },
  { id: 'communes', label: 'Limites communales', description: 'Frontières des communes', icon: Building2, defaultVisible: false },
  { id: 'quartiers', label: 'Quartiers / Villages', description: 'Découpage fin', icon: MapPin, defaultVisible: false },
]

// ----------------------------------------------------------------------------
// Helpers
// ----------------------------------------------------------------------------
function parseGeometry(geometryStr: string): GeoJSON.Geometry | null {
  try {
    const parsed = JSON.parse(geometryStr)
    if (parsed && (parsed.type || parsed.coordinates)) return parsed as GeoJSON.Geometry
    return null
  } catch {
    return null
  }
}

function buildPopupHtml(p: Parcelle): string {
  const s = STATUTS[p.statut as StatutKey] || { label: p.statut }
  return `
    <div style="min-width:220px;max-width:280px;font-family:inherit;">
      <div style="font-weight:600;font-size:13px;color:#0f172a;margin-bottom:6px;display:flex;align-items:center;gap:6px;">
        <span style="display:inline-flex;align-items:center;justify-content:center;width:22px;height:22px;border-radius:6px;background:#d1fae5;color:#047857;font-size:11px;">${p.reference.slice(0, 4)}</span>
        Parcelle ${escapeHtml(p.reference)}
      </div>
      <div style="display:grid;grid-template-columns:auto 1fr;gap:4px 10px;font-size:12px;color:#334155;">
        <span style="color:#64748b;">Superficie</span><span style="font-weight:500;">${p.superficie.toLocaleString('fr-FR')} m²</span>
        <span style="color:#64748b;">Commune</span><span style="font-weight:500;">${escapeHtml(p.commune)}</span>
        ${p.quartier ? `<span style="color:#64748b;">Quartier</span><span style="font-weight:500;">${escapeHtml(p.quartier)}</span>` : ''}
        <span style="color:#64748b;">Opération</span><span style="font-weight:500;">${escapeHtml(p.operationType || '-')}</span>
        <span style="color:#64748b;">Géomètre</span><span style="font-weight:500;">${escapeHtml(p.geometre?.user?.name || '-')}</span>
        <span style="color:#64748b;">Date</span><span style="font-weight:500;">${p.dateOperation ? formatDate(p.dateOperation) : '-'}</span>
        <span style="color:#64748b;">Statut</span><span style="font-weight:500;">${escapeHtml(s.label)}</span>
      </div>
    </div>
  `
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

// ----------------------------------------------------------------------------
// Generate cadastral sheets (planches) grid based on map bounds
// Planches are typically ~1km x 1km grid cells at 1/2000 scale
// ----------------------------------------------------------------------------
const TOGO_COMMUNES_GRID: { name: string; lat: number; lng: number }[] = [
  { name: 'Lomé', lat: 6.1725, lng: 1.2314 },
  { name: 'Sokodé', lat: 8.9833, lng: 1.1333 },
  { name: 'Kara', lat: 9.5511, lng: 1.1864 },
  { name: 'Atakpamé', lat: 7.5333, lng: 1.1333 },
  { name: 'Aného', lat: 6.15, lng: 1.6 },
  { name: 'Kpalimé', lat: 6.9333, lng: 0.6333 },
  { name: 'Dapaong', lat: 10.8628, lng: 0.2069 },
  { name: 'Tsévié', lat: 6.4264, lng: 1.2131 },
  { name: 'Vogan', lat: 6.3333, lng: 1.5333 },
  { name: 'Blitta', lat: 8.3167, lng: 0.9833 },
]

function generatePlanchesGrid(bounds: L.LatLngBounds): L.GeoJSON {
  // Generate a grid of planches cells covering the visible bounds
  // Each planche is approximately 0.01° x 0.01° (~1.1km x 1.1km)
  const cellSize = 0.01
  const west = Math.floor(bounds.getWest() / cellSize) * cellSize
  const south = Math.floor(bounds.getSouth() / cellSize) * cellSize
  const east = bounds.getEast()
  const north = bounds.getNorth()

  // Limit number of cells for performance
  const maxCells = 200
  const cols = Math.min(Math.ceil((east - west) / cellSize), 20)
  const rows = Math.min(Math.ceil((north - south) / cellSize), 10)
  const actualCols = Math.min(cols, maxCells / rows)

  const features: GeoJSON.Feature[] = []

  // Find nearest commune for labeling
  function nearestCommune(lat: number, lng: number): string {
    let minDist = Infinity
    let nearest = 'Cadastre'
    for (const c of TOGO_COMMUNES_GRID) {
      const d = Math.pow(c.lat - lat, 2) + Math.pow(c.lng - lng, 2)
      if (d < minDist) {
        minDist = d
        nearest = c.name
      }
    }
    return nearest
  }

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < actualCols; c++) {
      const lng = west + c * cellSize
      const lat = south + r * cellSize
      const commune = nearestCommune(lat + cellSize / 2, lng + cellSize / 2)
      const sheetNum = (r + 1) * 10 + (c + 1)
      const sheetRef = `${commune.substring(0, 4).toUpperCase()}-${sheetNum.toString().padStart(2, '0')}`

      features.push({
        type: 'Feature',
        properties: {
          reference: sheetRef,
          commune,
          scale: '1/2000',
          area: `${(cellSize * 111).toFixed(1)} km²`,
        },
        geometry: {
          type: 'Polygon',
          coordinates: [[[lng, lat], [lng + cellSize, lat], [lng + cellSize, lat + cellSize], [lng, lat + cellSize], [lng, lat]]],
        },
      })
    }
  }

  return L.geoJSON(
    { type: 'FeatureCollection', features } as any,
    {
      style: {
        color: '#7c3aed',
        weight: 1.5,
        fillColor: '#a78bfa',
        fillOpacity: 0.08,
        dashArray: '4 2',
      },
      onEachFeature: (feature, layer) => {
        const props = feature.properties || {}
        layer.bindPopup(`
          <div style="min-width:180px;font-family:inherit;">
            <div style="font-weight:600;font-size:13px;color:#6d28d9;margin-bottom:6px;display:flex;align-items:center;gap:6px;">
              <span style="display:inline-flex;align-items:center;justify-content:center;width:22px;height:22px;border-radius:6px;background:#ede9fe;color:#6d28d9;font-size:10px;">P</span>
              Planche ${escapeHtml(props.reference)}
            </div>
            <div style="display:grid;grid-template-columns:auto 1fr;gap:4px 10px;font-size:12px;color:#334155;">
              <span style="color:#64748b;">Commune</span><span style="font-weight:500;">${escapeHtml(props.commune)}</span>
              <span style="color:#64748b;">Échelle</span><span style="font-weight:500;">${props.scale}</span>
              <span style="color:#64748b;">Surface</span><span style="font-weight:500;">${props.area}</span>
            </div>
            <div style="margin-top:6px;font-size:11px;color:#94a3b8;">
              Planche du découpage cadastral
            </div>
          </div>
        `)
        // Add tooltip with sheet reference
        if (layer instanceof L.Polygon) {
          layer.bindTooltip(props.reference, {
            permanent: false,
            direction: 'center',
            className: 'planche-tooltip',
          })
        }
      },
    }
  )
}

// Generate sections (larger grid, ~5km x 5km)
function generateSectionsGrid(bounds: L.LatLngBounds): L.GeoJSON {
  const cellSize = 0.05 // ~5.5km
  const west = Math.floor(bounds.getWest() / cellSize) * cellSize
  const south = Math.floor(bounds.getSouth() / cellSize) * cellSize
  const east = bounds.getEast()
  const north = bounds.getNorth()

  const features: GeoJSON.Feature[] = []
  for (let lat = south; lat < north; lat += cellSize) {
    for (let lng = west; lng < east; lng += cellSize) {
      const sectionNum = Math.floor(lng * 100) + Math.floor(lat * 100)
      features.push({
        type: 'Feature',
        properties: {
          reference: `SEC-${Math.abs(sectionNum)}`,
        },
        geometry: {
          type: 'Polygon',
          coordinates: [[[lng, lat], [lng + cellSize, lat], [lng + cellSize, lat + cellSize], [lng, lat + cellSize], [lng, lat]]],
        },
      })
    }
  }

  return L.geoJSON(
    { type: 'FeatureCollection', features } as any,
    {
      style: {
        color: '#0891b2',
        weight: 2,
        fillColor: '#67e8f9',
        fillOpacity: 0.05,
      },
      onEachFeature: (feature, layer) => {
        const ref = feature.properties?.reference || 'Section'
        layer.bindPopup(`
          <div style="min-width:150px;font-family:inherit;">
            <div style="font-weight:600;font-size:13px;color:#0e7490;margin-bottom:4px;">
              Section ${escapeHtml(ref)}
            </div>
            <div style="font-size:12px;color:#64748b;">Section cadastrale</div>
          </div>
        `)
        if (layer instanceof L.Polygon) {
          layer.bindTooltip(ref, { permanent: false, direction: 'center' })
        }
      },
    }
  )
}

// Generate commune boundaries (simplified rectangles around commune centers)
function generateCommunesLayer(): L.GeoJSON {
  const features: GeoJSON.Feature[] = TOGO_COMMUNES_GRID.map((c, i) => {
    const size = 0.08
    return {
      type: 'Feature' as const,
      properties: { name: c.name, population: Math.floor(50000 + Math.random() * 500000) },
      geometry: {
        type: 'Polygon' as const,
        coordinates: [[[c.lng - size, c.lat - size], [c.lng + size, c.lat - size], [c.lng + size, c.lat + size], [c.lng - size, c.lat + size], [c.lng - size, c.lat - size]]],
      },
    }
  })

  return L.geoJSON(
    { type: 'FeatureCollection', features } as any,
    {
      style: {
        color: '#dc2626',
        weight: 2.5,
        fillColor: '#fecaca',
        fillOpacity: 0.1,
        dashArray: '6 3',
      },
      onEachFeature: (feature, layer) => {
        const name = feature.properties?.name || 'Commune'
        const pop = feature.properties?.population || 0
        layer.bindPopup(`
          <div style="min-width:180px;font-family:inherit;">
            <div style="font-weight:600;font-size:14px;color:#b91c1c;margin-bottom:6px;display:flex;align-items:center;gap:6px;">
              <span style="display:inline-flex;align-items:center;justify-content:center;width:22px;height:22px;border-radius:6px;background:#fee2e2;color:#b91c1c;font-size:11px;">C</span>
              Commune de ${escapeHtml(name)}
            </div>
            <div style="display:grid;grid-template-columns:auto 1fr;gap:4px 10px;font-size:12px;color:#334155;">
              <span style="color:#64748b;">Type</span><span style="font-weight:500;">Commune urbaine</span>
              <span style="color:#64748b;">Population (est.)</span><span style="font-weight:500;">${pop.toLocaleString('fr-FR')} hab.</span>
              <span style="color:#64748b;">Région</span><span style="font-weight:500;">Togo</span>
            </div>
          </div>
        `)
        if (layer instanceof L.Polygon) {
          layer.bindTooltip(name, { permanent: false, direction: 'center', className: 'commune-tooltip' })
        }
      },
    }
  )
}

// ----------------------------------------------------------------------------
// Inner component (real implementation, SSR disabled)
// ----------------------------------------------------------------------------
function GeoportalInner() {
  const [parcelles, setParcelles] = useState<Parcelle[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [search, setSearch] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [communeFilter, setCommuneFilter] = useState<string>('all')

  const [selectedParcelle, setSelectedParcelle] = useState<Parcelle | null>(null)
  const [detailOpen, setDetailOpen] = useState(false)

  // Layer control state
  const [activeBasemap, setActiveBasemap] = useState<string>('osm')
  const [visibleOverlays, setVisibleOverlays] = useState<Set<string>>(
    () => new Set(OVERLAYS.filter((o) => o.defaultVisible).map((o) => o.id))
  )
  const [layerPanelOpen, setLayerPanelOpen] = useState(false)
  const [satelliteLabelsVisible, setSatelliteLabelsVisible] = useState(false)

  // Leaflet refs
  const mapContainerRef = useRef<HTMLDivElement | null>(null)
  const mapRef = useRef<L.Map | null>(null)
  const parcelsLayerRef = useRef<L.LayerGroup | null>(null)
  const layerRefsMap = useRef<Map<string, L.Polygon>>(new Map())
  const selectedIdRef = useRef<string | null>(null)

  // Basemap layers refs
  const basemapLayersRef = useRef<Map<string, L.TileLayer>>(new Map())
  const activeBasemapRef = useRef<L.TileLayer | null>(null)
  const satelliteLabelsRef = useRef<L.TileLayer | null>(null)

  // Overlay layers refs
  const overlayLayersRef = useRef<Map<string, L.LayerGroup | L.GeoJSON | null>>(new Map())
  const planchesLayerRef = useRef<L.GeoJSON | null>(null)
  const sectionsLayerRef = useRef<L.GeoJSON | null>(null)
  const communesLayerRef = useRef<L.GeoJSON | null>(null)

  // Debounce search input
  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search.trim()), 350)
    return () => clearTimeout(t)
  }, [search])

  // Fetch parcelles
  useEffect(() => {
    let cancelled = false
    const controller = new AbortController()
    const params = new URLSearchParams()
    if (debouncedSearch) params.set('search', debouncedSearch)
    if (communeFilter && communeFilter !== 'all') params.set('commune', communeFilter)
    params.set('limit', '500')

    fetch(`/api/parcelles?${params.toString()}`, { signal: controller.signal })
      .then((r) => {
        if (!r.ok) throw new Error('HTTP ' + r.status)
        return r.json()
      })
      .then((data: { parcelles: Parcelle[] }) => {
        if (cancelled) return
        setParcelles(data.parcelles || [])
        setError(null)
      })
      .catch((e) => {
        if (cancelled || e?.name === 'AbortError') return
        console.error(e)
        setError('Impossible de charger les parcelles.')
        setParcelles([])
      })
      .finally(() => !cancelled && setLoading(false))

    return () => {
      cancelled = true
      controller.abort()
    }
  }, [debouncedSearch, communeFilter])

  // Build list of communes from all parcelles (independent of current filter would be ideal,
  // but for UX simplicity we derive from current dataset)
  const communes = useMemo(() => {
    const set = new Set<string>()
    parcelles.forEach((p) => p.commune && set.add(p.commune))
    return Array.from(set).sort((a, b) => a.localeCompare(b))
  }, [parcelles])

  // Stats
  const stats = useMemo(() => {
    const total = parcelles.length
    const totalCommunes = new Set(parcelles.map((p) => p.commune).filter(Boolean)).size
    const traites = parcelles.filter((p) => p.statut === 'TRAITE' || p.statut === 'VALIDE').length
    return { total, totalCommunes, traites }
  }, [parcelles])

  // Fly to a parcelle, open its popup, and open detail panel
  const selectParcelle = useCallback((p: Parcelle) => {
    setSelectedParcelle(p)
    setDetailOpen(true)

    const map = mapRef.current
    if (!map) return
    const target: L.LatLngExpression = [p.centerLat, p.centerLng]
    map.flyTo(target, Math.max(map.getZoom(), 15), { duration: 0.8 })

    // open popup on the layer if possible
    const layer = layerRefsMap.current.get(p.id)
    if (layer) {
      try {
        ;(layer as any).openPopup?.()
      } catch {
        /* ignore */
      }
    }
  }, [])

  const focusParcelleOnly = useCallback((p: Parcelle) => {
    const map = mapRef.current
    if (!map) return
    map.flyTo([p.centerLat, p.centerLng], Math.max(map.getZoom(), 15), { duration: 0.8 })
    const layer = layerRefsMap.current.get(p.id)
    if (layer) {
      try {
        ;(layer as any).openPopup?.()
      } catch {
        /* ignore */
      }
    }
  }, [])

  // Initialize Leaflet map once
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return

    const map = L.map(mapContainerRef.current, {
      center: [8.5, 0.8],
      zoom: 7,
      scrollWheelZoom: true,
      zoomControl: true,
    })

    // Create all basemap tile layers (only show the active one)
    BASEMAPS.forEach((bm) => {
      const options: L.TileLayerOptions = {
        attribution: bm.attribution,
        maxZoom: bm.maxZoom,
      }
      if (bm.subdomains) (options as any).subdomains = bm.subdomains
      const layer = L.tileLayer(bm.url, options)
      basemapLayersRef.current.set(bm.id, layer)
      if (bm.id === activeBasemap) {
        layer.addTo(map)
        activeBasemapRef.current = layer
      }
    })

    // Satellite labels overlay (initially hidden)
    const labelsLayer = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}', {
      attribution: '© Esri',
      maxZoom: 19,
      pane: 'overlayPane',
    })
    satelliteLabelsRef.current = labelsLayer

    // Create overlay layers
    // 1. Planches (generated dynamically based on current bounds - will be updated on move)
    const planchesGroup = L.layerGroup().addTo(map)
    overlayLayersRef.current.set('planches', planchesGroup)
    if (!visibleOverlays.has('planches')) map.removeLayer(planchesGroup)

    // 2. Sections
    const sectionsGroup = L.layerGroup().addTo(map)
    overlayLayersRef.current.set('sections', sectionsGroup)
    if (!visibleOverlays.has('sections')) map.removeLayer(sectionsGroup)

    // 3. Communes (static, generated once)
    const communesLayer = generateCommunesLayer()
    communesLayerRef.current = communesLayer
    overlayLayersRef.current.set('communes', communesLayer)
    if (visibleOverlays.has('communes')) communesLayer.addTo(map)

    // 4. Quartiers (reuse a simulated layer based on parcelles quartiers)
    // We'll use the parcels layer as quartier proxy when toggled
    overlayLayersRef.current.set('quartiers', null) // handled via parcelle styling

    // Parcels layer (parcelles)
    const parcelsLayer = L.layerGroup()
    parcelsLayerRef.current = parcelsLayer
    if (visibleOverlays.has('parcelles')) parcelsLayer.addTo(map)

    mapRef.current = map

    // Generate planches/sections based on initial view
    const updatePlanchesAndSections = () => {
      const bounds = map.getBounds()

      // Update planches
      const planchesGroup = overlayLayersRef.current.get('planches') as L.LayerGroup | null
      if (planchesGroup) {
        planchesGroup.clearLayers()
        const newPlanches = generatePlanchesGrid(bounds)
        planchesLayerRef.current = newPlanches
        newPlanches.addTo(planchesGroup)
      }

      // Update sections
      const sectionsGroup = overlayLayersRef.current.get('sections') as L.LayerGroup | null
      if (sectionsGroup) {
        sectionsGroup.clearLayers()
        const newSections = generateSectionsGrid(bounds)
        sectionsLayerRef.current = newSections
        newSections.addTo(sectionsGroup)
      }
    }
    updatePlanchesAndSections()

    // Debounced move handler to regenerate planches
    let moveTimeout: ReturnType<typeof setTimeout> | null = null
    map.on('moveend', () => {
      if (moveTimeout) clearTimeout(moveTimeout)
      moveTimeout = setTimeout(updatePlanchesAndSections, 500)
    })

    // Cleanup on unmount
    return () => {
      map.remove()
      mapRef.current = null
      parcelsLayerRef.current = null
      layerRefsMap.current.clear()
      basemapLayersRef.current.clear()
      activeBasemapRef.current = null
      satelliteLabelsRef.current = null
      overlayLayersRef.current.clear()
      planchesLayerRef.current = null
      sectionsLayerRef.current = null
      communesLayerRef.current = null
    }
  }, [])

  // Switch active basemap when activeBasemap changes
  useEffect(() => {
    const map = mapRef.current
    if (!map) return

    // Remove current active basemap
    if (activeBasemapRef.current) {
      map.removeLayer(activeBasemapRef.current)
    }

    // Add new basemap
    const newLayer = basemapLayersRef.current.get(activeBasemap)
    if (newLayer) {
      newLayer.addTo(map)
      newLayer.bringToBack()
      activeBasemapRef.current = newLayer
    }
  }, [activeBasemap])

  // Toggle satellite labels overlay
  useEffect(() => {
    const map = mapRef.current
    const labelsLayer = satelliteLabelsRef.current
    if (!map || !labelsLayer) return

    if (satelliteLabelsVisible) {
      labelsLayer.addTo(map)
      labelsLayer.bringToFront()
    } else {
      map.removeLayer(labelsLayer)
    }
  }, [satelliteLabelsVisible])

  // Toggle overlay layers visibility
  useEffect(() => {
    const map = mapRef.current
    if (!map) return

    OVERLAYS.forEach((ov) => {
      const layer = overlayLayersRef.current.get(ov.id)
      const shouldShow = visibleOverlays.has(ov.id)

      if (ov.id === 'parcelles') {
        const parcelsLayer = parcelsLayerRef.current
        if (!parcelsLayer) return
        if (shouldShow && !map.hasLayer(parcelsLayer)) {
          parcelsLayer.addTo(map)
        } else if (!shouldShow && map.hasLayer(parcelsLayer)) {
          map.removeLayer(parcelsLayer)
        }
      } else if (layer) {
        if (shouldShow && !map.hasLayer(layer)) {
          ;(layer as any).addTo(map)
        } else if (!shouldShow && map.hasLayer(layer)) {
          map.removeLayer(layer as any)
        }
      }
    })
  }, [visibleOverlays])

  // Re-render parcelle polygons whenever data changes
  useEffect(() => {
    const map = mapRef.current
    const layerGroup = parcelsLayerRef.current
    if (!map || !layerGroup) return

    // If parcelles layer is not visible, skip rendering
    if (!visibleOverlays.has('parcelles')) return

    // Clear existing
    layerGroup.clearLayers()
    layerRefsMap.current.clear()

    const bounds: L.LatLngBounds | null = null
    let hasValidGeometry = false
    const allBounds = L.latLngBounds([] as L.LatLngExpression[])

    parcelles.forEach((p) => {
      const geom = parseGeometry(p.geometry)
      if (!geom) {
        // Fallback: place a marker at center
        const marker = L.circleMarker([p.centerLat, p.centerLng], {
          radius: 5,
          color: '#059669',
          fillColor: '#10b981',
          fillOpacity: 0.9,
          weight: 2,
        })
        marker.bindPopup(buildPopupHtml(p))
        marker.on('click', () => {
          selectParcelle(p)
        })
        marker.addTo(layerGroup)
        layerRefsMap.current.set(p.id, marker as unknown as L.Polygon)
        allBounds.extend([p.centerLat, p.centerLng])
        hasValidGeometry = true
        return
      }

      const isSelected = selectedIdRef.current === p.id
      const polygon = L.geoJSON(geom, {
        style: {
          color: isSelected ? '#dc2626' : '#059669',
          weight: isSelected ? 3 : 2,
          fillColor: isSelected ? '#ef4444' : '#10b981',
          fillOpacity: isSelected ? 0.45 : 0.25,
        },
        pointToLayer: (_f, latlng) =>
          L.circleMarker(latlng, {
            radius: 5,
            color: isSelected ? '#dc2626' : '#059669',
            fillColor: isSelected ? '#ef4444' : '#10b981',
            fillOpacity: 0.9,
            weight: 2,
          }),
      }) as unknown as L.Polygon & { getBounds: () => L.LatLngBounds }

      polygon.bindPopup(buildPopupHtml(p))
      polygon.on('click', () => {
        selectParcelle(p)
      })

      polygon.addTo(layerGroup)
      // store first sub-layer for restyling / bounds
      layerRefsMap.current.set(p.id, polygon)

      try {
        const b = polygon.getBounds()
        if (b && b.isValid()) {
          allBounds.extend(b)
          hasValidGeometry = true
        }
      } catch {
        /* ignore */
      }
    })

    void bounds
    // Fit bounds to show all parcelles (only if there are some and not too many for performance)
    if (hasValidGeometry && allBounds.isValid() && parcelles.length > 0) {
      try {
        map.fitBounds(allBounds, { padding: [40, 40], maxZoom: 15 })
      } catch {
        /* ignore */
      }
    }
  }, [parcelles])

  // Restyle selected parcelle when selectedParcelle changes
  useEffect(() => {
    selectedIdRef.current = selectedParcelle?.id ?? null
    layerRefsMap.current.forEach((layer, id) => {
      const isSelected = id === selectedParcelle?.id
      try {
        ;(layer as any).setStyle?.({
          color: isSelected ? '#dc2626' : '#059669',
          weight: isSelected ? 3 : 2,
          fillColor: isSelected ? '#ef4444' : '#10b981',
          fillOpacity: isSelected ? 0.45 : 0.25,
        })
      } catch {
        /* ignore */
      }
    })
  }, [selectedParcelle])

  const toggleOverlay = useCallback((id: string) => {
    setVisibleOverlays((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }, [])

  const handleClearFilters = () => {
    setSearch('')
    setCommuneFilter('all')
    setLoading(true)
    setError(null)
  }

  const activeBasemapConfig = BASEMAPS.find((b) => b.id === activeBasemap) || BASEMAPS[0]

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-sm">
              <LandPlot className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
                Géoportail Cadastral
              </h1>
              <p className="text-sm text-slate-500">
                Visualisation interactive des parcelles géoréférencées du Togo
              </p>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2 text-xs text-slate-500">
          <activeBasemapConfig.icon className="h-4 w-4" />
          <span>Fond de carte : {activeBasemapConfig.label}</span>
        </div>
      </div>

      {/* Stats row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard
          icon={<LandPlot className="h-4 w-4" />}
          label="Parcelles affichées"
          value={stats.total}
          accent="emerald"
          loading={loading}
        />
        <StatCard
          icon={<Building2 className="h-4 w-4" />}
          label="Communes couvertes"
          value={stats.totalCommunes}
          accent="teal"
          loading={loading}
        />
        <StatCard
          icon={<CheckCircle2 className="h-4 w-4" />}
          label="Parcelles traitées / validées"
          value={stats.traites}
          accent="green"
          loading={loading}
        />
      </div>

      {/* Search & filter bar */}
      <Card className="border-slate-200 shadow-sm">
        <CardContent className="p-4">
          <div className="flex flex-col md:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <Input
                placeholder="Rechercher par référence, propriétaire, commune ou quartier…"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value)
                  setLoading(true)
                  setError(null)
                }}
                className="pl-9 bg-white"
              />
            </div>
            <div className="flex items-center gap-2">
              <Filter className="h-4 w-4 text-slate-400 hidden sm:block" />
              <Select
                value={communeFilter}
                onValueChange={(v) => {
                  setCommuneFilter(v)
                  setLoading(true)
                  setError(null)
                }}
              >
                <SelectTrigger className="w-full md:w-60 bg-white">
                  <SelectValue placeholder="Toutes les communes" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Toutes les communes</SelectItem>
                  {communes.map((c) => (
                    <SelectItem key={c} value={c}>
                      {c}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {(search || communeFilter !== 'all') && (
                <Button
                  variant="outline"
                  size="icon"
                  onClick={handleClearFilters}
                  title="Réinitialiser les filtres"
                >
                  <X className="h-4 w-4" />
                </Button>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Map + List grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Map */}
        <Card className="lg:col-span-2 border-slate-200 shadow-sm overflow-hidden">
          <CardHeader className="pb-3 flex flex-row items-center justify-between space-y-0">
            <CardTitle className="text-base font-medium text-slate-700 flex items-center gap-2">
              <MapPin className="h-4 w-4 text-emerald-600" />
              Carte interactive
            </CardTitle>
            <Badge variant="outline" className="text-slate-500 font-normal">
              {parcelles.length} parcelle{parcelles.length > 1 ? 's' : ''} affichée
              {parcelles.length > 1 ? 's' : ''}
            </Badge>
          </CardHeader>
          <CardContent className="p-0">
            <div className="relative">
              <div
                ref={mapContainerRef}
                className="h-[500px] md:h-[600px] w-full rounded-b-lg border-t border-slate-200 z-0"
              />
              {/* Layer Control Panel */}
              <div className="absolute top-3 right-3 z-[1000]">
                <div className="bg-white rounded-lg shadow-lg border border-slate-200 overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setLayerPanelOpen(!layerPanelOpen)}
                    className="flex items-center gap-2 px-3 py-2 hover:bg-slate-50 transition-colors w-full"
                  >
                    <Layers className="h-4 w-4 text-emerald-600" />
                    <span className="text-xs font-semibold text-slate-700">Couches</span>
                    <ChevronDown className={cn('h-3.5 w-3.5 text-slate-400 transition-transform ml-auto', layerPanelOpen && 'rotate-180')} />
                  </button>
                  {layerPanelOpen && (
                    <div className="border-t border-slate-100 max-h-[480px] overflow-y-auto">
                      {/* Basemaps section */}
                      <div className="p-2.5">
                        <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1.5 px-1">Fonds de carte</div>
                        <div className="space-y-0.5">
                          {BASEMAPS.filter((b) => b.id !== 'esri-imagery-labels').map((bm) => (
                            <button
                              key={bm.id}
                              type="button"
                              onClick={() => setActiveBasemap(bm.id)}
                              className={cn(
                                'w-full flex items-start gap-2 px-2 py-1.5 rounded-md text-left transition-colors',
                                activeBasemap === bm.id
                                  ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
                                  : 'hover:bg-slate-50 text-slate-700'
                              )}
                            >
                              <bm.icon className={cn('h-4 w-4 shrink-0 mt-0.5', activeBasemap === bm.id ? 'text-emerald-600' : 'text-slate-400')} />
                              <div className="min-w-0 flex-1">
                                <div className="text-xs font-medium truncate">{bm.label}</div>
                                <div className="text-[10px] text-slate-400 truncate">{bm.description}</div>
                              </div>
                              {activeBasemap === bm.id && (
                                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0 mt-0.5" />
                              )}
                            </button>
                          ))}
                        </div>
                      </div>
                      {/* Satellite labels toggle */}
                      <div className="border-t border-slate-100 p-2.5">
                        <button
                          type="button"
                          onClick={() => setSatelliteLabelsVisible(!satelliteLabelsVisible)}
                          className="w-full flex items-center gap-2 px-2 py-1.5 rounded-md hover:bg-slate-50 transition-colors"
                        >
                          <div className={cn(
                            'w-7 h-4 rounded-full transition-colors flex items-center',
                            satelliteLabelsVisible ? 'bg-emerald-500' : 'bg-slate-300'
                          )}>
                            <div className={cn(
                              'w-3 h-3 rounded-full bg-white transition-transform mx-0.5',
                              satelliteLabelsVisible && 'translate-x-3'
                            )} />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="text-xs font-medium text-slate-700">Légendes lieu</div>
                            <div className="text-[10px] text-slate-400">Noms sur satellite</div>
                          </div>
                        </button>
                      </div>
                      {/* Overlays section */}
                      <div className="border-t border-slate-100 p-2.5">
                        <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1.5 px-1">Couches thématiques</div>
                        <div className="space-y-0.5">
                          {OVERLAYS.map((ov) => {
                            const isVisible = visibleOverlays.has(ov.id)
                            return (
                              <button
                                key={ov.id}
                                type="button"
                                onClick={() => toggleOverlay(ov.id)}
                                className={cn(
                                  'w-full flex items-start gap-2 px-2 py-1.5 rounded-md text-left transition-colors',
                                  isVisible ? 'bg-emerald-50/50' : 'hover:bg-slate-50'
                                )}
                              >
                                <div className={cn(
                                  'w-4 h-4 rounded border-2 flex items-center justify-center shrink-0 mt-0.5 transition-colors',
                                  isVisible ? 'bg-emerald-500 border-emerald-500' : 'border-slate-300 bg-white'
                                )}>
                                  {isVisible && <CheckCircle2 className="h-3 w-3 text-white" />}
                                </div>
                                <ov.icon className={cn('h-4 w-4 shrink-0 mt-0.5', isVisible ? 'text-emerald-600' : 'text-slate-400')} />
                                <div className="min-w-0 flex-1">
                                  <div className={cn('text-xs font-medium truncate', isVisible ? 'text-emerald-700' : 'text-slate-700')}>{ov.label}</div>
                                  <div className="text-[10px] text-slate-400 truncate">{ov.description}</div>
                                </div>
                              </button>
                            )
                          })}
                        </div>
                      </div>
                      {/* Legend hint */}
                      <div className="border-t border-slate-100 p-2.5 bg-slate-50/50">
                        <div className="flex items-center gap-2">
                          <div className="flex items-center gap-1">
                            <div className="w-3 h-3 rounded bg-emerald-500 border border-emerald-600" />
                            <span className="text-[10px] text-slate-500">Parcelle</span>
                          </div>
                          <div className="flex items-center gap-1">
                            <div className="w-3 h-3 rounded border-2 border-violet-500 border-dashed" />
                            <span className="text-[10px] text-slate-500">Planche</span>
                          </div>
                          <div className="flex items-center gap-1">
                            <div className="w-3 h-3 rounded border-2 border-cyan-600" />
                            <span className="text-[10px] text-slate-500">Section</span>
                          </div>
                          <div className="flex items-center gap-1">
                            <div className="w-3 h-3 rounded border-2 border-red-600 border-dashed" />
                            <span className="text-[10px] text-slate-500">Commune</span>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
              {/* Active layers badges */}
              <div className="absolute top-3 left-3 z-[1000] flex flex-wrap gap-1.5 max-w-[60%]">
                {visibleOverlays.size > 0 && (
                  <div className="flex items-center gap-1.5 bg-white/90 backdrop-blur rounded-full px-2.5 py-1 shadow-md border border-slate-200">
                    <Eye className="h-3 w-3 text-emerald-600" />
                    <span className="text-[10px] font-medium text-slate-600">
                      {Array.from(visibleOverlays).map((id) => OVERLAYS.find((o) => o.id === id)?.label.split(' ')[0]).join(' · ')}
                    </span>
                  </div>
                )}
              </div>
              {loading && (
                <div className="absolute inset-0 flex items-center justify-center bg-white/60 backdrop-blur-sm rounded-b-lg">
                  <div className="flex flex-col items-center gap-2 text-slate-600">
                    <Loader2 className="h-6 w-6 animate-spin text-emerald-600" />
                    <span className="text-sm font-medium">Chargement des parcelles…</span>
                  </div>
                </div>
              )}
              {!loading && parcelles.length === 0 && !error && (
                <div className="absolute inset-0 flex items-center justify-center bg-white/70 backdrop-blur-sm rounded-b-lg pointer-events-none">
                  <div className="flex flex-col items-center gap-2 text-slate-500">
                    <MapPin className="h-8 w-8 opacity-40" />
                    <span className="text-sm font-medium">Aucune parcelle trouvée</span>
                  </div>
                </div>
              )}
              {error && (
                <div className="absolute inset-0 flex items-center justify-center bg-white/70 backdrop-blur-sm rounded-b-lg">
                  <span className="text-sm text-red-600 font-medium">{error}</span>
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Parcelle list */}
        <Card className="border-slate-200 shadow-sm flex flex-col max-h-[660px]">
          <CardHeader className="pb-3 flex flex-row items-center justify-between space-y-0">
            <CardTitle className="text-base font-medium text-slate-700 flex items-center gap-2">
              <Building2 className="h-4 w-4 text-emerald-600" />
              Liste des parcelles
            </CardTitle>
            <Badge variant="secondary" className="bg-emerald-50 text-emerald-700 border-emerald-200">
              {parcelles.length}
            </Badge>
          </CardHeader>
          <CardContent className="p-0 flex-1 overflow-hidden">
            <ScrollArea className="h-[560px]">
              {loading && (
                <div className="flex flex-col items-center gap-2 py-12 text-slate-500">
                  <Loader2 className="h-5 w-5 animate-spin text-emerald-600" />
                  <span className="text-xs">Chargement…</span>
                </div>
              )}
              {!loading && parcelles.length === 0 && (
                <div className="flex flex-col items-center gap-2 py-12 text-slate-400 px-6 text-center">
                  <Building2 className="h-8 w-8 opacity-40" />
                  <span className="text-sm">Aucune parcelle ne correspond à votre recherche.</span>
                </div>
              )}
              <ul className="divide-y divide-slate-100">
                {parcelles.map((p) => (
                  <li key={p.id}>
                    <button
                      type="button"
                      onClick={() => focusParcelleOnly(p)}
                      onDoubleClick={() => selectParcelle(p)}
                      className={cn(
                        'w-full text-left px-4 py-3 hover:bg-emerald-50/60 transition-colors group focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40',
                        selectedParcelle?.id === p.id && 'bg-emerald-50'
                      )}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-sm font-semibold text-slate-800 truncate">
                              {p.reference}
                            </span>
                            <LocateFixed className="h-3 w-3 text-slate-300 group-hover:text-emerald-500 transition-colors" />
                          </div>
                          <div className="mt-0.5 flex items-center gap-1 text-xs text-slate-500">
                            <MapPin className="h-3 w-3 shrink-0" />
                            <span className="truncate">
                              {p.commune}
                              {p.quartier ? ` · ${p.quartier}` : ''}
                            </span>
                          </div>
                          <div className="mt-1 flex items-center gap-3 text-[11px] text-slate-400">
                            <span className="inline-flex items-center gap-1">
                              <Ruler className="h-3 w-3" />
                              {p.superficie.toLocaleString('fr-FR')} m²
                            </span>
                            {p.operationType && (
                              <span className="inline-flex items-center gap-1 truncate">
                                <Layers className="h-3 w-3" />
                                <span className="truncate">{p.operationType}</span>
                              </span>
                            )}
                          </div>
                        </div>
                        <StatusBadge statut={p.statut} className="shrink-0" />
                      </div>
                      <div className="mt-1.5 flex items-center justify-between">
                        <span className="text-[11px] text-slate-400 inline-flex items-center gap-1">
                          <User className="h-3 w-3" />
                          {p.geometre?.user?.name || '—'}
                        </span>
                        <span
                          role="button"
                          tabIndex={0}
                          onClick={(e) => {
                            e.stopPropagation()
                            selectParcelle(p)
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault()
                              e.stopPropagation()
                              selectParcelle(p)
                            }
                          }}
                          className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 hover:text-emerald-800 cursor-pointer"
                        >
                          <Maximize2 className="h-3 w-3" />
                          Détails
                        </span>
                      </div>
                    </button>
                  </li>
                ))}
              </ul>
            </ScrollArea>
          </CardContent>
        </Card>
      </div>

      {/* Detail dialog */}
      <Dialog open={detailOpen} onOpenChange={setDetailOpen}>
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-slate-900">
              <LandPlot className="h-5 w-5 text-emerald-600" />
              Parcelle {selectedParcelle?.reference}
            </DialogTitle>
            <DialogDescription className="sr-only">
              Détails de la parcelle {selectedParcelle?.reference}
            </DialogDescription>
          </DialogHeader>

          {selectedParcelle && (
            <div className="space-y-5">
              {/* Key info grid */}
              <div className="grid grid-cols-2 gap-3">
                <DetailItem icon={<Ruler className="h-3.5 w-3.5" />} label="Superficie">
                  {selectedParcelle.superficie.toLocaleString('fr-FR')} m²
                </DetailItem>
                <DetailItem icon={<Building2 className="h-3.5 w-3.5" />} label="Commune">
                  {selectedParcelle.commune}
                </DetailItem>
                <DetailItem icon={<MapPin className="h-3.5 w-3.5" />} label="Quartier">
                  {selectedParcelle.quartier || '—'}
                </DetailItem>
                <DetailItem icon={<User className="h-3.5 w-3.5" />} label="Propriétaire">
                  {selectedParcelle.proprietaire || '—'}
                </DetailItem>
                <DetailItem icon={<Layers className="h-3.5 w-3.5" />} label="Opération">
                  {selectedParcelle.operationType || '—'}
                </DetailItem>
                <DetailItem icon={<User className="h-3.5 w-3.5" />} label="Géomètre">
                  {selectedParcelle.geometre?.user?.name || '—'}
                </DetailItem>
                <DetailItem icon={<Calendar className="h-3.5 w-3.5" />} label="Date d'opération">
                  {selectedParcelle.dateOperation ? formatDate(selectedParcelle.dateOperation) : '—'}
                </DetailItem>
                <DetailItem icon={<MapPin className="h-3.5 w-3.5" />} label="Coordonnées (centre)">
                  {selectedParcelle.centerLat.toFixed(5)}, {selectedParcelle.centerLng.toFixed(5)}
                </DetailItem>
              </div>

              {/* Statut */}
              <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-4 py-3">
                <span className="text-xs font-medium text-slate-500 uppercase tracking-wide">
                  Statut actuel
                </span>
                <StatusBadge statut={selectedParcelle.statut} />
              </div>

              {/* Operations history */}
              <div>
                <div className="flex items-center gap-2 mb-2">
                  <Calendar className="h-4 w-4 text-emerald-600" />
                  <h4 className="text-sm font-semibold text-slate-800">
                    Historique des opérations
                  </h4>
                  <Badge variant="outline" className="ml-auto text-slate-500 font-normal">
                    {selectedParcelle.operations?.length ?? 0} opération
                    {(selectedParcelle.operations?.length ?? 0) > 1 ? 's' : ''}
                  </Badge>
                </div>
                <div className="rounded-lg border border-slate-200 overflow-hidden">
                  <table className="w-full text-sm">
                    <thead className="bg-slate-50 text-xs text-slate-500 uppercase tracking-wide">
                      <tr>
                        <th className="text-left font-medium px-3 py-2">Date</th>
                        <th className="text-left font-medium px-3 py-2">Opération</th>
                        <th className="text-left font-medium px-3 py-2">Géomètre</th>
                        <th className="text-left font-medium px-3 py-2">Statut</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {selectedParcelle.operations && selectedParcelle.operations.length > 0 ? (
                        selectedParcelle.operations.map((op) => (
                          <tr key={op.id} className="hover:bg-slate-50/60">
                            <td className="px-3 py-2 text-slate-700 whitespace-nowrap">
                              {formatDate(op.date)}
                            </td>
                            <td className="px-3 py-2 text-slate-700">{op.typeOperation}</td>
                            <td className="px-3 py-2 text-slate-700">{op.geometreNom || '—'}</td>
                            <td className="px-3 py-2">
                              <StatusBadge statut={op.statut} />
                            </td>
                          </tr>
                        ))
                      ) : (
                        <tr>
                          <td colSpan={4} className="px-3 py-6 text-center text-slate-400 text-sm">
                            Aucune opération enregistrée.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Actions */}
              <div className="flex justify-end gap-2 pt-1">
                <Button variant="outline" onClick={() => setDetailOpen(false)}>
                  Fermer
                </Button>
                <Button
                  className="bg-emerald-600 hover:bg-emerald-700 text-white"
                  onClick={() => {
                    if (!selectedParcelle) return
                    focusParcelleOnly(selectedParcelle)
                    setDetailOpen(false)
                  }}
                >
                  <MapPin className="h-4 w-4" />
                  Centrer sur la carte
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}

// ----------------------------------------------------------------------------
// Small sub-components
// ----------------------------------------------------------------------------
function StatCard({
  icon,
  label,
  value,
  accent,
  loading,
}: {
  icon: React.ReactNode
  label: string
  value: number
  accent: 'emerald' | 'teal' | 'green'
  loading?: boolean
}) {
  const accents: Record<string, string> = {
    emerald: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
    teal: 'bg-teal-50 text-teal-700 ring-teal-200',
    green: 'bg-green-50 text-green-700 ring-green-200',
  }
  return (
    <Card className="border-slate-200 shadow-sm">
      <CardContent className="p-4 flex items-center gap-4">
        <div
          className={cn(
            'flex h-11 w-11 items-center justify-center rounded-xl ring-1',
            accents[accent]
          )}
        >
          {icon}
        </div>
        <div className="min-w-0">
          <div className="text-xs font-medium text-slate-500 uppercase tracking-wide">
            {label}
          </div>
          <div className="text-2xl font-semibold text-slate-900 tabular-nums">
            {loading ? <Loader2 className="h-5 w-5 animate-spin text-slate-400" /> : value}
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

function DetailItem({
  icon,
  label,
  children,
}: {
  icon: React.ReactNode
  label: string
  children: React.ReactNode
}) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white px-3 py-2">
      <div className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wide text-slate-500">
        <span className="text-slate-400">{icon}</span>
        {label}
      </div>
      <div className="mt-0.5 text-sm font-medium text-slate-800 truncate">{children}</div>
    </div>
  )
}

// ----------------------------------------------------------------------------
// Dynamic export (SSR disabled) — this is what gets imported elsewhere
// ----------------------------------------------------------------------------
export const Geoportal = dynamic(
  () => Promise.resolve(GeoportalInner),
  {
    ssr: false,
    loading: () => (
      <div className="h-[600px] flex items-center justify-center bg-slate-50 rounded-lg border border-slate-200">
        <div className="flex flex-col items-center gap-2 text-slate-500">
          <Loader2 className="h-6 w-6 animate-spin text-emerald-600" />
          <span className="text-sm font-medium">Chargement de la carte…</span>
        </div>
      </div>
    ),
  }
)

export default Geoportal
