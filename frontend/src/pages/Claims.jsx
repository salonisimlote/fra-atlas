import { useEffect, useState } from 'react'
import TopBar from '../components/TopBar'
import api from '../api'
import toast from 'react-hot-toast'

function statusBadge(status) {
  const map = { Approved:'approved', Pending:'pending', Rejected:'rejected', Processing:'processing' }
  return <span className={`badge badge-${map[status]||'pending'}`}>{status}</span>
}

export default function Claims() {
  const [claims, setClaims] = useState([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [updating, setUpdating] = useState(null)

  const fetchClaims = () => {
    setLoading(true)
    api.get('/pending')
      .then(({ data }) => setClaims(data.result || []))
      .catch(() => toast.error('Failed to load claims'))
      .finally(() => setLoading(false))
  }

  useEffect(() => { fetchClaims() }, [])

  const updateStatus = async (id, status) => {
    setUpdating(id + status)
    try {
      await api.post('/update_claim', { id, status })
      setClaims(prev => prev.map(c => c.id === id ? { ...c, status } : c))
      toast.success(`Claim ${status === 'Approved' ? 'approved ✅' : 'rejected ❌'}`)
    } catch {
      toast.error('Failed to update claim')
    } finally {
      setUpdating(null)
    }
  }

  const filtered = claims.filter(c =>
    !search || [c.name, c.village, c.district, c.state, c.id]
      .some(v => v?.toLowerCase().includes(search.toLowerCase()))
  )

  return (
    <div className="page-wrapper">
      <TopBar breadcrumb="Claims / Pending Approval" title="Claim Approval Queue">
        <button className="btn btn-outline" onClick={fetchClaims} style={{ fontSize: '0.75rem' }}>
          ↻ Refresh
        </button>
      </TopBar>

      <div className="page-content">
        <div className="card">
          <div className="card-header">
            <div className="card-title">
              📋 Pending Claims
              {filtered.length > 0 && (
                <span style={{ marginLeft: 10, fontFamily: "'DM Mono', monospace", fontSize: '0.72rem', color: 'var(--muted)', fontWeight: 400 }}>
                  ({filtered.length} record{filtered.length !== 1 ? 's' : ''})
                </span>
              )}
            </div>
            <input
              className="form-input"
              style={{ width: 240, padding: '7px 12px', fontSize: '0.8rem' }}
              placeholder="🔍 Search claimant, village…"
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
          </div>

          {loading ? (
            <div className="empty-state">
              <div className="empty-state-icon">⏳</div>
              <div className="empty-state-title">Loading claims…</div>
            </div>
          ) : filtered.length === 0 ? (
            <div className="empty-state">
              <div className="empty-state-icon">📭</div>
              <div className="empty-state-title">No pending claims</div>
              <div className="empty-state-text">All claims have been processed, or none have been uploaded yet.</div>
            </div>
          ) : (
            <table className="data-table">
              <thead>
                <tr>
                  <th>Claim ID</th>
                  <th>Claimant</th>
                  <th>Village / District</th>
                  <th>State</th>
                  <th>Type</th>
                  <th>Area (ha)</th>
                  <th>Doc SHA-256</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map(c => (
                  <tr key={c.id}>
                    <td style={{ fontFamily: "'DM Mono', monospace", fontSize: '0.7rem', color: 'var(--muted)' }}>
                      {c.id?.slice(0, 8)}…
                    </td>
                    <td>
                      <strong>{c.name || '—'}</strong>
                      {c.uploader_email && (
                        <div style={{ fontSize: '0.68rem', color: 'var(--muted)', fontFamily: "'DM Mono', monospace" }}>{c.uploader_email}</div>
                      )}
                    </td>
                    <td>
                      {c.village || '—'}
                      {c.district && <div style={{ fontSize: '0.72rem', color: 'var(--muted)' }}>{c.district}</div>}
                    </td>
                    <td style={{ fontSize: '0.82rem' }}>{c.state || '—'}</td>
                    <td style={{ fontSize: '0.8rem' }}>{c.category || '—'}</td>
                    <td style={{ fontFamily: "'DM Mono', monospace" }}>{c.area_hectares || '—'}</td>
                    <td style={{ fontFamily: "'DM Mono', monospace", fontSize: '0.65rem', color: 'var(--muted)' }}>
                      {c.doc_hash ? c.doc_hash.slice(0, 12) + '…' : '—'}
                    </td>
                    <td>{statusBadge(c.status)}</td>
                    <td>
                      {(c.status === 'Pending' || c.status === 'Processing') ? (
                        <div style={{ display: 'flex', gap: 5 }}>
                          <button
                            className="btn btn-success"
                            style={{ padding: '5px 10px', fontSize: '0.72rem' }}
                            disabled={!!updating}
                            onClick={() => updateStatus(c.id, 'Approved')}
                          >
                            {updating === c.id + 'Approved' ? '…' : '✓ Approve'}
                          </button>
                          <button
                            className="btn btn-danger"
                            style={{ padding: '5px 10px', fontSize: '0.72rem' }}
                            disabled={!!updating}
                            onClick={() => updateStatus(c.id, 'Rejected')}
                          >
                            {updating === c.id + 'Rejected' ? '…' : '✗ Reject'}
                          </button>
                        </div>
                      ) : (
                        <span style={{ fontSize: '0.75rem', color: 'var(--muted)' }}>—</span>
                      )}
                    </td>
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
