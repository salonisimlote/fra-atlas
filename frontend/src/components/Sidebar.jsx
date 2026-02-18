import { NavLink, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

const NAV = [
  { section: 'Monitoring' },
  { to: '/',           icon: '🗺️', label: 'Live Map' },
  { to: '/monitoring', icon: '📊', label: 'Forest Monitoring' },
  { section: 'Claims' },
  { to: '/claims',     icon: '📋', label: 'Claim Approval', badge: true },
  { to: '/upload',     icon: '📤', label: 'Upload FRA Docs' },
  { section: 'Admin', adminOnly: true },
  { to: '/audit',      icon: '🔍', label: 'Audit Log', adminOnly: true },
  { to: '/security',   icon: '🔒', label: 'Security Status', adminOnly: true },
]

export default function Sidebar({ pendingCount = 0 }) {
  const { user, logout } = useAuth()
  const navigate = useNavigate()

  const handleLogout = () => { logout(); navigate('/auth') }

  return (
    <aside className="sidebar">
      {/* Logo */}
      <div className="sidebar-logo">
        <div className="logo-icon">🌿</div>
        <div className="logo-title">FRA Atlas</div>
        <div className="logo-sub">WebGIS Decision Support System</div>
      </div>

      {/* Nav */}
      <nav className="sidebar-nav">
        {NAV.map((item, i) => {
          if (item.section) {
            if (item.adminOnly && user?.role !== 'admin') return null
            return <div key={i} className="nav-section-label">{item.section}</div>
          }
          if (item.adminOnly && user?.role !== 'admin') return null
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }) => `nav-item${isActive ? ' active' : ''}`}
            >
              <div className="nav-icon">{item.icon}</div>
              {item.label}
              {item.badge && pendingCount > 0 && (
                <span className="nav-badge">{pendingCount}</span>
              )}
            </NavLink>
          )
        })}
      </nav>

      {/* Footer */}
      <div className="sidebar-footer">
        <div className="user-card">
          <div className="user-avatar" style={{ background: 'linear-gradient(135deg, #8b6914, #d4a017)' }}>
            {user?.picture
              ? <img src={user.picture} alt={user.name} />
              : (user?.name || 'FO').split(' ').map(n => n[0]).join('').slice(0,2).toUpperCase()
            }
          </div>
          <div>
            <div className="user-name">{user?.name || 'Forest Officer'}</div>
            <div className="user-role">{user?.role || 'officer'}</div>
          </div>
        </div>
        <button className="signout-btn" onClick={handleLogout}>
          ⬡ Sign Out
        </button>
      </div>
    </aside>
  )
}
