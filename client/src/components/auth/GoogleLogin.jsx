import { useEffect, useRef, useState } from 'react'
import useAuth from '../../hooks/useAuth'
import { getApiErrorMessage } from '../../services/api'

const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID?.trim()
let sdk
function loadGoogle() {
  sdk ??= new Promise((resolve, reject) => {
    const script = document.createElement('script')
    script.src = 'https://accounts.google.com/gsi/client?hl=he'
    script.async = true
    const timeout = setTimeout(() => script.onerror(), 12000)
    script.onload = () => {
      clearTimeout(timeout)
      if (!window.google?.accounts?.id) return script.onerror()
      resolve(window.google.accounts.id)
    }
    script.onerror = () => {
      clearTimeout(timeout)
      script.remove()
      sdk = null
      reject(new Error('Google unavailable'))
    }
    document.head.appendChild(script)
  })
  return sdk
}

export default function GoogleLogin() {
  const { googleLogin, sessionNotice } = useAuth()
  const target = useRef(null)
  const [attempt, retry] = useState(0)
  const [status, setStatus] = useState('loading')
  const [message, setMessage] = useState('')

  useEffect(() => {
    if (!clientId) return
    let active = true
    let busy = false
    const container = target.current
    loadGoogle()
      .then((id) => {
        if (!active) return
        id.initialize({
          client_id: clientId,
          callback: async ({ credential }) => {
            if (!active || busy || !credential) return
            busy = true
            setStatus('busy')
            setMessage('')
            try {
              await googleLogin(credential)
            } catch (error) {
              busy = false
              if (!active) return
              setStatus('ready')
              setMessage(
                error.response?.status === 409
                  ? 'קיים חשבון עם כתובת זו. התחברו בדרך שבה נרשמתם.'
                  : getApiErrorMessage(error, {
                      UNAUTHORIZED: 'אימות Google נכשל. נסו שוב.',
                    }),
              )
            }
          },
        })
        id.renderButton(container, {
          theme: 'outline',
          size: 'large',
          locale: 'he',
          text: 'continue_with',
        })
        setStatus('ready')
      })
      .catch(() => {
        if (active) setStatus('failed')
      })
    return () => {
      active = false
      container.replaceChildren()
    }
  }, [attempt, googleLogin])

  return (
    <div className="social-login">
      {sessionNotice && <p role="alert">{sessionNotice}</p>}
      <div ref={target} hidden={status === 'busy'} />
      <div className="social-message" role="status">
        {!clientId ? (
          'התחברות דרך Google אינה מוגדרת כרגע'
        ) : status === 'loading' ? (
          'טוענים התחברות דרך Google…'
        ) : status === 'busy' ? (
          'מתחברים…'
        ) : status === 'failed' ? (
          <button
            type="button"
            onClick={() => {
              setStatus('loading')
              retry((n) => n + 1)
            }}
          >
            טעינת Google נכשלה. ניסיון נוסף
          </button>
        ) : (
          message
        )}
      </div>
      <div className="auth-divider">
        <span>או באמצעות דוא״ל</span>
      </div>
    </div>
  )
}
