import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import api, { checkAts } from '../api'
import Icon from '../components/common/Icon'
import { useAuth } from '../context/AuthContext'
import { formatDate, formatSalary, messageFromError } from '../utils/formatters'
import AtsModal from '../components/ats/AtsModal'

export default function JobDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { user } = useAuth()

  const [job, setJob] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [applications, setApplications] = useState([])
  const [resume, setResume] = useState(null)
  const [coverLetter, setCoverLetter] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [message, setMessage] = useState('')

  // AI Fit Analyzer state
  const [candidateSkills, setCandidateSkills] = useState('')
  const [aiAnalysis, setAiAnalysis] = useState(null)
  const [analyzingAi, setAnalyzingAi] = useState(false)
  const [aiError, setAiError] = useState('')

  // ATS Pre-Check state
  const [atsReport, setAtsReport] = useState(null)
  const [checkingAts, setCheckingAts] = useState(false)
  const [showAtsModal, setShowAtsModal] = useState(false)

  async function handlePreCheckAts() {
    if (!user) {
      navigate('/login', { state: { from: `/jobs/${id}` } })
      return
    }
    if (!resume) {
      setMessage('Please choose a resume file to check ATS score.')
      return
    }
    setCheckingAts(true)
    setMessage('')
    try {
      const formData = new FormData()
      formData.append('file', resume)
      formData.append('job_id', id)
      const data = await checkAts(formData)
      setAtsReport(data)
      setShowAtsModal(true)
    } catch (err) {
      setMessage(`ATS Check Error: ${messageFromError(err)}`)
    } finally {
      setCheckingAts(false)
    }
  }

  useEffect(() => {
    let active = true
    api.get(`/jobs/${id}/`)
      .then(({ data }) => {
        if (active) setJob(data)
      })
      .catch(err => {
        if (active) setError(messageFromError(err))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [id])

  useEffect(() => {
    if (user?.role === 'CANDIDATE') {
      api.get('/applications/')
        .then(({ data }) => {
          setApplications(Array.isArray(data) ? data : data.results || [])
        })
        .catch(() => {})
    }
  }, [user, id])

  async function runAiFitAnalysis() {
    if (!user) {
      navigate('/login', { state: { from: `/jobs/${id}` } })
      return
    }
    setAnalyzingAi(true)
    setAiError('')
    try {
      const payload = {
        skills: candidateSkills,
        cover_letter: coverLetter,
      }
      const { data } = await api.post(`/jobs/${id}/analyze-fit/`, payload)
      setAiAnalysis(data)
    } catch (err) {
      setAiError(messageFromError(err))
    } finally {
      setAnalyzingAi(false)
    }
  }

  async function submitApplication(event) {
    event.preventDefault()
    if (!user) {
      navigate('/login', { state: { from: `/jobs/${id}` } })
      return
    }
    if (user.role !== 'CANDIDATE') {
      setMessage('Applications are available to candidate accounts.')
      return
    }
    if (!resume) {
      setMessage('Choose a PDF, DOC, or DOCX resume first.')
      return
    }
    setSubmitting(true)
    setMessage('')
    let stage = 'Resume upload'
    try {
      const body = new FormData()
      body.append('file', resume)
      const resumeResponse = await api.post('/resumes/', body)
      if (!resumeResponse.data?.id) {
        throw new Error('The server did not return an uploaded resume ID.')
      }
      stage = 'Application submission'
      await api.post('/applications/', {
        job: job.id,
        resume: resumeResponse.data.id,
        cover_letter: coverLetter,
      })
      setApplications(previous => [...previous, { job: job.id }])
      setMessage('Application sent! You can follow its progress from your dashboard.')
      setResume(null)
      setCoverLetter('')
    } catch (err) {
      setMessage(`${stage} failed — ${messageFromError(err)}`)
    } finally {
      setSubmitting(false)
    }
  }

  if (loading) {
    return (
      <div className="page-loading">
        <span className="spinner" /> Loading opportunity…
      </div>
    )
  }

  if (error || !job) {
    return (
      <div className="page-width standalone-state">
        <div className="empty-state">
          <h2>Opportunity unavailable</h2>
          <p>{error || 'This job could not be found.'}</p>
          <Link className="button button-secondary" to="/">Browse all roles</Link>
        </div>
      </div>
    )
  }

  const alreadyApplied = applications.some(application => String(application.job) === String(job.id))

  const scoreBadgeClass = aiAnalysis
    ? aiAnalysis.match_score >= 80
      ? 'high'
      : aiAnalysis.match_score >= 50
      ? 'mid'
      : 'low'
    : ''

  return (
    <div className="detail-page page-width">
      <Link to="/" className="back-link">← Back to opportunities</Link>
      <div className="detail-layout">
        <article className="detail-main">
          <div className="detail-company-row">
            <div className="company-logo company-logo-large">
              {(job.company_name || 'C')[0].toUpperCase()}
            </div>
            <div>
              <span className="detail-company">{job.company_name || 'Growing team'}</span>
              <span className="detail-date">Posted {formatDate(job.created_at)}</span>
            </div>
          </div>
          <h1>{job.title}</h1>
          <div className="detail-tags">
            <span><Icon name="pin" size={15} />{job.location}</span>
            <span><Icon name="briefcase" size={15} />{(job.employment_type || '').replaceAll('_', ' ')}</span>
            <span><Icon name="clock" size={15} />{job.experience_min}–{job.experience_max ?? '–'} years experience</span>
          </div>
          <div className="detail-salary">
            {formatSalary(job.salary_min, job.salary_max)} <span>per year</span>
          </div>
          <div className="detail-divider" />
          <h2>About the role</h2>
          <p className="job-description">{job.description}</p>

          {/* AI Skill & ATS Fit Analyzer */}
          <section className="ai-fit-card">
            <div className="ai-fit-header">
              <span className="ai-fit-title">
                <Icon name="spark" size={18} /> AI Match & Skill-Gap Analyzer
              </span>
              {aiAnalysis && (
                <span className={`ai-score-badge ${scoreBadgeClass}`}>
                  {aiAnalysis.match_score}% · {aiAnalysis.tier}
                </span>
              )}
            </div>
            <p style={{ margin: '0 0 12px 0', fontSize: '12px', color: '#687569' }}>
              Compare your skills with this role’s requirements to boost your chances before applying.
            </p>

            <div style={{ display: 'flex', gap: '8px', marginBottom: '12px' }}>
              <input
                style={{
                  flex: 1,
                  padding: '8px 12px',
                  borderRadius: '6px',
                  border: '1px solid #d4ded3',
                  fontSize: '12px',
                }}
                placeholder="Enter your key skills (e.g. Python, React, Docker, SQL)..."
                value={candidateSkills}
                onChange={e => setCandidateSkills(e.target.value)}
              />
              <button
                type="button"
                className="button button-primary"
                onClick={runAiFitAnalysis}
                disabled={analyzingAi}
                style={{ minHeight: '38px', padding: '0 14px', fontSize: '11px' }}
              >
                {analyzingAi ? 'Analyzing…' : 'Analyze Fit'} <Icon name="spark" size={14} />
              </button>
            </div>

            {aiError && <div className="notice notice-error">{aiError}</div>}

            {aiAnalysis && (
              <div style={{ marginTop: '14px' }}>
                <p style={{ margin: '0 0 10px 0', fontWeight: '600', fontSize: '12px', color: '#27382d' }}>
                  {aiAnalysis.summary}
                </p>

                {aiAnalysis.matched_skills.length > 0 && (
                  <div className="ai-skills-section">
                    <h4>Matching Skills ({aiAnalysis.matched_skills.length})</h4>
                    <div className="skills-pills-wrap">
                      {aiAnalysis.matched_skills.map(s => (
                        <span key={s} className="skill-pill matched">
                          <Icon name="check" size={12} /> {s}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {aiAnalysis.missing_skills.length > 0 && (
                  <div className="ai-skills-section">
                    <h4>Skill Gaps / Missing Keywords ({aiAnalysis.missing_skills.length})</h4>
                    <div className="skills-pills-wrap">
                      {aiAnalysis.missing_skills.map(s => (
                        <span key={s} className="skill-pill missing">
                          + {s}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {aiAnalysis.recommendations.length > 0 && (
                  <div className="ai-recommendations">
                    <strong>Tailoring Recommendations:</strong>
                    <ul>
                      {aiAnalysis.recommendations.map((rec, i) => (
                        <li key={i}>{rec}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}
          </section>

          <div className="detail-callout" style={{ marginTop: '24px' }}>
            <span className="callout-icon"><Icon name="spark" /></span>
            <div>
              <strong>Could this be your next move?</strong>
              <p>Share what makes you a great fit and take the next step with this team.</p>
            </div>
          </div>
        </article>

        <aside className="apply-card">
          <span className="section-kicker">YOUR NEXT STEP</span>
          <h2>Make it yours.</h2>
          <p>Send your profile to {job.company_name || 'the hiring team'}.</p>
          {alreadyApplied ? (
            <div className="notice notice-success">
              <Icon name="check" /> You've applied for this role. Track your application in your dashboard.
            </div>
          ) : (
            <form onSubmit={submitApplication} className="apply-form">
              <label className="form-label">
                Resume <span>PDF, DOC, DOCX · up to 5 MB</span>
                <input
                  type="file"
                  accept=".pdf,.doc,.docx"
                  onChange={event => setResume(event.target.files?.[0] || null)}
                  required
                />
              </label>

              {resume && (
                <div style={{ marginBottom: '10px' }}>
                  <button
                    type="button"
                    className="button button-secondary"
                    style={{
                      width: '100%',
                      minHeight: '34px',
                      fontSize: '11px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '6px',
                    }}
                    onClick={handlePreCheckAts}
                    disabled={checkingAts}
                  >
                    {checkingAts ? 'Calculating ATS Score…' : '⚡ Check Resume ATS Score'}
                    <Icon name="spark" size={13} />
                  </button>
                  {atsReport && (
                    <div style={{ marginTop: '6px', textAlign: 'center' }}>
                      <button
                        type="button"
                        className={`ats-badge ${
                          atsReport.ats_score >= 80
                            ? 'ats-badge-green'
                            : atsReport.ats_score >= 60
                            ? 'ats-badge-amber'
                            : 'ats-badge-red'
                        }`}
                        onClick={() => setShowAtsModal(true)}
                      >
                        🎯 {atsReport.ats_score}/100 ATS Score ({atsReport.tier}) — View Tips
                      </button>
                    </div>
                  )}
                </div>
              )}

              <label className="form-label">
                Note to the team <span>Optional</span>
                <textarea
                  rows="5"
                  maxLength="4000"
                  value={coverLetter}
                  onChange={event => setCoverLetter(event.target.value)}
                  placeholder="Tell them what interests you about this role…"
                />
              </label>
              {message && (
                <div className={`form-message ${message.startsWith('Application sent') ? 'message-success' : ''}`}>
                  {message}
                </div>
              )}
              <button
                type="submit"
                disabled={submitting}
                className="button button-primary button-full"
              >
                {submitting ? 'Sending application…' : user ? 'Apply for this role' : 'Sign in to apply'}{' '}
                <Icon name="arrow" size={17} />
              </button>
            </form>
          )}
          <div className="apply-privacy">
            <Icon name="check" size={15} /> Your information stays private
          </div>
        </aside>
      </div>

      {showAtsModal && atsReport && (
        <AtsModal
          report={atsReport}
          onClose={() => setShowAtsModal(false)}
          title={`ATS Match Report · ${job.title}`}
        />
      )}
    </div>
  )
}
