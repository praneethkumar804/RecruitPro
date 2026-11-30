import { Link } from 'react-router-dom'
import Icon from '../components/common/Icon'

export default function NotFound() {
  return (
    <div className="page-width standalone-state">
      <div className="empty-state">
        <span className="section-kicker">LOST YOUR WAY?</span>
        <h2>That page moved on.</h2>
        <p>The opportunity is still out there. Let’s find another route.</p>
        <Link to="/" className="button button-primary">
          Back to home <Icon name="arrow" size={16} />
        </Link>
      </div>
    </div>
  )
}
