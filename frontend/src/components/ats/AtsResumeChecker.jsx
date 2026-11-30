import { useState } from 'react'
import { checkAts } from '../../api'
import Icon from '../common/Icon'
import { messageFromError } from '../../utils/formatters'
import AtsModal from './AtsModal'

export default function AtsResumeChecker({ resumes = [], jobs = [] }) {
  const [selectedResumeId, setSelectedResumeId] = useState(
    resumes.length > 0 ? String(resumes[0].id) : ''
  )
  const [file, setFile] = useState(null)
  const [resumeText, setResumeText] = useState('')
  const [selectedJobId, setSelectedJobId] = useState('')
  const [customJobDesc, setCustomJobDesc] = useState('')
  const [inputMode, setInputMode] = useState(resumes.length > 0 ? 'saved' : 'file') // 'saved' | 'file' | 'text'

  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [report, setReport] = useState(null)
  const [showModal, setShowModal] = useState(false)

  async function handleCheckAts(event) {
    event?.preventDefault()
    setLoading(true)
    setError('')
    try {
      let payload
      if (inputMode === 'file') {
        if (!file) {
          setError('Please select a resume file (PDF, DOC, DOCX).')
          setLoading(false)
          return
        }
        const formData = new FormData()
        formData.append('file', file)
        if (selectedJobId) formData.append('job_id', selectedJobId)
        if (customJobDesc) formData.append('job_description', customJobDesc)
        payload = formData
      } else if (inputMode === 'saved') {
        if (!selectedResumeId) {
          setError('Please select one of your uploaded resumes.')
          setLoading(false)
          return
        }
        payload = {
          resume_id: selectedResumeId,
          job_id: selectedJobId || undefined,
          job_description: customJobDesc || undefined,
        }
      } else {
        if (!resumeText.trim()) {
          setError('Please paste your resume text to evaluate.')
          setLoading(false)
          return
        }
        payload = {
          resume_text: resumeText,
          job_id: selectedJobId || undefined,
          job_description: customJobDesc || undefined,
        }
      }

      const data = await checkAts(payload)
      setReport(data)
      setShowModal(true)
    } catch (err) {
      setError(messageFromError(err))
    } finally {
      setLoading(false)
    }
  }

  return (
    <section className="panel ats-checker-panel">
      <div className="panel-heading" style={{ marginBottom: '12px' }}>
        <div>
          <span className="section-kicker">PRE-APPLICATION INTELLIGENCE</span>
          <h2>ATS Resume Score Checker</h2>
        </div>
        <span className="live-indicator"><i /> Live ATS Parser</span>
      </div>

      <p style={{ fontSize: '13px', color: '#526355', marginTop: 0, marginBottom: '16px' }}>
        Test your resume against modern ATS filters before applying. Identify missing keywords, formatting errors, and structural gaps.
      </p>

      {/* Input Mode Selector */}
      <div style={{ display: 'flex', gap: '8px', marginBottom: '16px', flexWrap: 'wrap' }}>
        {resumes.length > 0 && (
          <button
            type="button"
            className={`filter-chip ${inputMode === 'saved' ? 'chip-active' : ''}`}
            onClick={() => setInputMode('saved')}
          >
            📄 My Uploaded Resume ({resumes.length})
          </button>
        )}
        <button
          type="button"
          className={`filter-chip ${inputMode === 'file' ? 'chip-active' : ''}`}
          onClick={() => setInputMode('file')}
        >
          📎 Upload New File
        </button>
        <button
          type="button"
          className={`filter-chip ${inputMode === 'text' ? 'chip-active' : ''}`}
          onClick={() => setInputMode('text')}
        >
          📝 Paste Resume Text
        </button>
      </div>

      <form onSubmit={handleCheckAts}>
        {inputMode === 'saved' && (
          <div style={{ marginBottom: '12px' }}>
            <label className="form-label">
              Select Saved Resume
              <select
                value={selectedResumeId}
                onChange={e => setSelectedResumeId(e.target.value)}
                required
              >
                {resumes.map(r => (
                  <option key={r.id} value={r.id}>
                    {r.original_name} (Uploaded {new Date(r.uploaded_at).toLocaleDateString()})
                  </option>
                ))}
              </select>
            </label>
          </div>
        )}

        {inputMode === 'file' && (
          <div style={{ marginBottom: '12px' }}>
            <label className="form-label">
              Resume File <span>PDF, DOC, DOCX · Max 5MB</span>
              <input
                type="file"
                accept=".pdf,.doc,.docx"
                onChange={e => setFile(e.target.files?.[0] || null)}
                required
              />
            </label>
          </div>
        )}

        {inputMode === 'text' && (
          <div style={{ marginBottom: '12px' }}>
            <label className="form-label">
              Paste Resume Content
              <textarea
                rows="4"
                placeholder="Paste your resume sections, skills, work experience, and summary here..."
                value={resumeText}
                onChange={e => setResumeText(e.target.value)}
                required
              />
            </label>
          </div>
        )}

        {/* Optional Target Job Selection */}
        <div className="form-row" style={{ marginTop: '12px' }}>
          <label className="form-label">
            Target Job Role <span>Optional (compare against specific role)</span>
            <select
              value={selectedJobId}
              onChange={e => {
                setSelectedJobId(e.target.value)
                if (e.target.value) setCustomJobDesc('')
              }}
            >
              <option value="">General ATS Readiness (Standard benchmark)</option>
              {jobs.map(j => (
                <option key={j.id} value={j.id}>
                  {j.title} · {j.company_name || 'RecruitPro Job'}
                </option>
              ))}
            </select>
          </label>

          {!selectedJobId && (
            <label className="form-label">
              Target Job Description <span>Optional</span>
              <input
                placeholder="Or paste target keywords (e.g. Python, AWS, Docker)..."
                value={customJobDesc}
                onChange={e => setCustomJobDesc(e.target.value)}
              />
            </label>
          )}
        </div>

        {error && <div className="notice notice-error" style={{ marginTop: '10px' }}>{error}</div>}

        <div style={{ marginTop: '16px', display: 'flex', gap: '10px', alignItems: 'center' }}>
          <button type="submit" disabled={loading} className="button button-primary">
            {loading ? 'Evaluating ATS Metrics…' : 'Calculate ATS Score'}{' '}
            <Icon name="spark" size={16} />
          </button>
          {report && (
            <button
              type="button"
              className="button button-secondary"
              onClick={() => setShowModal(true)}
            >
              📊 View Last Report ({report.ats_score}/100)
            </button>
          )}
        </div>
      </form>

      {/* Render detailed report modal when open */}
      {showModal && report && (
        <AtsModal
          report={report}
          onClose={() => setShowModal(false)}
          title="ATS Resume Pre-Screening Report"
        />
      )}
    </section>
  )
}
