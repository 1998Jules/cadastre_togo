'use client'

import { useEffect, useRef } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'

export function DxfMap({ geometry }: { geometry: string }) {
  const mapRef = useRef<HTMLDivElement>(null)
  const mapInstance = useRef<L.Map | null>(null)

  useEffect(() => {
    if (!mapRef.current) return

    // Fix default icon
    delete (L.Icon.Default.prototype as any)._getIconUrl
    L.Icon.Default.mergeOptions({
      iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
      iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
      shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
    })

    const map = L.map(mapRef.current, {
      center: [6.17, 1.35],
      zoom: 13,
      scrollWheelZoom: false,
    })

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '© OpenStreetMap',
      maxZoom: 19,
    }).addTo(map)

    mapInstance.current = map

    try {
      const geojson = JSON.parse(geometry)
      const layer = L.geoJSON(geojson, {
        style: { color: '#059669', weight: 2, fillColor: '#10b981', fillOpacity: 0.25 },
        pointToLayer: (_f, latlng) => L.circleMarker(latlng, { radius: 4, color: '#059669', fillColor: '#10b981', fillOpacity: 1 }),
      }).addTo(map)
      map.fitBounds(layer.getBounds(), { padding: [30, 30] })
    } catch (e) {
      console.error('Invalid geometry', e)
    }

    return () => {
      map.remove()
    }
  }, [geometry])

  return <div ref={mapRef} className="w-full h-64 rounded-lg border border-slate-200 overflow-hidden z-0" />
}
