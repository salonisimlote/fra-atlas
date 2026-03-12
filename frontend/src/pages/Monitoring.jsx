import { useEffect, useState } from 'react'
import TopBar from '../components/TopBar'
import api from '../api'

function Progress({ label, pct, color, count }) {
  return (
    <div className="progress-item">
      <div className="progress-label">
        {label}
        <span style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          {count !== undefined && (
            <span style={{ fontSize: '0.68rem', color: 'var(--muted)', fontFamily: "'DM Mono',monospace" }}>
              {count} claims
            </span>
          )}
          <span className="progress-pct">{pct}%</span>
        </span>
      </div>
      <div className="progress-bar">
        <div className={`progress-fill ${color}`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  )
}

const COLORS = ['green', 'amber', 'blue', 'green']
const MONTHS_SHORT = { '01':'Jan','02':'Feb','03':'Mar','04':'Apr','05':'May','06':'Jun','07':'Jul','08':'Aug','09':'Sep','10':'Oct','11':'Nov','12':'Dec' }

export default function Monitoring() {
  const [stats, setStats] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    api.get('/stats')
      .then(({ data }) => setStats(data))
      .catch(console.error)
      .finally(() => setLoading(false))
  }, [])

  if (loading) {
    return (
      <div className="page-wrapper">
        <TopBar breadcrumb="Analytics / Monitoring" title="Forest Monitoring" />
        <div className="empty-state" style={{ marginTop: 60 }}>
          <div className="empty-state-icon">⏳</div>
          <div className="empty-state-title">Loading statistics…</div>
        </div>
      </div>
    )
  }

  if (!stats) {
    return (
      <div className="page-wrapper">
        <TopBar breadcrumb="Analytics / Monitoring" title="Forest Monitoring" />
        <div className="empty-state" style={{ marginTop: 60 }}>
          <div className="empty-state-icon">⚠️</div>
          <div className="empty-state-title">Failed to load statistics</div>
          <div className="empty-state-text">Check that the backend is running</div>
        </div>
      </div>
    )
  }

  const total = stats.total_claims || 0
  const approved = stats.status_counts?.Approved || 0
  const pending = (stats.status_counts?.Pending || 0) + (stats.status_counts?.Processing || 0)
  const rejected = stats.status_counts?.Rejected || 0
  const approvalRate = total > 0 ? Math.round((approved / total) * 100) : 0

  // Approval rates by state
  const approvalRates = Object.entries(stats.approval_rates || {})
    .sort((a, b) => b[1] - a[1])

  // Category distribution
  const categoryTotal = Object.values(stats.category_counts || {}).reduce((s, v) => s + v, 0)
  const categories = Object.entries(stats.category_counts || {})
    .sort((a, b) => b[1] - a[1])

  // Monthly volume
  const monthlyEntries = Object.entries(stats.monthly_volume || {})
  const maxMonthly = Math.max(...monthlyEntries.map(([, v]) => v), 1)

  // State area table
  const stateAreas = Object.entries(stats.state_area || {})
    .sort((a, b) => b[1] - a[1])

  return (
    <div className="page-wrapper">
      <TopBar breadcrumb="Analytics / Monitoring" title="Forest Monitoring" />

      <div className="page-content">
        {/* Stats */}
        <div className="stats-grid">
          <div className="stat-card green">
            <div className="stat-label">Approval Rate</div>
            <div className="stat-value">{approvalRate}%</div>
            <div className="stat-sub">{approved} of {total} claims approved</div>
          </div>
          <div className="stat-card amber">
            <div className="stat-label">Total Claims</div>
            <div className="stat-value">{total.toLocaleString()}</div>
            <div className="stat-sub">{pending} pending review</div>
          </div>
          <div className="stat-card blue">
            <div className="stat-label">Villages Covered</div>
            <div className="stat-value">{stats.unique_villages.toLocaleString()}</div>
            <div className="stat-sub">Unique villages with claims</div>
          </div>
          <div className="stat-card green">
            <div className="stat-label">Total Area Claimed</div>
            <div className="stat-value">
              {stats.total_area_hectares > 0
                ? stats.total_area_hectares.toLocaleString()
                : '—'}
            </div>
            <div className="stat-sub">Hectares across all states</div>
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20 }}>
          {/* Approval rates by state */}
          <div className="card">
            <div className="card-header">
              <div className="card-title">📊 State-wise Approval Rate</div>
            </div>
            <div className="card-body">
              {approvalRates.length === 0 ? (
                <div className="empty-state">
                  <div className="empty-state-icon">📭</div>
                  <div className="empty-state-title">No data yet</div>
                  <div className="empty-state-text">Upload claims to see stats</div>
                </div>
              ) : approvalRates.map(([state, pct], i) => (
                <Progress
                  key={state}
                  label={state}
                  pct={pct}
                  color={COLORS[i % COLORS.length]}
                  count={Object.values(stats.status_counts || {}).reduce((s, v) => s + v, 0)}
                />
              ))}
            </div>
          </div>

          {/* Category distribution */}
          <div className="card">
            <div className="card-header">
              <div className="card-title">🏷️ Claim Type Distribution</div>
            </div>
            <div className="card-body">
              {categories.length === 0 ? (
                <div className="empty-state">
                  <div className="empty-state-icon">📭</div>
                  <div className="empty-state-title">No data yet</div>
                </div>
              ) : categories.map(([cat, count], i) => (
                <Progress
                  key={cat}
                  label={cat}
                  pct={categoryTotal > 0 ? Math.round((count / categoryTotal) * 100) : 0}
                  color={COLORS[i % COLORS.length]}
                  count={count}
                />
              ))}
            </div>
          </div>

          {/* State area table */}
          <div className="card">
            <div className="card-header">
              <div className="card-title">🌳 Forest Area by State (ha)</div>
            </div>
            {stateAreas.length === 0 ? (
              <div className="empty-state">
                <div className="empty-state-icon">📭</div>
                <div className="empty-state-title">No area data yet</div>
                <div className="empty-state-text">Upload claims with GPS coordinates</div>
              </div>
            ) : (
              <table className="data-table">
                <thead>
                  <tr>
                    <th>State</th>
                    <th>Total Claims</th>
                    <th>Area (ha)</th>
                    <th>Approval %</th>
                  </tr>
                </thead>
                <tbody>
                  {stateAreas.map(([state, area]) => (
                    <tr key={state}>
                      <td><strong>{state}</strong></td>
                      <td style={{ fontFamily: "'DM Mono',monospace" }}>
                        {stats.approval_rates[state] !== undefined
                          ? Object.entries(stats.status_counts || {}).reduce((s, [, v]) => s + v, 0)
                          : '—'}
                      </td>
                      <td style={{ fontFamily: "'DM Mono',monospace" }}>
                        {area.toLocaleString()}
                      </td>
                      <td>
                        <span className={`badge badge-${
                          (stats.approval_rates[state] || 0) >= 70 ? 'approved' :
                          (stats.approval_rates[state] || 0) >= 40 ? 'processing' : 'rejected'
                        }`}>
                          {stats.approval_rates[state] || 0}%
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          {/* Monthly volume chart */}
          <div className="card">
            <div className="card-header">
              <div className="card-title">⏱️ Monthly Claim Volume</div>
            </div>
            <div className="card-body">
              {monthlyEntries.length === 0 ? (
                <div className="empty-state">
                  <div className="empty-state-icon">📭</div>
                  <div className="empty-state-title">No submissions yet</div>
                </div>
              ) : (
                <>
                  <div style={{
                    display: 'grid',
                    gridTemplateColumns: `repeat(${monthlyEntries.length}, 1fr)`,
                    gap: 4, alignItems: 'end', height: 120, marginBottom: 10
                  }}>
                    {monthlyEntries.map(([month, count], i) => {
                      const isLast = i === monthlyEntries.length - 1
                      const heightPct = Math.round((count / maxMonthly) * 100)
                      const [, mm] = month.split('-')
                      return (
                        <div key={month} style={{
                          display: 'flex', flexDirection: 'column',
                          alignItems: 'center', gap: 4,
                          height: '100%', justifyContent: 'flex-end'
                        }}>
                          <div style={{ fontFamily: "'DM Mono',monospace", fontSize: '0.6rem', color: 'var(--muted)' }}>
                            {count}
                          </div>
                          <div style={{
                            background: isLast ? 'var(--forest-light)' : 'var(--sage)',
                            borderRadius: '4px 4px 0 0',
                            width: '100%',
                            height: `${heightPct}%`,
                            minHeight: 4
                          }} />
                          <div style={{
                            fontSize: '0.6rem',
                            color: isLast ? 'var(--ink)' : 'var(--muted)',
                            fontFamily: "'DM Mono',monospace",
                            fontWeight: isLast ? 700 : 400
                          }}>
                            {MONTHS_SHORT[mm] || mm}
                          </div>
                        </div>
                      )
                    })}
                  </div>
                  <div style={{ textAlign: 'center', fontFamily: "'DM Mono',monospace", fontSize: '0.68rem', color: 'var(--muted)' }}>
                    Monthly submissions — last {monthlyEntries.length} months
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}