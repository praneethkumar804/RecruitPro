import { useCallback, useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import api, { getJobs } from '../api'
import Icon from '../components/common/Icon'
import StatCard from '../components/common/StatCard'
import { useAuth } from '../context/AuthContext'
import { formatDate, messageFromError } from '../utils/formatters'
import AtsModal from '../components/ats/AtsModal'
import AtsResumeChecker from '../components/ats/AtsResumeChecker'

export function SignInPrompt() {
  const location = useLocation()
  return (
    <div className="page-width standalone-state">
      <div className="empty-state">
        <span className="empty-icon"><Icon name="briefcase" size={23} /></span>
        <h2>Sign in to see your dashboard</h2>
        <p>Keep track of applications, manage roles, and take your next step.</p>
        <Link className="button button-primary" to="/login" state={{ from: location.pathname }}>
          Sign in <Icon name="arrow" size={16} />
        </Link>
      </div>
    </div>
  )
}

export default function Dashboard() {
  const { user } = useAuth()
  if (!user) return <SignInPrompt />

  return (
    <div className="dashboard-page page-width">
      <div className="dashboard-welcome">
        <div>
          <span className="section-kicker">
            {user.role === 'EMPLOYER' ? 'EMPLOYER WORKSPACE' : 'YOUR CAREER SPACE'}
          </span>
          <h1>
            {user.role === 'EMPLOYER'
              ? 'Let’s find your next great hire.'
              : `Welcome back${user.first_name ? `, ${user.first_name}` : ''}.`}
          </h1>
          <p>
            {user.role === 'EMPLOYER'
              ? 'Post opportunities, track applicants with read-receipts, and schedule interviews.'
              : 'Track your applications with live status updates, read receipts, and interview timelines.'}
          </p>
        </div>
        <span className="dashboard-avatar">
          {(user.first_name || user.email || 'U')[0].toUpperCase()}
        </span>
      </div>
      {user.role === 'EMPLOYER' ? <EmployerDashboard user={user} /> : <CandidateDashboard />}
    </div>
  )
}

function ApplicationTracker({ application }) {
  const isViewed = Boolean(application.viewed_at)
  const isReviewing = application.status === 'REVIEWING' || isViewed
  const isShortlisted =
    application.status === 'SHORTLISTED' ||
    (application.interviews && application.interviews.length > 0) ||
    application.status === 'HIRED'
  const hasInterview = application.interviews && application.interviews.length > 0
  const isDecision = application.status === 'HIRED' || application.status === 'REJECTED'

  return (
    <div className="app-tracker-wrap">
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: '8px',
        }}
      >
        <span style={{ fontSize: '11px', fontWeight: '700', color: '#4a5b4e' }}>
          Real-Time Hiring Journey
        </span>
        {isViewed ? (
          <span className="view-receipt-tag">
            👀 Viewed by hiring team · {formatDate(application.viewed_at)}
          </span>
        ) : (
          <span style={{ fontSize: '10px', color: '#889489' }}>
            ⏳ Sent · Awaiting review
          </span>
        )}
      </div>

      <div className="timeline-steps">
        <div className="timeline-step completed">
          <div className="timeline-dot"><Icon name="check" size={12} /></div>
          <span className="timeline-label">Submitted</span>
          <span className="timeline-time">{formatDate(application.applied_at)}</span>
        </div>

        <div className={`timeline-step ${isViewed ? 'completed' : 'active'}`}>
          <div className="timeline-dot">{isViewed ? <Icon name="check" size={12} /> : '2'}</div>
          <span className="timeline-label">Viewed</span>
          <span className="timeline-time">
            {isViewed ? formatDate(application.viewed_at) : 'Pending'}
          </span>
        </div>

        <div className={`timeline-step ${isShortlisted ? 'completed' : isReviewing ? 'active' : ''}`}>
          <div className="timeline-dot">{isShortlisted ? <Icon name="check" size={12} /> : '3'}</div>
          <span className="timeline-label">In Review</span>
          <span className="timeline-time">
            {application.status === 'REVIEWING' ? 'Underway' : isShortlisted ? 'Passed' : ''}
          </span>
        </div>

        <div className={`timeline-step ${hasInterview ? 'completed active' : isShortlisted ? 'active' : ''}`}>
          <div className="timeline-dot">{hasInterview ? '📅' : '4'}</div>
          <span className="timeline-label">Interview</span>
          <span className="timeline-time">{hasInterview ? 'Scheduled' : 'Upcoming'}</span>
        </div>

        <div className={`timeline-step ${isDecision ? 'completed' : ''}`}>
          <div className="timeline-dot">
            {application.status === 'HIRED' ? '🎉' : isDecision ? '✕' : '5'}
          </div>
          <span className="timeline-label">
            {application.status === 'HIRED'
              ? 'Hired!'
              : application.status === 'REJECTED'
              ? 'Closed'
              : 'Decision'}
          </span>
        </div>
      </div>

      {hasInterview && (
        <div
          style={{
            marginTop: '12px',
            padding: '10px 14px',
            background: '#eef6ed',
            borderRadius: '8px',
            border: '1px solid #d4e6d2',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <div>
            <strong style={{ fontSize: '12px', color: '#274b33' }}>📅 Interview Scheduled</strong>
            <div style={{ fontSize: '11px', color: '#566e5c', marginTop: '2px' }}>
              {new Date(application.interviews[0].scheduled_at).toLocaleString()} (
              {application.interviews[0].interview_type})
            </div>
            {application.interviews[0].notes && (
              <small style={{ color: '#6d7c71', display: 'block', marginTop: '2px' }}>
                Note: {application.interviews[0].notes}
              </small>
            )}
          </div>
          {application.interviews[0].meeting_link && (
            <a
              href={application.interviews[0].meeting_link}
              target="_blank"
              rel="noreferrer"
              className="button button-primary"
              style={{ minHeight: '32px', padding: '0 12px', fontSize: '11px' }}
            >
              Join Meeting ↗
            </a>
          )}
        </div>
      )}
    </div>
  )
}

function CandidateDashboard() {
  const [applications, setApplications] = useState([])
  const [resumes, setResumes] = useState([])
  const [notifications, setNotifications] = useState([])
  const [interviews, setInterviews] = useState([])
  const [availableJobs, setAvailableJobs] = useState([])
  const [selectedAtsReport, setSelectedAtsReport] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [uploading, setUploading] = useState(false)
  const [notice, setNotice] = useState('')
  const [refresh, setRefresh] = useState(0)

  useEffect(() => {
    let active = true
    Promise.all([
      api.get('/applications/'),
      api.get('/resumes/'),
      api.get('/notifications/').catch(() => ({ data: [] })),
      api.get('/interviews/').catch(() => ({ data: [] })),
      getJobs({ ordering: '-created_at' }).catch(() => []),
    ])
      .then(([apps, files, notifs, ints, jobsData]) => {
        if (active) {
          setApplications(Array.isArray(apps.data) ? apps.data : apps.data.results || [])
          setResumes(Array.isArray(files.data) ? files.data : files.data.results || [])
          setNotifications(Array.isArray(notifs.data) ? notifs.data : notifs.data.results || [])
          setInterviews(Array.isArray(ints.data) ? ints.data : ints.data.results || [])
          setAvailableJobs(Array.isArray(jobsData) ? jobsData : jobsData.results || [])
        }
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
  }, [refresh])

  async function uploadResume(event) {
    const file = event.target.files?.[0]
    if (!file) return
    setUploading(true)
    setNotice('')
    try {
      const body = new FormData()
      body.append('file', file)
      await api.post('/resumes/', body)
      setNotice('Resume uploaded successfully.')
      setRefresh(value => value + 1)
    } catch (err) {
      setNotice(messageFromError(err))
    } finally {
      setUploading(false)
      event.target.value = ''
    }
  }

  const statuses = applications.reduce(
    (counts, app) => ({ ...counts, [app.status]: (counts[app.status] || 0) + 1 }),
    {}
  )

  return (
    <div className="dashboard-content">
      <div className="stats-grid">
        <StatCard label="Applications sent" value={applications.length} icon="arrowUp" />
        <StatCard
          label="In review"
          value={(statuses.REVIEWING || 0) + (statuses.SUBMITTED || 0)}
          icon="clock"
        />
        <StatCard label="Shortlisted / Interviews" value={statuses.SHORTLISTED || 0} icon="check" />
      </div>

      {interviews.length > 0 && (
        <section className="panel" style={{ marginBottom: '1.5rem', background: '#f5faf4', borderColor: '#cfe0cb' }}>
          <div className="panel-heading">
            <div>
              <span className="section-kicker">CALENDAR</span>
              <h2>Upcoming Interviews ({interviews.length})</h2>
            </div>
          </div>
          <div style={{ display: 'grid', gap: '10px', marginTop: '10px' }}>
            {interviews.map(inv => (
              <div
                key={inv.id}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  background: 'white',
                  padding: '12px 16px',
                  borderRadius: '8px',
                  border: '1px solid #dce8db',
                }}
              >
                <div>
                  <strong style={{ fontSize: '13px', color: '#27382d' }}>
                    {inv.job_title} at {inv.company_name}
                  </strong>
                  <div style={{ fontSize: '11px', color: '#68776a', marginTop: '2px' }}>
                    📅 {new Date(inv.scheduled_at).toLocaleString()} · {inv.interview_type}
                  </div>
                  {inv.notes && (
                    <small style={{ color: '#889689', display: 'block', marginTop: '3px' }}>
                      Instructions: {inv.notes}
                    </small>
                  )}
                </div>
                {inv.meeting_link && (
                  <a
                    href={inv.meeting_link}
                    target="_blank"
                    rel="noreferrer"
                    className="button button-primary"
                    style={{ minHeight: '34px', padding: '0 14px', fontSize: '11px' }}
                  >
                    Join Meeting ↗
                  </a>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {notifications.length > 0 && (
        <section className="panel" style={{ marginBottom: '1.5rem' }}>
          <div className="panel-heading">
            <div>
              <span className="section-kicker">UPDATES</span>
              <h2>Notifications & Read Receipts</h2>
            </div>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', marginTop: '0.75rem' }}>
            {notifications.slice(0, 5).map(n => (
              <div key={n.id} className="notice notice-success" style={{ margin: 0 }}>
                <Icon name="check" size={15} /> {n.message}
                <small style={{ marginLeft: 'auto', opacity: 0.7 }}>{formatDate(n.created_at)}</small>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* ATS Resume Pre-Screening Checker */}
      <AtsResumeChecker resumes={resumes} jobs={availableJobs} />

      <div className="dashboard-columns">
        <section className="panel applications-panel">
          <div className="panel-heading">
            <div>
              <span className="section-kicker">YOUR PROGRESS</span>
              <h2>Applications & Tracking</h2>
            </div>
            <Link to="/" className="text-link">
              Explore jobs <Icon name="arrow" size={15} />
            </Link>
          </div>
          {error && <div className="notice notice-error">{error}</div>}
          {loading ? (
            <p className="muted-copy">Loading your applications…</p>
          ) : applications.length ? (
            <div className="application-list">
              {applications.map(application => (
                <div
                  key={application.id}
                  style={{
                    padding: '16px',
                    borderBottom: '1px solid #eff3ee',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
                      <div className="application-company">
                        {(application.job_title || 'J')[0]}
                      </div>
                      <div className="application-info">
                        <strong>{application.job_title || `Job #${application.job}`}</strong>
                        <span>{application.company_name || 'Growing team'}</span>
                      </div>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      {application.ats_score != null && (
                        <button
                          type="button"
                          className={`ats-badge ${
                            application.ats_score >= 80
                              ? 'ats-badge-green'
                              : application.ats_score >= 60
                              ? 'ats-badge-amber'
                              : 'ats-badge-red'
                          }`}
                          onClick={() =>
                            setSelectedAtsReport(
                              application.ats_report && Object.keys(application.ats_report).length > 0
                                ? application.ats_report
                                : { ats_score: application.ats_score }
                            )
                          }
                          title="View ATS Score & keyword breakdown"
                        >
                          🎯 {application.ats_score}% ATS
                        </button>
                      )}
                      <span className={`status-pill status-${(application.status || '').toLowerCase()}`}>
                        {(application.status || '').replaceAll('_', ' ')}
                      </span>
                    </div>
                  </div>

                  {/* Interactive Status & View-Receipt Stepper */}
                  <ApplicationTracker application={application} />
                </div>
              ))}
            </div>
          ) : (
            <div className="panel-empty">
              <span className="empty-icon"><Icon name="briefcase" /></span>
              <h3>Your next step is out there</h3>
              <p>When you apply for a role, it’ll show up here with live status tracking.</p>
              <Link className="button button-primary" to="/">
                Find a role <Icon name="arrow" size={16} />
              </Link>
            </div>
          )}
        </section>

        <section className="panel resume-panel">
          <div className="panel-heading">
            <div>
              <span className="section-kicker">BE READY TO APPLY</span>
              <h2>Your resumes</h2>
            </div>
            <span className="resume-count">{resumes.length}/5</span>
          </div>
          <p className="panel-description">Keep your experience ready to share with hiring teams.</p>
          <label className={`upload-box ${uploading ? 'uploading' : ''}`}>
            <input
              type="file"
              accept=".pdf,.doc,.docx"
              disabled={uploading || resumes.length >= 5}
              onChange={uploadResume}
            />
            <span className="upload-icon"><Icon name="file" size={19} /></span>
            <strong>{uploading ? 'Uploading resume…' : 'Add a resume'}</strong>
            <small>PDF, DOC, or DOCX · max 5 MB</small>
          </label>
          {notice && <p className="inline-notice">{notice}</p>}
          <div className="resume-list">
            {resumes.map(item => (
              <div key={item.id} className="resume-item">
                <Icon name="file" size={17} />
                <span>{item.original_name || 'Resume'}</span>
                <small>{formatDate(item.uploaded_at)}</small>
              </div>
            ))}
          </div>
        </section>
      </div>

      {selectedAtsReport && (
        <AtsModal
          report={selectedAtsReport}
          onClose={() => setSelectedAtsReport(null)}
          title="Application ATS Screening Report"
        />
      )}
    </div>
  )
}

function EmployerDashboard({ user }) {
  const companyStorageKey = `recruitpro_company_id_${user.id}`
  const [companyId, setCompanyId] = useState(() =>
    user.company_id ? String(user.company_id) : localStorage.getItem(companyStorageKey) || ''
  )
  const [applications, setApplications] = useState([])
  const [jobs, setJobs] = useState([])
  const [selectedAtsApp, setSelectedAtsApp] = useState(null)
  const [companyForm, setCompanyForm] = useState({
    name: '',
    location: '',
    website: '',
    description: '',
  })
  const [jobForm, setJobForm] = useState({
    title: '',
    description: '',
    location: '',
    employment_type: 'FULL_TIME',
    experience_min: 0,
    experience_max: '',
    salary_min: '',
    salary_max: '',
    status: 'PUBLISHED',
  })
  const [editingJobId, setEditingJobId] = useState(null)
  const [loading, setLoading] = useState(Boolean(companyId))
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [refresh, setRefresh] = useState(0)

  // Interview scheduling modal state
  const [schedulingApp, setSchedulingApp] = useState(null)
  const [interviewForm, setInterviewForm] = useState({
    scheduled_at: '',
    interview_type: 'ONLINE',
    meeting_link: '',
    notes: '',
  })
  const [scheduling, setScheduling] = useState(false)

  useEffect(() => {
    if (user.company_id) {
      const profileCompanyId = String(user.company_id)
      setCompanyId(profileCompanyId)
      localStorage.setItem(companyStorageKey, profileCompanyId)
    }
  }, [companyStorageKey, user.company_id])

  const loadWorkspace = useCallback(async () => {
    if (!companyId) {
      setLoading(false)
      return
    }
    setLoading(true)
    setError('')
    try {
      const [appsResponse, jobsResponse] = await Promise.all([
        api.get('/applications/employer/'),
        getJobs({ company: companyId, ordering: '-created_at' }),
      ])
      setApplications(
        Array.isArray(appsResponse.data) ? appsResponse.data : appsResponse.data.results || []
      )
      const allJobs = Array.isArray(jobsResponse) ? jobsResponse : jobsResponse.results || []
      setJobs(allJobs.filter(job => String(job.company) === String(companyId)))
    } catch (err) {
      setError(messageFromError(err))
    } finally {
      setLoading(false)
    }
  }, [companyId])

  useEffect(() => {
    loadWorkspace()
  }, [loadWorkspace, refresh])

  async function createCompany(event) {
    event.preventDefault()
    setSaving(true)
    setError('')
    try {
      const { data } = await api.post('/companies/', companyForm)
      localStorage.setItem(companyStorageKey, String(data.id))
      setCompanyId(String(data.id))
      setNotice('Your company profile is ready. You can now post a role.')
    } catch (err) {
      setError(messageFromError(err))
    } finally {
      setSaving(false)
    }
  }

  function resetJobForm() {
    setEditingJobId(null)
    setJobForm({
      title: '',
      description: '',
      location: '',
      employment_type: 'FULL_TIME',
      experience_min: 0,
      experience_max: '',
      salary_min: '',
      salary_max: '',
      status: 'PUBLISHED',
    })
  }

  function editJob(job) {
    setEditingJobId(job.id)
    setJobForm({
      title: job.title,
      description: job.description,
      location: job.location,
      employment_type: job.employment_type,
      experience_min: job.experience_min ?? 0,
      experience_max: job.experience_max ?? '',
      salary_min: job.salary_min ?? '',
      salary_max: job.salary_max ?? '',
      status: job.status,
    })
    setError('')
    setNotice('')
  }

  async function saveJob(event) {
    event.preventDefault()
    setSaving(true)
    setError('')
    setNotice('')
    const payload = {
      ...jobForm,
      company: Number(companyId),
      experience_min: Number(jobForm.experience_min || 0),
      experience_max: jobForm.experience_max === '' ? null : Number(jobForm.experience_max),
      salary_min: jobForm.salary_min || null,
      salary_max: jobForm.salary_max || null,
    }
    try {
      if (editingJobId) {
        await api.patch(`/jobs/${editingJobId}/`, payload)
        setNotice('Your opportunity was updated.')
      } else {
        await api.post('/jobs/', payload)
        setNotice('Your opportunity is live.')
      }
      resetJobForm()
      setRefresh(value => value + 1)
    } catch (err) {
      setError(messageFromError(err))
    } finally {
      setSaving(false)
    }
  }

  async function deleteJob(job) {
    const confirmed = window.confirm(
      `Delete "${job.title}"? This will also remove its applications and cannot be undone.`
    )
    if (!confirmed) return
    setError('')
    setNotice('')
    try {
      await api.delete(`/jobs/${job.id}/`)
      setJobs(items => items.filter(item => item.id !== job.id))
      setApplications(items => items.filter(item => String(item.job) !== String(job.id)))
      if (editingJobId === job.id) resetJobForm()
      setNotice('The opportunity was deleted.')
    } catch (err) {
      setError(messageFromError(err))
    }
  }

  async function viewResumeAndMark(application) {
    if (application.resume_file) {
      window.open(application.resume_file, '_blank', 'noreferrer')
    }
    if (!application.viewed_at) {
      try {
        const { data } = await api.post(`/applications/${application.id}/mark-viewed/`)
        setApplications(items =>
          items.map(app => (app.id === application.id ? { ...app, viewed_at: data.viewed_at, status: data.status } : app))
        )
      } catch {
        // Soft fail
      }
    }
  }

  async function updateStatus(application, status) {
    setError('')
    try {
      await api.patch(`/applications/${application.id}/status/`, { status })
      setApplications(items =>
        items.map(item => (item.id === application.id ? { ...item, status } : item))
      )
    } catch (err) {
      setError(messageFromError(err))
    }
  }

  async function submitInterview(event) {
    event.preventDefault()
    if (!schedulingApp) return
    setScheduling(true)
    setError('')
    try {
      await api.post(`/applications/${schedulingApp.id}/schedule-interview/`, interviewForm)
      setNotice(`Interview scheduled with ${schedulingApp.candidate_email}. Candidate was notified.`)
      setSchedulingApp(null)
      setInterviewForm({ scheduled_at: '', interview_type: 'ONLINE', meeting_link: '', notes: '' })
      setRefresh(v => v + 1)
    } catch (err) {
      setError(messageFromError(err))
    } finally {
      setScheduling(false)
    }
  }

  if (!companyId) {
    return (
      <div className="employer-setup">
        <div className="setup-intro">
          <span className="setup-icon"><Icon name="building" size={22} /></span>
          <span className="section-kicker">ONE-TIME SETUP</span>
          <h2>Introduce your company.</h2>
          <p>
            Create your company profile to start sharing openings with candidates. You’ll be
            connected as its employer.
          </p>
        </div>
        <form className="panel setup-form" onSubmit={createCompany}>
          <div className="form-row">
            <label className="form-label">
              Company name
              <input
                required
                value={companyForm.name}
                onChange={event => setCompanyForm({ ...companyForm, name: event.target.value })}
              />
            </label>
            <label className="form-label">
              Location
              <input
                required
                value={companyForm.location}
                onChange={event => setCompanyForm({ ...companyForm, location: event.target.value })}
                placeholder="City, country"
              />
            </label>
          </div>
          <label className="form-label">
            Website <span>Optional</span>
            <input
              type="url"
              value={companyForm.website}
              onChange={event => setCompanyForm({ ...companyForm, website: event.target.value })}
              placeholder="https://"
            />
          </label>
          <label className="form-label">
            About your company <span>Optional</span>
            <textarea
              rows="4"
              value={companyForm.description}
              onChange={event => setCompanyForm({ ...companyForm, description: event.target.value })}
            />
          </label>
          {error && <div className="form-message">{error}</div>}
          <button disabled={saving} className="button button-primary">
            {saving ? 'Creating profile…' : 'Create company profile'} <Icon name="arrow" size={17} />
          </button>
        </form>
      </div>
    )
  }

  return (
    <div className="dashboard-content employer-content">
      <div className="stats-grid">
        <StatCard label="Open roles" value={jobs.length} icon="briefcase" />
        <StatCard label="Candidates" value={applications.length} icon="file" />
        <StatCard
          label="Shortlisted / Interiews"
          value={applications.filter(app => app.status === 'SHORTLISTED').length}
          icon="check"
        />
      </div>
      {error && <div className="notice notice-error">{error}</div>}
      {notice && (
        <div className="notice notice-success">
          <Icon name="check" />{notice}
        </div>
      )}
      <div className="dashboard-columns employer-columns">
        <section className="panel post-job-panel">
          <div className="panel-heading">
            <div>
              <span className="section-kicker">GROW YOUR TEAM</span>
              <h2>{editingJobId ? 'Edit opportunity' : 'Post an opportunity'}</h2>
            </div>
          </div>
          <form className="post-job-form" onSubmit={saveJob}>
            <label className="form-label">
              Job title
              <input
                required
                value={jobForm.title}
                onChange={event => setJobForm({ ...jobForm, title: event.target.value })}
                placeholder="e.g. Product Designer"
              />
            </label>
            <div className="form-row">
              <label className="form-label">
                Location
                <input
                  required
                  value={jobForm.location}
                  onChange={event => setJobForm({ ...jobForm, location: event.target.value })}
                />
              </label>
              <label className="form-label">
                Employment type
                <select
                  value={jobForm.employment_type}
                  onChange={event => setJobForm({ ...jobForm, employment_type: event.target.value })}
                >
                  <option value="FULL_TIME">Full-time</option>
                  <option value="PART_TIME">Part-time</option>
                  <option value="CONTRACT">Contract</option>
                  <option value="INTERN">Internship</option>
                </select>
              </label>
            </div>
            <label className="form-label">
              Role description
              <textarea
                rows="5"
                required
                value={jobForm.description}
                onChange={event => setJobForm({ ...jobForm, description: event.target.value })}
              />
            </label>
            <div className="form-row">
              <label className="form-label">
                Experience from (years)
                <input
                  type="number"
                  min="0"
                  value={jobForm.experience_min}
                  onChange={event => setJobForm({ ...jobForm, experience_min: event.target.value })}
                />
              </label>
              <label className="form-label">
                Experience to (years)
                <input
                  type="number"
                  min="0"
                  value={jobForm.experience_max}
                  onChange={event => setJobForm({ ...jobForm, experience_max: event.target.value })}
                />
              </label>
            </div>
            <div className="form-row">
              <label className="form-label">
                Salary from (₹/year)
                <input
                  type="number"
                  min="0"
                  value={jobForm.salary_min}
                  onChange={event => setJobForm({ ...jobForm, salary_min: event.target.value })}
                />
              </label>
              <label className="form-label">
                Salary to (₹/year)
                <input
                  type="number"
                  min="0"
                  value={jobForm.salary_max}
                  onChange={event => setJobForm({ ...jobForm, salary_max: event.target.value })}
                />
              </label>
            </div>
            <div className="job-form-actions">
              <button disabled={saving} className="button button-primary button-full">
                {saving ? 'Saving…' : editingJobId ? 'Save changes' : 'Publish opportunity'}{' '}
                <Icon name="arrow" size={17} />
              </button>
              {editingJobId && (
                <button
                  type="button"
                  className="button button-secondary button-full"
                  onClick={resetJobForm}
                >
                  Cancel edit
                </button>
              )}
            </div>
          </form>
        </section>

        <div className="employer-right-column">
          <section className="panel employer-roles-panel">
            <div className="panel-heading">
              <div>
                <span className="section-kicker">YOUR TEAM</span>
                <h2>Posted roles</h2>
              </div>
            </div>
            {loading ? (
              <p className="muted-copy">Loading roles…</p>
            ) : jobs.length ? (
              <div className="role-list">
                {jobs.map(job => (
                  <div className="role-row" key={job.id}>
                    <div className="role-icon">
                      <Icon name="briefcase" size={17} />
                    </div>
                    <div className="role-info">
                      <strong>{job.title}</strong>
                      <span>{job.location}</span>
                    </div>
                    <span
                      className={`status-pill ${job.status === 'PUBLISHED' ? 'status-hired' : ''}`}
                    >
                      {job.status}
                    </span>
                    <div className="role-actions">
                      <button type="button" className="text-button" onClick={() => editJob(job)}>
                        Edit
                      </button>
                      <button
                        type="button"
                        className="text-button text-button-danger"
                        onClick={() => deleteJob(job)}
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="muted-copy">Your published opportunities will appear here.</p>
            )}
          </section>

          <section className="panel employer-apps-panel">
            <div className="panel-heading">
              <div>
                <span className="section-kicker">TALENT PIPELINE</span>
                <h2>Recent Applicants & Read Status</h2>
              </div>
            </div>
            {loading ? (
              <p className="muted-copy">Loading applicants…</p>
            ) : applications.length ? (
              <div className="applicant-list">
                {applications.map(application => (
                  <div className="applicant-row" key={application.id} style={{ alignItems: 'flex-start' }}>
                    <div className="applicant-avatar">
                      {(application.candidate_email || 'C')[0].toUpperCase()}
                    </div>
                    <div className="applicant-details">
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                        <strong>{application.candidate_email || 'Candidate'}</strong>
                        {application.ats_score != null ? (
                          <button
                            type="button"
                            className={`ats-badge ${
                              application.ats_score >= 80
                                ? 'ats-badge-green'
                                : application.ats_score >= 60
                                ? 'ats-badge-amber'
                                : 'ats-badge-red'
                            }`}
                            onClick={() => setSelectedAtsApp(application)}
                            title="Click to view full ATS score & keyword match breakdown"
                          >
                            🎯 {application.ats_score}% ATS Match
                          </button>
                        ) : null}
                        {application.viewed_at ? (
                          <span style={{ fontSize: '10px', color: '#165e2a', background: '#e9f6ea', padding: '2px 6px', borderRadius: '4px' }}>
                            ✓ Viewed
                          </span>
                        ) : (
                          <span style={{ fontSize: '10px', color: '#885800', background: '#fff7e6', padding: '2px 6px', borderRadius: '4px' }}>
                            ● Unread
                          </span>
                        )}
                      </div>
                      <span>
                        {application.job_title} · Applied {formatDate(application.applied_at)}
                      </span>

                      <div className="applicant-actions" style={{ marginTop: '8px', flexWrap: 'wrap', gap: '8px' }}>
                        {application.resume_file ? (
                          <button
                            type="button"
                            className="text-button"
                            onClick={() => viewResumeAndMark(application)}
                          >
                            📄 View resume
                          </button>
                        ) : (
                          <span className="muted-copy">No resume</span>
                        )}

                        {application.ats_score != null && (
                          <button
                            type="button"
                            className="button button-secondary"
                            style={{ minHeight: '28px', padding: '0 8px', fontSize: '10px' }}
                            onClick={() => setSelectedAtsApp(application)}
                          >
                            📊 View ATS Audit
                          </button>
                        )}

                        <button
                          type="button"
                          className="button button-secondary"
                          style={{ minHeight: '28px', padding: '0 8px', fontSize: '10px' }}
                          onClick={() => setSchedulingApp(application)}
                        >
                          📅 Schedule Interview
                        </button>

                        <select
                          aria-label={`Application status for ${application.candidate_email}`}
                          value={application.status}
                          onChange={event => updateStatus(application, event.target.value)}
                        >
                          <option value="SUBMITTED">Submitted</option>
                          <option value="REVIEWING">Reviewing</option>
                          <option value="SHORTLISTED">Shortlisted</option>
                          <option value="REJECTED">Rejected</option>
                          <option value="HIRED">Hired</option>
                        </select>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="muted-copy">Candidates who apply to your roles will appear here.</p>
            )}
          </section>
        </div>
      </div>

      {/* Schedule Interview Modal */}
      {schedulingApp && (
        <div className="modal-overlay" onClick={() => setSchedulingApp(null)}>
          <div className="modal-card" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Schedule Interview with {schedulingApp.candidate_email}</h3>
              <button
                type="button"
                className="icon-button"
                onClick={() => setSchedulingApp(null)}
              >
                ✕
              </button>
            </div>
            <form onSubmit={submitInterview}>
              <div style={{ display: 'grid', gap: '12px' }}>
                <label className="form-label">
                  Date and Time
                  <input
                    type="datetime-local"
                    required
                    value={interviewForm.scheduled_at}
                    onChange={e => setInterviewForm({ ...interviewForm, scheduled_at: e.target.value })}
                  />
                </label>
                <label className="form-label">
                  Interview Type
                  <select
                    value={interviewForm.interview_type}
                    onChange={e => setInterviewForm({ ...interviewForm, interview_type: e.target.value })}
                  >
                    <option value="ONLINE">Video Meeting (Google Meet / Zoom)</option>
                    <option value="TECHNICAL">Technical Architecture Screen</option>
                    <option value="HR">HR & Cultural Fit</option>
                    <option value="ONSITE">In-Person Office Interview</option>
                  </select>
                </label>
                <label className="form-label">
                  Meeting Link <span>Optional</span>
                  <input
                    type="url"
                    placeholder="https://meet.google.com/..."
                    value={interviewForm.meeting_link}
                    onChange={e => setInterviewForm({ ...interviewForm, meeting_link: e.target.value })}
                  />
                </label>
                <label className="form-label">
                  Preparation Notes for Candidate <span>Optional</span>
                  <textarea
                    rows="3"
                    placeholder="e.g. Please be ready with your laptop and portfolio demo."
                    value={interviewForm.notes}
                    onChange={e => setInterviewForm({ ...interviewForm, notes: e.target.value })}
                  />
                </label>
              </div>
              <div className="modal-actions">
                <button
                  type="button"
                  className="button button-secondary"
                  onClick={() => setSchedulingApp(null)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={scheduling}
                  className="button button-primary"
                >
                  {scheduling ? 'Scheduling…' : 'Confirm & Notify Candidate'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Employer ATS Breakdown Modal */}
      {selectedAtsApp && (
        <AtsModal
          report={
            selectedAtsApp.ats_report && Object.keys(selectedAtsApp.ats_report).length > 0
              ? selectedAtsApp.ats_report
              : { ats_score: selectedAtsApp.ats_score }
          }
          onClose={() => setSelectedAtsApp(null)}
          title={`Candidate ATS Audit · ${selectedAtsApp.candidate_email}`}
        />
      )}
    </div>
  )
}
