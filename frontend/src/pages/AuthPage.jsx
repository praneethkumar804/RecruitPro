import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import Icon from '../components/common/Icon'
import { useAuth } from '../context/AuthContext'
import { messageFromError } from '../utils/formatters'

export default function AuthPage({ mode }) {
  const isRegister = mode === 'register'
  const navigate = useNavigate()
  const location = useLocation()
  const { loginUser, registerUser } = useAuth()

  const returnTo = location.state?.from || '/dashboard'
  const [role, setRole] = useState(location.state?.role || 'CANDIDATE')
  const [form, setForm] = useState({
    email: '',
    password: '',
    first_name: '',
    last_name: '',
    username: '',
  })
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function submit(event) {
    event.preventDefault()
    setError('')
    setLoading(true)
    try {
      if (isRegister) {
        await registerUser({ ...form, role })
      }
      await loginUser(form.email, form.password)
      navigate(returnTo, { replace: true })
    } catch (err) {
      setError(messageFromError(err))
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="auth-page">
      <div className="auth-visual">
        <div className="auth-visual-inner">
          <div className="eyebrow">
            <span className="eyebrow-dot" /> THE FUTURE IS A GOOD FIT
          </div>
          <h1>
            {isRegister ? (
              <>
                A better next<br />
                <span>step starts here.</span>
              </>
            ) : (
              <>
                Good to see<br />
                <span>you again.</span>
              </>
            )}
          </h1>
          <p>
            {isRegister
              ? 'Create your free account and make room for what comes next.'
              : 'Your next opportunity could be just around the corner.'}
          </p>
          <div className="auth-visual-bottom">
            <span className="visual-mark"><Icon name="spark" size={18} /></span>
            <span>
              For the work you want.<br />
              <b>And the life around it.</b>
            </span>
          </div>
        </div>
        <div className="auth-circle circle-a" />
        <div className="auth-circle circle-b" />
      </div>

      <div className="auth-form-wrap">
        <div className="auth-form-inner">
          <span className="section-kicker">
            {isRegister ? 'START YOUR JOURNEY' : 'WELCOME BACK'}
          </span>
          <h2>{isRegister ? 'Create your account' : 'Sign in to RecruitPro'}</h2>
          <p className="auth-subtitle">
            {isRegister
              ? 'A few details and you’re on your way.'
              : 'Pick up right where you left off.'}
          </p>
          {isRegister && (
            <div className="role-picker">
              <button
                type="button"
                className={role === 'CANDIDATE' ? 'role-selected' : ''}
                onClick={() => setRole('CANDIDATE')}
              >
                <Icon name="file" size={17} /> I'm looking for work
              </button>
              <button
                type="button"
                className={role === 'EMPLOYER' ? 'role-selected' : ''}
                onClick={() => setRole('EMPLOYER')}
              >
                <Icon name="building" size={17} /> I'm hiring
              </button>
            </div>
          )}
          <form className="auth-form" onSubmit={submit}>
            {isRegister && (
              <div className="form-row">
                <label className="form-label">
                  First name
                  <input
                    value={form.first_name}
                    onChange={event => setForm({ ...form, first_name: event.target.value })}
                    autoComplete="given-name"
                    required
                  />
                </label>
                <label className="form-label">
                  Last name
                  <input
                    value={form.last_name}
                    onChange={event => setForm({ ...form, last_name: event.target.value })}
                    autoComplete="family-name"
                    required
                  />
                </label>
              </div>
            )}
            {isRegister && (
              <label className="form-label">
                Username
                <input
                  value={form.username}
                  onChange={event => setForm({ ...form, username: event.target.value })}
                  autoComplete="username"
                  required
                />
              </label>
            )}
            <label className="form-label">
              Email address
              <input
                type="email"
                value={form.email}
                onChange={event => setForm({ ...form, email: event.target.value })}
                autoComplete="email"
                required
              />
            </label>
            <label className="form-label">
              Password
              <input
                type="password"
                minLength={8}
                value={form.password}
                onChange={event => setForm({ ...form, password: event.target.value })}
                autoComplete={isRegister ? 'new-password' : 'current-password'}
                required
              />
              {isRegister && <span className="password-hint">Use at least 8 characters.</span>}
            </label>
            {error && <div role="alert" className="form-message">{error}</div>}
            <button
              className="button button-primary button-full auth-submit"
              disabled={loading}
            >
              {loading ? 'Please wait…' : isRegister ? 'Create account' : 'Sign in'}{' '}
              <Icon name="arrow" size={17} />
            </button>
          </form>
          <p className="auth-switch">
            {isRegister ? 'Already have an account?' : 'New to RecruitPro?'}{' '}
            <Link to={isRegister ? '/login' : '/register'}>
              {isRegister ? 'Sign in' : 'Create an account'}
            </Link>
          </p>
        </div>
      </div>
    </div>
  )
}
