import { Link } from 'react-router-dom'
import Icon from '../common/Icon'
import { formatDate, formatSalary } from '../../utils/formatters'

export default function JobCard({ job }) {
  const companyInitial = (job.company_name || 'C').trim()[0].toUpperCase()

  return (
    <article className="job-card">
      <div className="job-card-top">
        <div className="company-logo">{companyInitial}</div>
        <span className="job-date">{formatDate(job.created_at)}</span>
      </div>
      <div className="job-card-company">{job.company_name || 'Growing team'}</div>
      <h3><Link to={`/jobs/${job.id}`}>{job.title}</Link></h3>
      <div className="job-meta">
        <span><Icon name="pin" size={15} />{job.location}</span>
        <span><Icon name="briefcase" size={15} />{(job.employment_type || 'ROLE').replaceAll('_', ' ').toLowerCase()}</span>
      </div>
      <div className="job-card-bottom">
        <span className="salary-label">{formatSalary(job.salary_min, job.salary_max)}</span>
        <Link className="card-arrow" to={`/jobs/${job.id}`} aria-label={`View ${job.title}`}>
          <Icon name="arrow" size={17} />
        </Link>
      </div>
    </article>
  )
}
