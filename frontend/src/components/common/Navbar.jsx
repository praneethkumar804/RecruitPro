import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import Icon from './Icon'

export default function Navbar() {
  const { user, logoutUser } = useAuth()
  const [mobileOpen, setMobileOpen] = useState(false)

  return (
    <header className="site-header">
      <div className="header-inner">
        <Link className="brand" to="/" aria-label="RecruitPro home">
          <span className="brand-symbol"><Icon name="spark" size={19} /></span>
          recruit<span className="brand-accent">pro</span>
        </Link>
        <button
          className="mobile-menu-button"
          onClick={() => setMobileOpen(open => !open)}
          aria-label="Toggle navigation"
        >
          <Icon name={mobileOpen ? 'close' : 'menu'} />
        </button>
        <nav className={`main-nav ${mobileOpen ? 'nav-open' : ''}`}>
          <Link to="/" onClick={() => setMobileOpen(false)}>Find a job</Link>
          {user && <Link to="/dashboard" onClick={() => setMobileOpen(false)}>Dashboard</Link>}
          {user && <Link to="/network" onClick={() => setMobileOpen(false)}>Network</Link>}
          <Link
            to={user?.role === 'EMPLOYER' ? '/dashboard' : '/register'}
            state={user ? undefined : { role: 'EMPLOYER' }}
            onClick={() => setMobileOpen(false)}
          >
            For employers
          </Link>
        </nav>
        <div className="header-actions">
          {user ? (
            <>
              <Link className="avatar-link" to="/dashboard">
                <span className="avatar">{(user.first_name || user.email || 'U')[0].toUpperCase()}</span>
                <span className="header-user">{user.first_name || 'My account'}</span>
              </Link>
              <button
                className="icon-button logout-button"
                onClick={logoutUser}
                title="Sign out"
                aria-label="Sign out"
              >
                <Icon name="logout" />
              </button>
            </>
          ) : (
            <>
              <Link className="button button-quiet header-login" to="/login">Sign in</Link>
              <Link className="button button-primary header-join" to="/register">
                Get started <Icon name="arrow" size={16} />
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  )
}
