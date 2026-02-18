export default function TopBar({ breadcrumb, title, children }) {
  return (
    <div className="topbar">
      <div className="topbar-meta">
        <div className="topbar-breadcrumb">{breadcrumb}</div>
        <div className="topbar-title">{title}</div>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        {children}
      </div>
    </div>
  )
}
