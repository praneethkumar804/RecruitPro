import { useEffect, useMemo, useState } from 'react'
import api, { getJobs } from '../api'
import Icon from '../components/common/Icon'
import JobCard from '../components/jobs/JobCard'
import { messageFromError } from '../utils/formatters'

export default function Home() {
  const [jobs, setJobs] = useState([])
  const [nextPageUrl, setNextPageUrl] = useState(null)
  const [totalCount, setTotalCount] = useState(0)
  const [loadingMore, setLoadingMore] = useState(false)
  const [search, setSearch] = useState('')
  const [location, setLocation] = useState('')
  const [type, setType] = useState('')
  const [filters, setFilters] = useState({ search: '', location: '', type: '' })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    setLoading(true)
    getJobs({
      ...(filters.search && { search: filters.search }),
      ...(filters.location && { location: filters.location }),
      ...(filters.type && { employment_type: filters.type }),
      ordering: '-created_at',
    })
      .then(data => {
        if (active) {
          if (Array.isArray(data)) {
            setJobs(data)
            setNextPageUrl(null)
            setTotalCount(data.length)
          } else {
            setJobs(data.results || [])
            setNextPageUrl(data.next || null)
            setTotalCount(data.count || 0)
          }
          setError('')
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
  }, [filters])

  async function loadMore() {
    if (!nextPageUrl || loadingMore) return
    setLoadingMore(true)
    try {
      // DRF returns absolute URLs like http://127.0.0.1:8000/api/jobs/?page=2
      // Strip the /api prefix so api.get() (baseURL='/api') doesn't double it
      const url = new URL(nextPageUrl)
      const relPath = url.pathname.replace(/^\/api/, '') + url.search
      const { data } = await api.get(relPath)
      const nextResults = Array.isArray(data) ? data : data.results || []
      setJobs(prev => [...prev, ...nextResults])
      setNextPageUrl(data.next || null)
    } catch (err) {
      setError(messageFromError(err))
    } finally {
      setLoadingMore(false)
    }
  }

  function submitSearch(event) {
    event.preventDefault()
    setFilters({ search: search.trim(), location: location.trim(), type })
  }

  function clearAllFilters() {
    setType('')
    setSearch('')
    setLocation('')
    setFilters({ search: '', location: '', type: '' })
  }

  const activeFilters = useMemo(
    () => [filters.search, filters.location, filters.type].filter(Boolean).length,
    [filters]
  )

  return (
    <>
      <section className="hero">
        <div className="hero-decoration hero-decoration-one" />
        <div className="hero-decoration hero-decoration-two" />
        <div className="hero-inner">
          <div className="hero-copy">
            <div className="eyebrow">
              <span className="eyebrow-dot" /> YOUR NEXT CHAPTER STARTS HERE
            </div>
            <h1>
              Find work that<br />
              <span>feels like you.</span>
            </h1>
            <p>
              Discover opportunities built around your ambitions. The right role is
              closer than you think.
            </p>
          </div>
          <div className="hero-note">
            <span className="note-icon"><Icon name="spark" size={17} /></span>
            <span>
              <strong>Make your next move</strong>
              <small>Explore roles from growing teams</small>
            </span>
          </div>
          <form className="search-panel" onSubmit={submitSearch}>
            <label className="search-field">
              <Icon name="search" />
              <span className="sr-only">Job title or keyword</span>
              <input
                value={search}
                onChange={event => setSearch(event.target.value)}
                placeholder="Job title, skill, or keyword"
              />
            </label>
            <span className="search-divider" />
            <label className="search-field search-location">
              <Icon name="pin" />
              <span className="sr-only">Location</span>
              <input
                value={location}
                onChange={event => setLocation(event.target.value)}
                placeholder="City or region"
              />
            </label>
            <button type="submit" className="button button-primary search-button">
              Search jobs <Icon name="arrow" size={17} />
            </button>
          </form>
          <div className="hero-footnote">
            <span><Icon name="check" size={15} /> Real opportunities</span>
            <span><Icon name="check" size={15} /> A better next step</span>
          </div>
        </div>
        <div className="hero-art" aria-hidden="true">
          <div className="art-orbit orbit-one" />
          <div className="art-orbit orbit-two" />
          <div className="art-card art-card-main">
            <div className="art-window-dots"><i /><i /><i /></div>
            <div className="art-avatar art-avatar-one">A</div>
            <div className="art-lines"><i /><i /><i /></div>
            <div className="art-mini-card">
              <span className="mini-check"><Icon name="check" size={15} /></span>
              <span><b>You're on your way</b><small>New opportunity found</small></span>
            </div>
          </div>
          <div className="art-badge">
            <span><Icon name="spark" size={17} /></span> A fresh start<br />
            <b>looks good on you.</b>
          </div>
        </div>
      </section>

      <section className="jobs-section page-width" id="opportunities">
        <div className="section-topline">
          <span className="section-kicker">CURATED FOR YOUR NEXT MOVE</span>
          <span className="live-indicator"><i /> Updated opportunities</span>
        </div>
        <div className="section-heading">
          <div>
            <h2>Explore open roles</h2>
            <p>Find a position that fits your life and your goals.</p>
          </div>
          <div className="job-count">
            {loading ? '…' : totalCount || jobs.length}
            <span> roles</span>
          </div>
        </div>
        <div className="filter-row">
          <div className="filter-label">Filter by</div>
          {[
            ['', 'All roles'],
            ['FULL_TIME', 'Full-time'],
            ['PART_TIME', 'Part-time'],
            ['CONTRACT', 'Contract'],
            ['INTERN', 'Internship'],
          ].map(([value, label]) => (
            <button
              key={value || 'all'}
              className={`filter-chip ${type === value ? 'chip-active' : ''}`}
              onClick={() => {
                setType(value)
                setFilters(current => ({ ...current, type: value }))
              }}
            >
              {label}
            </button>
          ))}
          {activeFilters > 0 && (
            <button className="clear-filters" onClick={clearAllFilters}>
              Clear filters
            </button>
          )}
        </div>
        {error && (
          <div className="notice notice-error">
            <strong>Couldn't load opportunities.</strong> {error}{' '}
            <button onClick={() => setFilters({ ...filters })}>Try again</button>
          </div>
        )}
        {loading ? (
          <div className="job-grid">
            {[1, 2, 3].map(item => (
              <div className="job-card skeleton-card" key={item}>
                <span className="skeleton skeleton-logo" />
                <span className="skeleton skeleton-line" />
                <span className="skeleton skeleton-line short" />
                <span className="skeleton skeleton-line" />
              </div>
            ))}
          </div>
        ) : jobs.length ? (
          <>
            <div className="job-grid">
              {jobs.map(job => (
                <JobCard key={job.id} job={job} />
              ))}
            </div>
            {nextPageUrl && (
              <div style={{ textAlign: 'center', marginTop: '2rem' }}>
                <button
                  className="button button-secondary"
                  onClick={loadMore}
                  disabled={loadingMore}
                >
                  {loadingMore ? 'Loading more…' : 'Load more roles'}
                </button>
              </div>
            )}
          </>
        ) : (
          !error && (
            <div className="empty-state">
              <span className="empty-icon"><Icon name="search" size={23} /></span>
              <h3>No matching roles just yet</h3>
              <p>Try a different title or location. New opportunities are added as teams grow.</p>
              <button className="button button-secondary" onClick={clearAllFilters}>
                See all opportunities
              </button>
            </div>
          )
        )}
      </section>
    </>
  )
}
