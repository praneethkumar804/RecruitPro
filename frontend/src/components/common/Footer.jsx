import { Link } from 'react-router-dom'
import Icon from './Icon'

export default function Footer() {
  return (
    <footer className="site-footer">
      <div className="footer-inner">
        <Link className="brand footer-brand" to="/">
          <span className="brand-symbol"><Icon name="spark" size={17} /></span>
          recruit<span className="brand-accent">pro</span>
        </Link>
        <p>Good work should find good people.</p>
        <span>© {new Date().getFullYear()} RecruitPro</span>
      </div>
    </footer>
  )
}
