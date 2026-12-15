import { useState } from 'react'

export default function GoogleLogin() {
  const [message, setMessage] = useState('')

  const handleGoogleLogin = () => {
    setMessage('התחברות באמצעות Google תופעל לאחר חיבור השרת')
  }

  return (
    <div className="social-login">

      <button
        type="button"
        className="social-btn"
        onClick={handleGoogleLogin}
      >
        <svg
          width="22"
          height="22"
          viewBox="0 0 48 48"
          aria-hidden="true"
        >
          <path
            fill="#4285F4"
            d="M43.6 24.5c0-1.4-.1-2.8-.4-4.1H24v7.8h11a9.4 9.4 0 0 1-4.1 6.2v5.2h6.7c3.9-3.6 6-8.8 6-15.1Z"
          />

          <path
            fill="#34A853"
            d="M24 44c5.5 0 10.2-1.8 13.6-4.4l-6.7-5.2c-1.8 1.2-4.1 1.9-6.9 1.9-5.3 0-9.8-3.6-11.4-8.4H5.7v5.4A20 20 0 0 0 24 44Z"
          />

          <path
            fill="#FBBC05"
            d="M12.6 27.9a12 12 0 0 1 0-7.8v-5.4H5.7a20 20 0 0 0 0 18.6Z"
          />

          <path
            fill="#EA4335"
            d="M24 11.7c3 0 5.7 1 7.8 3.1l5.9-5.9A19.2 19.2 0 0 0 24 4 20 20 0 0 0 5.7 14.7l6.9 5.4c1.6-4.8 6.1-8.4 11.4-8.4Z"
          />
        </svg>

        המשך באמצעות Google
      </button>

      {message && (
        <p className="social-message" role="status">
          {message}
        </p>
      )}

      <div className="auth-divider">
        <span>או באמצעות דוא״ל</span>
      </div>

    </div>
  )
}