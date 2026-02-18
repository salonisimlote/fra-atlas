import { useEffect, useState } from 'react'
import TopBar from '../components/TopBar'
import api from '../api'
import toast from 'react-hot-toast'

function statusBadge(s) {
  const map = { Approved:'approved', Pending:'pending', Rejected:'rejected', Processing:'processing' }
  return s ? <span className={`badge badge-${map[s]||'pending'}`}>{s}</span> : <span style={{color:'var(--muted)'}}>—</span>
}

function roleBadge(r) {
  const cls = r === 'admin' ? 'admin' : r === 'Service' ? 'processing' : 'officer'
  return <span className={`badge badge-${cls}`}>{r}</span>
}

export default function AuditLog() {
  const [logs, setLogs] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    api.get('/audit')
      .then(({ data }) => setLogs(data.result || []))
      .catch(() => toast.error('Failed to load audit log'))
      .finally(() => setLoading(false))
  }, [])

  return (
    <div className="page-wrapper">
      <TopBar breadcrumb="Admin / Audit Log" title="Immutable Audit Log">
        <div className="security-banner" style={{ padding: '6px 12px', fontSize: '0.68rem' }}>
          🔒 Append-only · Non-repudiation enforced
        </div>
      </TopBar>

      <div className="page-content">
        <div className="card">
          <div className="card-header">
            <div className="card-title">🔍 Audit Records</div>
            <span style={{ fontSize: '0.72rem', color: 'var(--muted)', fontFamily: "'DM Mono', monospace" }}>
              {logs.length} entries · UPDATE and DELETE revoked at DB level
            </span>
          </div>

          {loading ? (
            <div className="empty-state"><div className="empty-state-icon">⏳</div><div className="empty-state-title">Loading…</div></div>
          ) : logs.length === 0 ? (
            <div className="empty-state">
              <div className="empty-state-icon">📋</div>
              <div className="empty-state-title">No audit records yet</div>
              <div className="empty-state-text">Records appear here after claims are uploaded or status-changed</div>
            </div>
          ) : (
            <table className="data-table">
              <thead>
                <tr>
                  <th>Timestamp (UTC)</th>
                  <th>Actor</th>
                  <th>Role</th>
                  <th>Action</th>
                  <th>Claim ID</th>
                  <th>Old Status</th>
                  <th>New Status</th>
                  <th>IP Address</th>
                </tr>
              </thead>
              <tbody>
                {logs.map(r => (
                  <tr key={r.id}>
                    <td style={{ fontFamily:"'DM Mono',monospace", fontSize:'0.7rem', color:'var(--muted)', whiteSpace:'nowrap' }}>
                      {r.created_at ? new Date(r.created_at).toISOString().replace('T',' ').slice(0,19) : '—'}
                    </td>
                    <td><strong style={{ fontSize:'0.83rem' }}>{r.actor_name || r.actor_id}</strong></td>
                    <td>{roleBadge(r.role)}</td>
                    <td style={{ fontFamily:"'DM Mono',monospace", fontSize:'0.72rem', fontWeight:700 }}>{r.action}</td>
                    <td style={{ fontFamily:"'DM Mono',monospace", fontSize:'0.68rem', color:'var(--muted)' }}>
                      {r.claim_id ? r.claim_id.slice(0,8)+'…' : '—'}
                    </td>
                    <td>{statusBadge(r.old_status)}</td>
                    <td>{statusBadge(r.new_status)}</td>
                    <td style={{ fontFamily:"'DM Mono',monospace", fontSize:'0.68rem', color:'var(--muted)' }}>{r.ip_address || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  )
}
