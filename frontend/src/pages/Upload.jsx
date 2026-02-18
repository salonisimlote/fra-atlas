import { useState } from 'react'
import TopBar from '../components/TopBar'
import api from '../api'
import toast from 'react-hot-toast'

const PIPELINE_STEPS = [
  { label: '1. File Validation',      desc: 'Extension · MIME type · 10MB cap · filename sanitization' },
  { label: '2. SHA-256 Hashing',      desc: 'Cryptographic fingerprint stored for integrity tracking' },
  { label: '3. OCR Extraction',       desc: 'PyMuPDF direct text + Tesseract fallback for scanned pages' },
  { label: '4. AI Metadata Parsing',  desc: 'Claude extracts claimant name, GPS, area, village, state…' },
  { label: '5. Schema Validation',    desc: 'Pydantic v2 validates AI output before any DB write' },
  { label: '6. Database Storage',     desc: 'Supabase (PostgreSQL) with RLS + audit log appended' },
]

export default function Upload() {
  const [files, setFiles] = useState([])
  const [dragOver, setDragOver] = useState(false)
  const [claimId, setClaimId] = useState('')
  const [state, setState] = useState('')
  const [district, setDistrict] = useState('')
  const [gramPanchayat, setGramPanchayat] = useState('')
  const [pipelineStep, setPipelineStep] = useState(-1) // -1 = idle
  const [uploading, setUploading] = useState(false)

  const addFiles = (incoming) => {
    const valid = Array.from(incoming).filter(f => {
      if (!f.name.endsWith('.pdf')) { toast.error(`${f.name}: Only PDF files accepted`); return false }
      if (f.size > 10 * 1024 * 1024) { toast.error(`${f.name}: Exceeds 10 MB limit`); return false }
      return true
    })
    setFiles(prev => [...prev, ...valid])
  }

  const removeFile = (i) => setFiles(prev => prev.filter((_, idx) => idx !== i))

  const handleDrop = (e) => {
    e.preventDefault(); setDragOver(false); addFiles(e.dataTransfer.files)
  }

  const submit = async () => {
    if (files.length === 0) { toast.error('Please select at least one PDF file'); return }
    if (!state) { toast.error('Please select the state'); return }

    setUploading(true)
    setPipelineStep(0)

    for (const file of files) {
      const form = new FormData()
      form.append('file', file)
      if (claimId) form.append('claim_id', claimId)
      form.append('state', state)
      if (district) form.append('district', district)

      // Animate pipeline steps as upload progresses
      const stepTimer = setInterval(() => {
        setPipelineStep(prev => prev < PIPELINE_STEPS.length - 1 ? prev + 1 : prev)
      }, 900)

      try {
        const { data } = await api.post('/upload', form, {
          headers: { 'Content-Type': 'multipart/form-data' },
        })
        clearInterval(stepTimer)
        setPipelineStep(PIPELINE_STEPS.length)
        toast.success(`Processed! Hash: ${data.doc_hash?.slice(0, 12)}…`)
      } catch (err) {
        clearInterval(stepTimer)
        const msg = err.response?.data?.detail || 'Upload failed'
        toast.error(msg)
      }
    }

    setFiles([])
    setClaimId('')
    setUploading(false)
    setTimeout(() => setPipelineStep(-1), 2000)
  }

  return (
    <div className="page-wrapper">
      <TopBar breadcrumb="Claims / Upload" title="Upload FRA Documents" />

      <div className="page-content">
        <div style={{ display: 'grid', gridTemplateColumns: '1.4fr 1fr', gap: 22 }}>
          {/* Left — upload form */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            <div className="card">
              <div className="card-header"><div className="card-title">📤 Upload FRA PDF Forms</div></div>
              <div className="card-body">
                {/* Drop zone */}
                <div
                  className={`upload-zone${dragOver ? ' drag-over' : ''}`}
                  onDragOver={e => { e.preventDefault(); setDragOver(true) }}
                  onDragLeave={() => setDragOver(false)}
                  onDrop={handleDrop}
                >
                  <input
                    type="file" accept=".pdf" multiple
                    onChange={e => addFiles(e.target.files)}
                  />
                  <span className="upload-icon">📄</span>
                  <div className="upload-title">Drop FRA PDF forms here or click to browse</div>
                  <div className="upload-sub">PDF only · Max 10 MB per file · Multiple files supported</div>
                </div>

                {/* File queue */}
                {files.length > 0 && (
                  <div className="file-queue">
                    {files.map((f, i) => (
                      <div key={i} className="file-item">
                        <span style={{ fontSize: 20 }}>📄</span>
                        <span className="file-item-name">{f.name}</span>
                        <span className="file-item-size">{(f.size / 1024).toFixed(0)} KB</span>
                        <button className="file-item-remove" onClick={() => removeFile(i)}>✕</button>
                      </div>
                    ))}
                  </div>
                )}

                {/* Metadata fields */}
                <div style={{ marginTop: 20, display: 'flex', flexDirection: 'column', gap: 14 }}>
                  <div className="form-row">
                    <div className="form-group">
                      <label className="form-label">State *</label>
                      <select className="form-select" value={state} onChange={e => setState(e.target.value)}>
                        <option value="">Select state</option>
                        {['Madhya Pradesh','Odisha','Tripura','Telangana'].map(s => (
                          <option key={s}>{s}</option>
                        ))}
                      </select>
                    </div>
                    <div className="form-group">
                      <label className="form-label">Claim ID (optional)</label>
                      <input className="form-input" placeholder="FRA-2024-XXXXX" value={claimId} onChange={e => setClaimId(e.target.value)} />
                    </div>
                  </div>
                  <div className="form-row">
                    <div className="form-group">
                      <label className="form-label">District</label>
                      <input className="form-input" placeholder="District name" value={district} onChange={e => setDistrict(e.target.value)} />
                    </div>
                    <div className="form-group">
                      <label className="form-label">Gram Panchayat</label>
                      <input className="form-input" placeholder="GP name" value={gramPanchayat} onChange={e => setGramPanchayat(e.target.value)} />
                    </div>
                  </div>
                </div>

                <button
                  className="btn btn-primary"
                  style={{ width: '100%', justifyContent: 'center', padding: '13px', fontSize: '0.9rem', marginTop: 16 }}
                  onClick={submit}
                  disabled={uploading}
                >
                  {uploading ? '⚙️ Processing…' : '🔒 Submit Securely — Process with AI Pipeline'}
                </button>
              </div>
            </div>

            <div className="security-banner">
              🔒 SHA-256 hashed on upload · TLS 1.3 in transit · AES-256 at rest · Pydantic validated
            </div>
          </div>

          {/* Right — pipeline + stats */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            <div className="card">
              <div className="card-header"><div className="card-title">⚙️ Processing Pipeline</div></div>
              <div className="card-body">
                <div className="timeline">
                  {PIPELINE_STEPS.map((step, i) => (
                    <div key={i} className="timeline-item">
                      <div className={`timeline-dot${pipelineStep > i ? ' done' : pipelineStep === i ? ' active' : ''}`} />
                      <div>
                        <div className="timeline-title">{step.label}</div>
                        <div className="timeline-meta">{step.desc}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="card">
              <div className="card-header"><div className="card-title">📊 Upload Progress by State</div></div>
              <div className="card-body">
                {[['Odisha', 68,'green'],['Madhya Pradesh',54,'amber'],['Telangana',41,'blue'],['Tripura',33,'green']].map(([s,pct,c]) => (
                  <div key={s} className="progress-item">
                    <div className="progress-label">{s}<span className="progress-pct">{pct}%</span></div>
                    <div className="progress-bar"><div className={`progress-fill ${c}`} style={{ width: `${pct}%` }} /></div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
