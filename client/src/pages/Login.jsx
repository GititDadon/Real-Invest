import { useState } from 'react'
import { Link, Navigate, useLocation } from 'react-router-dom'
import { Eye, EyeOff, ArrowLeft, Loader2 } from 'lucide-react'

import GoogleLogin from '../components/auth/GoogleLogin'
import useAuth from '../hooks/useAuth'
import { getApiErrorMessage } from '../services/api'

import '../styles/auth.css'

export default function Login() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  const { login, isAuthenticated } = useAuth()
  const location = useLocation()

  // Back to the page that sent the user here, or to the dashboard
  const redirectTo = location.state?.from?.pathname || '/dashboard'

  if (isAuthenticated) {
    return <Navigate to={redirectTo} replace />
  }

  const handleSubmit = async (event) => {
    event.preventDefault()

    if (isSubmitting) return

    setError('')

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('יש להזין כתובת דוא״ל תקינה')
      return
    }

    if (password.length < 8) {
      setError('הסיסמה חייבת להכיל לפחות 8 תווים')
      return
    }

    setIsSubmitting(true)

    try {
      // Logged in now: the redirect above takes over
      await login({ email: email.trim(), password })
    } catch (err) {
      setError(getApiErrorMessage(err, {
        UNAUTHORIZED: 'כתובת הדוא״ל או הסיסמה שגויים',
        VALIDATION_ERROR: 'כתובת הדוא״ל או הסיסמה שגויים',
      }))
      setIsSubmitting(false)
    }
  }

  return (
    <section className="auth-container animate-fade-in">

      <div className="auth-heading">
        <h1>טוב שחזרתם</h1>
        <p>התחברו לחשבון המשקיע שלכם</p>
      </div>

      <GoogleLogin />

      <form
        className="auth-form"
        onSubmit={handleSubmit}
        noValidate
      >

        <div className="form-group">
          <label className="form-label" htmlFor="email">
            כתובת דוא״ל
          </label>

          <input
            id="email"
            className="form-input"
            type="email"
            placeholder="name@example.com"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value)
              setError('')
            }}
            autoComplete="email"
            dir="ltr"
            required
          />
        </div>

        <div className="form-group">
          <label className="form-label" htmlFor="password">
            סיסמה
          </label>

          <div className="password-field">
            <input
              id="password"
              className="form-input"
              type={showPassword ? 'text' : 'password'}
              placeholder="הזינו סיסמה"
              value={password}
              onChange={(e) => {
                setPassword(e.target.value)
                setError('')
              }}
              autoComplete="current-password"
              required
            />

            <button
              type="button"
              className="password-toggle"
              aria-label={
                showPassword
                  ? 'הסתרת סיסמה'
                  : 'הצגת סיסמה'
              }
              onClick={() => setShowPassword(prev => !prev)}
            >
              {showPassword
                ? <EyeOff size={20} />
                : <Eye size={20} />
              }
            </button>
          </div>
        </div>

        {error && (
          <div className="auth-error" role="alert">
            {error}
          </div>
        )}

        <button
          type="submit"
          className="btn btn-primary auth-submit"
          disabled={isSubmitting}
          aria-busy={isSubmitting}
        >
          {isSubmitting ? 'מתחברים…' : 'התחברות'}
          {isSubmitting
            ? <Loader2 className="animate-spin" size={18} aria-hidden="true" />
            : <ArrowLeft size={18} />
          }
        </button>

      </form>

      <p className="auth-footer">
        אין לכם חשבון?{' '}
        <Link to="/register">הירשמו עכשיו</Link>
      </p>

    </section>
  )
}