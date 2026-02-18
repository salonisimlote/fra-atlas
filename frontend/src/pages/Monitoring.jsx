import TopBar from '../components/TopBar'

function Progress({ label, pct, color }) {
  return (
    <div className="progress-item">
      <div className="progress-label">{label}<span className="progress-pct">{pct}%</span></div>
      <div className="progress-bar"><div className={`progress-fill ${color}`} style={{ width: `${pct}%` }} /></div>
    </div>
  )
}

export default function Monitoring() {
  return (
    <div className="page-wrapper">
      <TopBar breadcrumb="Analytics / Monitoring" title="Forest Monitoring" />

      <div className="page-content">
        <div className="stats-grid">
          {[
            { label: 'Forest Cover', value: '71.4%', sub: 'Of monitored area', color: 'green' },
            { label: 'Claims This Year', value: '3,847', sub: '+23% YoY', color: 'amber' },
            { label: 'Villages Covered', value: '1,204', sub: 'Across 4 states', color: 'blue' },
            { label: 'Avg. Processing', value: '4.2d', sub: 'Down from 12d last year', color: 'green' },
          ].map(s => (
            <div key={s.label} className={`stat-card ${s.color}`}>
              <div className="stat-label">{s.label}</div>
              <div className="stat-value">{s.value}</div>
              <div className="stat-sub">{s.sub}</div>
            </div>
          ))}
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20 }}>
          <div className="card">
            <div className="card-header"><div className="card-title">📊 State-wise Approval Rate</div></div>
            <div className="card-body">
              <Progress label="Odisha"           pct={82} color="green" />
              <Progress label="Tripura"           pct={76} color="green" />
              <Progress label="Madhya Pradesh"   pct={61} color="amber" />
              <Progress label="Telangana"         pct={54} color="blue"  />
            </div>
          </div>

          <div className="card">
            <div className="card-header"><div className="card-title">🏷️ Claim Type Distribution</div></div>
            <div className="card-body">
              <Progress label="Individual Forest Rights" pct={52} color="green" />
              <Progress label="Community Forest Rights"  pct={28} color="amber" />
              <Progress label="Habitat Rights"           pct={12} color="blue"  />
              <Progress label="Developmental Rights"      pct={8}  color="green" />
            </div>
          </div>

          <div className="card">
            <div className="card-header"><div className="card-title">🌳 Forest Area by State (ha)</div></div>
            <div className="card-body" style={{ padding: 0 }}>
              <table className="data-table">
                <thead>
                  <tr><th>State</th><th>Total</th><th>Protected</th><th>Under Claim</th></tr>
                </thead>
                <tbody>
                  {[
                    ['Odisha',           '61,204', '43,200', '8,920'],
                    ['Madhya Pradesh',   '77,414', '54,100', '12,440'],
                    ['Telangana',        '27,292', '18,400', '4,210'],
                    ['Tripura',          '7,726',  '5,900',  '1,340'],
                  ].map(([s,...vals]) => (
                    <tr key={s}>
                      <td><strong>{s}</strong></td>
                      {vals.map((v,i) => <td key={i} style={{ fontFamily: "'DM Mono', monospace" }}>{v}</td>)}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="card">
            <div className="card-header"><div className="card-title">⏱️ Monthly Claim Volume</div></div>
            <div className="card-body">
              <div style={{ display:'grid', gridTemplateColumns:'repeat(6,1fr)', gap:4, alignItems:'end', height:120, marginBottom:10 }}>
                {[['Sep',45],['Oct',60],['Nov',50],['Dec',75],['Jan',65],['Feb',100]].map(([m,h]) => (
                  <div key={m} style={{ display:'flex', flexDirection:'column', alignItems:'center', gap:4, height:'100%', justifyContent:'flex-end' }}>
                    <div style={{ background: m==='Feb' ? 'var(--forest-light)' : 'var(--sage)', borderRadius:'4px 4px 0 0', width:'100%', height:`${h}%` }} />
                    <div style={{ fontSize:'0.6rem', color: m==='Feb'?'var(--ink)':'var(--muted)', fontFamily:"'DM Mono',monospace", fontWeight: m==='Feb'?700:400 }}>{m}</div>
                  </div>
                ))}
              </div>
              <div style={{ textAlign:'center', fontFamily:"'DM Mono',monospace", fontSize:'0.68rem', color:'var(--muted)' }}>
                Monthly submissions — last 6 months
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
