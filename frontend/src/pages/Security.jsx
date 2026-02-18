import TopBar from '../components/TopBar'
import { useAuth } from '../context/AuthContext'
import { getToken } from '../api'

const CONTROLS = [
  { label: 'TLS 1.3 Transport', desc: 'ECDHE key exchange — forward secrecy. All traffic encrypted in transit.', ok: true },
  { label: 'JWT HS256 Authentication', desc: 'Signed stateless tokens. Tampering invalidates signature instantly.', ok: true },
  { label: 'Google OAuth 2.0 / OIDC', desc: 'Federated identity — no password storage on our servers.', ok: true },
  { label: 'SHA-256 Document Hashing', desc: 'Every uploaded PDF fingerprinted. Any byte change is detectable.', ok: true },
  { label: 'Role-Based Access Control', desc: 'Admin vs Officer roles enforced at API layer and DB (RLS).', ok: true },
  { label: 'Input Sanitization', desc: 'Filename (path traversal), MIME type, file size, injection prevention.', ok: true },
  { label: 'Pydantic Schema Validation', desc: 'AI output validated against strict schema before DB write.', ok: true },
  { label: 'Supabase Row-Level Security', desc: 'DB-native RBAC. Officers cannot see other officers\' data.', ok: true },
  { label: 'Append-only Audit Log', desc: 'UPDATE/DELETE revoked at DB level. Non-repudiation enforced.', ok: true },
  { label: 'Parameterized DB Queries', desc: 'Supabase client — no raw SQL strings. SQL injection impossible.', ok: true },
  { label: 'In-memory JWT Storage', desc: 'Token stored in JS module scope, not localStorage. XSS-safe.', ok: true },
  { label: 'Strict CORS Whitelist', desc: 'Only the known frontend origin is allowed by the backend.', ok: true },
]

const NETWORK_TABLE = [
  ['TLS Version',    '1.3',              'Active'],
  ['Key Exchange',   'ECDHE-P256',       'Forward Secrecy'],
  ['Cipher Suite',   'AES-256-GCM',      'AEAD'],
  ['Auth Scheme',    'JWT HS256',        'Signed'],
  ['CORS Policy',    'Whitelist-only',   'Enforced'],
  ['DB Encryption',  'AES-256',          'At rest'],
  ['Hash Function',  'SHA-256',          'Document integrity'],
]

function parseJwtPayload(token) {
  if (!token) return null
  try {
    const parts = token.split('.')
    if (parts.length !== 3) return null
    return JSON.parse(atob(parts[1].replace(/-/g,'+').replace(/_/g,'/')))
  } catch {
    return null
  }
}

export default function Security() {
  const { user } = useAuth()
  const token = getToken()
  const payload = parseJwtPayload(token)

  return (
    <div className="page-wrapper">
      <TopBar breadcrumb="Admin / Security" title="Security Status" />

      <div className="page-content">
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20 }}>
          {/* Controls */}
          <div className="card">
            <div className="card-header"><div className="card-title">🔒 Active Security Controls</div></div>
            <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: 0 }}>
              {CONTROLS.map((c, i) => (
                <div key={i} style={{ display:'flex', alignItems:'center', gap:12, padding:'10px 0', borderBottom: i < CONTROLS.length-1 ? '1px solid var(--border)':'' }}>
                  <div style={{ width:30, height:30, background:`rgba(${c.ok?'39,174,96':'192,57,43'},0.12)`, borderRadius:8, display:'flex', alignItems:'center', justifyContent:'center', fontSize:13, flexShrink:0 }}>
                    {c.ok ? '✓' : '✗'}
                  </div>
                  <div style={{ flex:1 }}>
                    <div style={{ fontSize:'0.83rem', fontWeight:600, color:'var(--ink)' }}>{c.label}</div>
                    <div style={{ fontSize:'0.7rem', color:'var(--muted)', fontFamily:"'DM Mono',monospace" }}>{c.desc}</div>
                  </div>
                  <span className={`badge badge-${c.ok?'approved':'rejected'}`}>{c.ok?'Active':'Inactive'}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Network table */}
          <div style={{ display:'flex', flexDirection:'column', gap:20 }}>
            <div className="card">
              <div className="card-header"><div className="card-title">📡 Network Security</div></div>
              <table className="data-table">
                <thead><tr><th>Protocol</th><th>Value</th><th>Status</th></tr></thead>
                <tbody>
                  {NETWORK_TABLE.map(([proto, val, status]) => (
                    <tr key={proto}>
                      <td style={{ fontWeight:600, fontSize:'0.82rem' }}>{proto}</td>
                      <td style={{ fontFamily:"'DM Mono',monospace", fontSize:'0.78rem' }}>{val}</td>
                      <td><span className="badge badge-approved">✓ {status}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* JWT payload */}
            <div className="card">
              <div className="card-header"><div className="card-title">🔐 Current Session — JWT Payload</div></div>
              <div className="card-body">
                <div className="code-block">
                  {payload ? (
                    <>
                      <span className="code-comment">// Base64URL decoded JWT payload</span>{'\n'}
                      {JSON.stringify(payload, null, 2).split('\n').map((line, i) => {
                        const kMatch = line.match(/^\s+"([^"]+)":/)
                        const vMatch = line.match(/: (.+)$/)
                        if (kMatch && vMatch) {
                          const indent = line.match(/^(\s*)/)[1]
                          return (
                            <span key={i}>
                              {indent}<span className="code-key">"{kMatch[1]}"</span>: <span className="code-value">{vMatch[1]}</span>{'\n'}
                            </span>
                          )
                        }
                        return <span key={i}>{line}{'\n'}</span>
                      })}
                      <br />
                      <span className="code-comment">// Signature: HMAC-SHA256(header.payload, JWT_SECRET)</span>
                    </>
                  ) : (
                    <span style={{ color: 'rgba(255,255,255,0.4)' }}>No active session token found.</span>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
