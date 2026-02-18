import { useEffect, useState } from 'react'
import TopBar from '../components/TopBar'
import MapView from '../components/MapView'
import api from '../api'
import { useNavigate } from 'react-router-dom'

const STATE_FILTERS = [
  { key: 'all', label: 'All States' },
  { key: 'madhyapradesh', label: 'Madhya Pradesh' },
  { key: 'odisha', label: 'Odisha' },
  { key: 'tripura', label: 'Tripura' },
  { key: 'telangana', label: 'Telangana' },
]

function StatCard({ label, value, sub, color }) {
  return (
    <div className={`stat-card ${color}`}>
      <div className="stat-label">{label}</div>
      <div className="stat-value">{value}</div>
      <div className="stat-sub">{sub}</div>
    </div>
  )
}

function statusBadge(status) {
  const map = { Approved: 'approved', Pending: 'pending', Rejected: 'rejected', Processing: 'processing' }
  return <span className={`badge badge-${map[status] || 'pending'}`}>{status}</span>
}

export default function LiveMap() {
  const [stateFilter, setStateFilter] = useState('all')
  const [claims, setClaims] = useState([])
  const [stats, setStats] = useState({ approved: 0, pending: 0, area: 0, rejected: 0 })
  const navigate = useNavigate()

  useEffect(() => {
    api.get('/mapping')
      .then(({ data }) => {
        const features = data.features || []
        const approved  = features.filter(f => f.properties.status === 'Approved').length
        const pending   = features.filter(f => f.properties.status === 'Pending' || f.properties.status === 'Processing').length
        const rejected  = features.filter(f => f.properties.status === 'Rejected').length
        const area      = features.reduce((s, f) => s + (f.properties.area_hectares || 0), 0)
        setStats({ approved, pending, rejected, area: Math.round(area) })
        // Show most recent 8 as activity feed
        setClaims(features.slice(0, 8).map(f => f.properties))
      })
      .catch(console.error)
  }, [])

  return (
    <div className="page-wrapper">
      <TopBar breadcrumb="Dashboard / Live Map" title="Live Claim Map">
        <button className="btn btn-primary" onClick={() => navigate('/upload')}>
          + Upload FRA Doc
        </button>
      </TopBar>

      <div className="page-content">
        {/* Stats */}
        <div className="stats-grid">
          <StatCard label="Approved Claims" value={stats.approved.toLocaleString()} sub="Across all 4 states" color="green" />
          <StatCard label="Pending Review"  value={stats.pending.toLocaleString()}  sub="Awaiting decision"   color="blue"  />
          <StatCard label="Forest Area (ha)" value={stats.area > 0 ? stats.area.toLocaleString() : '—'} sub="Total claimed area" color="amber" />
          <StatCard label="Rejected Claims" value={stats.rejected.toLocaleString()} sub="Closed / appealed"  color="red"   />
        </div>

        {/* Map */}
        <div className="card">
          <div className="card-header">
            <div className="card-title">🗺️ Forest Rights Claims — Geospatial View</div>
            <div className="state-tabs">
              {STATE_FILTERS.map(f => (
                <button
                  key={f.key}
                  className={`state-tab${stateFilter === f.key ? ' active' : ''}`}
                  onClick={() => setStateFilter(f.key)}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>
          <div style={{ padding: 0 }}>
            <MapView stateFilter={stateFilter} />
          </div>
        </div>

        {/* Recent claims table */}
        <div className="card">
          <div className="card-header">
            <div className="card-title">📍 Recent Activity</div>
            <button className="btn btn-outline" onClick={() => navigate('/claims')} style={{ fontSize: '0.75rem', padding: '6px 12px' }}>
              View All →
            </button>
          </div>
          <table className="data-table">
            <thead>
              <tr>
                <th>Claimant</th>
                <th>Village</th>
                <th>State</th>
                <th>Area (ha)</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {claims.length === 0 ? (
                <tr><td colSpan={5}>
                  <div className="empty-state">
                    <div className="empty-state-icon">🗺️</div>
                    <div className="empty-state-title">No claims with GPS data yet</div>
                    <div className="empty-state-text">Upload FRA documents to populate the map</div>
                  </div>
                </td></tr>
              ) : claims.map((c, i) => (
                <tr key={i}>
                  <td><strong>{c.name || '—'}</strong></td>
                  <td>{c.village || '—'}</td>
                  <td>{c.state || '—'}</td>
                  <td style={{ fontFamily: "'DM Mono', monospace" }}>{c.area_hectares || '—'}</td>
                  <td>{statusBadge(c.status)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
