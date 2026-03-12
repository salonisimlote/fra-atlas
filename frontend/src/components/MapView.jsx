import { useEffect, useRef, useState } from 'react'
import api from '../api'

const TILE_LAYERS = {
  satellite: {
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    attribution: '© Esri',
  },
  terrain: {
    url: 'https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png',
    attribution: '© OpenTopoMap',
  },
  osm: {
    url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution: '© OpenStreetMap',
  },
}

const STATUS_COLORS = {
  Approved: '#27ae60',
  Pending: '#2980b9',
  Rejected: '#c0392b',
  Processing: '#f39c12',
}

export default function MapView({ stateFilter = 'all' }) {
  const mapRef = useRef(null)
  const leafletMap = useRef(null)
  const tileLayerRef = useRef(null)
  const markersRef = useRef([])
  const [activeLayer, setActiveLayer] = useState('satellite')
  const [features, setFeatures] = useState([])

  // ── Init map ────────────────────────────────────────────────────────────────
  useEffect(() => {
    if (leafletMap.current) return
    const L = window.L
    if (!L) {
      console.error('Leaflet not loaded — make sure leaflet.js script tag is in index.html')
      return
    }
    leafletMap.current = L.map(mapRef.current, { zoomControl: true }).setView([21, 83], 5)
    tileLayerRef.current = L.tileLayer(TILE_LAYERS.satellite.url, {
      attribution: TILE_LAYERS.satellite.attribution,
      maxZoom: 18,
    }).addTo(leafletMap.current)

    return () => {
      if (leafletMap.current) {
        leafletMap.current.remove()
        leafletMap.current = null
      }
    }
  }, [])

  // ── Fetch geospatial data ───────────────────────────────────────────────────
  useEffect(() => {
    api.get('/mapping')
      .then(({ data }) => {
        if (Array.isArray(data)) {
          setFeatures(data)
        } else if (data && Array.isArray(data.features)) {
          setFeatures(data.features)
        } else {
          setFeatures([])
        }
      })
      .catch(err => {
        console.error('Mapping fetch error:', err)
        setFeatures([])
      })
  }, [])

  // ── Render markers ──────────────────────────────────────────────────────────
  useEffect(() => {
    const L = window.L
    if (!leafletMap.current || !L) return

    // Clear old markers
    markersRef.current.forEach(m => {
      try { leafletMap.current.removeLayer(m) } catch {}
    })
    markersRef.current = []

    const filtered = stateFilter === 'all'
      ? features
      : features.filter(f =>
          f.properties?.state?.toLowerCase().replace(/\s/g, '') === stateFilter
        )

    filtered.forEach(f => {
      // Safety checks
      if (!f.geometry?.coordinates) return
      const [lng, lat] = f.geometry.coordinates
      if (!lat || !lng) return

      const p = f.properties || {}
      const color = STATUS_COLORS[p.status] || '#999'

      const icon = L.divIcon({
        className: '',
        html: `<div style="
          width:13px;height:13px;background:${color};
          border-radius:50%;border:2px solid white;
          box-shadow:0 2px 6px rgba(0,0,0,0.3)
        "></div>`,
        iconSize: [13, 13],
        iconAnchor: [6, 6],
      })

      const marker = L.marker([lat, lng], { icon })
        .bindPopup(`
          <div style="font-family:Syne,sans-serif;min-width:190px">
            <div style="font-weight:800;font-size:0.95rem;margin-bottom:4px">${p.name || '—'}</div>
            <div style="font-size:0.72rem;color:#666;margin-bottom:8px;font-family:'DM Mono',monospace">${p.id || ''}</div>
            <div style="font-size:0.8rem;line-height:1.7">
              <b>Village:</b> ${p.village || '—'}<br/>
              <b>Gram Panchayat:</b> ${p.gram_panchayat || '—'}<br/>
              <b>District:</b> ${p.district || '—'}<br/>
              <b>State:</b> ${p.state || '—'}<br/>
              <b>Area:</b> ${p.area_hectares || '—'} ha<br/>
            </div>
            <div style="margin-top:8px">
              <span style="
                background:${color}20;color:${color};
                padding:2px 9px;border-radius:10px;
                font-size:0.7rem;font-weight:700;font-family:'DM Mono',monospace
              ">${p.status || 'Unknown'}</span>
            </div>
          </div>
        `)
        .addTo(leafletMap.current)
      markersRef.current.push(marker)
    })
  }, [features, stateFilter])

  // ── Switch tile layer ───────────────────────────────────────────────────────
  const switchLayer = (key) => {
    const L = window.L
    if (!leafletMap.current || !L) return
    if (tileLayerRef.current) leafletMap.current.removeLayer(tileLayerRef.current)
    const cfg = TILE_LAYERS[key]
    tileLayerRef.current = L.tileLayer(cfg.url, {
      attribution: cfg.attribution,
      maxZoom: 18,
    }).addTo(leafletMap.current)
    setActiveLayer(key)
  }

  return (
    <div className="map-wrapper">
      <div ref={mapRef} style={{ height: '100%', width: '100%' }} />

      <div className="map-controls">
        {Object.keys(TILE_LAYERS).map(k => (
          <button
            key={k}
            className={`map-ctrl-btn${activeLayer === k ? ' active' : ''}`}
            onClick={() => switchLayer(k)}
          >
            {k === 'satellite' ? '🛰' : k === 'terrain' ? '🏔' : '🗺'}{' '}
            {k.charAt(0).toUpperCase() + k.slice(1)}
          </button>
        ))}
      </div>

      <div className="map-legend">
        <div className="legend-title">Claim Status</div>
        {Object.entries(STATUS_COLORS).map(([s, c]) => (
          <div key={s} className="legend-item">
            <div className="legend-dot" style={{ background: c }} />
            {s}
          </div>
        ))}
      </div>
    </div>
  )
}