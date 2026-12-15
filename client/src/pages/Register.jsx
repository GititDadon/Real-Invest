import { useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Eye,
  EyeOff,
  ArrowLeft,
  CheckCircle2,
} from 'lucide-react'

import GoogleLogin from '../components/auth/GoogleLogin'
import '../styles/auth.css'

export default function Register() {
  const [form, setForm] = useState({
    fullName: '',
    email: '',
    password: '',
    confirmPassword: '',
  })

  const [showPassword, setShowPassword] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)
  const [errors, setErrors] = useState({})
  const [success, setSuccess] = useState(false)

  const passwordChecks = [
    form.password.length >= 8,
    /[A-Z]/.test(form.password),
    /[0-9]/.test(form.password),
    /[^A-Za-z0-9\s]/.test(form.password),
  ]

  const strength = passwordChecks.filter(Boolean).length

  const strengthLabels = [
    'חלשה',
    'חלשה',
    'בינונית',
    'טובה',
    'חזקה',
  ]

  const handleChange = (event) => {
    const { name, value } = event.target

    setForm(prev => ({
      ...prev,
      [name]: value,
    }))

    setErrors(prev => ({
      ...prev,
      [name]: '',
      ...(name === 'password' ? { confirmPassword: '' } : {}),
    }))

    setSuccess(false)
  }

  const validate = () => {
    const newErrors = {}

    if (form.fullName.trim().length < 2) {
      newErrors.fullName = 'יש להזין שם מלא'
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      newErrors.email = 'כתובת דוא״ל אינה תקינה'
    }

    if (form.password.length < 8) {
      newErrors.password = 'הסיסמה חייבת להכיל לפחות 8 תווים'
    }

    if (
      !form.confirmPassword ||
      form.password !== form.confirmPassword
    ) {
      newErrors.confirmPassword = 'הסיסמאות אינן תואמות'
    }

    return newErrors
  }

  const handleSubmit = (event) => {
    event.preventDefault()

    const validationErrors = validate()

    setErrors(validationErrors)
    setSuccess(false)

    if (Object.keys(validationErrors).length > 0) {
      return
    }

    // Backend integration will be added later
    setSuccess(true)
  }

  return (
    <section className="auth-container register-container">

      <div className="auth-heading">
        <h1>בואו נתחיל להשקיע חכם.</h1>
        <p>צרו את חשבון המשקיע שלכם ב־RealVest</p>
      </div>

      {/* Google authentication */}

      <GoogleLogin />

      <form
        className="auth-form"
        onSubmit={handleSubmit}
        noValidate
      >

        {/* Full name */}

        <div className="form-group">
          <label className="form-label" htmlFor="fullName">
            שם מלא
          </label>

          <input
            id="fullName"
            name="fullName"
            className={`form-input ${errors.fullName ? 'input-invalid' : ''}`}
            value={form.fullName}
            onChange={handleChange}
            placeholder="השם המלא שלכם"
            autoComplete="name"
            aria-invalid={!!errors.fullName}
            required
          />

          {errors.fullName && (
            <span className="field-error" role="alert">
              {errors.fullName}
            </span>
          )}
        </div>

        {/* Email */}

        <div className="form-group">
          <label className="form-label" htmlFor="email">
            כתובת דוא״ל
          </label>

          <input
            id="email"
            name="email"
            type="email"
            className={`form-input ${errors.email ? 'input-invalid' : ''}`}
            value={form.email}
            onChange={handleChange}
            placeholder="name@example.com"
            autoComplete="email"
            dir="ltr"
            aria-invalid={!!errors.email}
            required
          />

          {errors.email && (
            <span className="field-error" role="alert">
              {errors.email}
            </span>
          )}
        </div>

        {/* Password */}

        <div className="form-group">
          <label className="form-label" htmlFor="password">
            סיסמה
          </label>

          <div className="password-field">
            <input
              id="password"
              name="password"
              type={showPassword ? 'text' : 'password'}
              className={`form-input ${errors.password ? 'input-invalid' : ''}`}
              value={form.password}
              onChange={handleChange}
              placeholder="לפחות 8 תווים"
              autoComplete="new-password"
              aria-invalid={!!errors.password}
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

          {/* Password strength */}

          {form.password && (
            <div className="password-strength">

              <div className="strength-bars">
                {[1, 2, 3, 4].map(level => (
                  <span
                    key={level}
                    className={
                      level <= strength
                        ? `strength-bar level-${strength}`
                        : 'strength-bar'
                    }
                  />
                ))}
              </div>

              <span className="strength-label">
                חוזק הסיסמה: {strengthLabels[strength]}
              </span>

            </div>
          )}

          {errors.password && (
            <span className="field-error" role="alert">
              {errors.password}
            </span>
          )}
        </div>

        {/* Confirm password */}

        <div className="form-group">
          <label
            className="form-label"
            htmlFor="confirmPassword"
          >
            אימות סיסמה
          </label>

          <div className="password-field">
            <input
              id="confirmPassword"
              name="confirmPassword"
              type={showConfirm ? 'text' : 'password'}
              className={`form-input ${errors.confirmPassword ? 'input-invalid' : ''}`}
              value={form.confirmPassword}
              onChange={handleChange}
              placeholder="הקלידו שוב את הסיסמה"
              autoComplete="new-password"
              aria-invalid={!!errors.confirmPassword}
              required
            />

            <button
              type="button"
              className="password-toggle"
              aria-label={
                showConfirm
                  ? 'הסתרת סיסמה'
                  : 'הצגת סיסמה'
              }
              onClick={() => setShowConfirm(prev => !prev)}
            >
              {showConfirm
                ? <EyeOff size={20} />
                : <Eye size={20} />
              }
            </button>
          </div>

          {/* Real-time password matching */}

          {form.confirmPassword && (
            form.password === form.confirmPassword ? (
              <span className="password-match">
                <CheckCircle2 size={15} />
                הסיסמאות תואמות
              </span>
            ) : (
              <span className="field-error">
                הסיסמאות אינן תואמות
              </span>
            )
          )}

          {errors.confirmPassword && !form.confirmPassword && (
            <span className="field-error" role="alert">
              {errors.confirmPassword}
            </span>
          )}
        </div>

        {success && (
          <div className="auth-success" role="status">
            פרטי ההרשמה תקינים. החיבור לשרת יתווסף בהמשך.
          </div>
        )}

        <button
          type="submit"
          className="btn btn-primary auth-submit"
        >
          יצירת חשבון
          <ArrowLeft size={18} />
        </button>

      </form>

      <p className="auth-footer">
        כבר יש לכם חשבון?{' '}
        <Link to="/login">התחברו</Link>
      </p>

    </section>
  )
}