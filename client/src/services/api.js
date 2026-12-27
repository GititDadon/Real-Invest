import axios from 'axios'
import { clearToken, getToken } from './tokenStorage'

// Fired when the server rejects the saved token, so the app can log the user out
export const UNAUTHORIZED_EVENT = 'realvest:unauthorized'

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  headers: {
    'Content-Type': 'application/json',
  },
})

// Send the login token with every request
api.interceptors.request.use(config => {
  const token = getToken()
  if (token && config.url !== '/auth/google') config.headers.set('Authorization', `Bearer ${token}`)
  return config
})

// A 401 on a request that carried a token means the session is no longer valid.
// A failed login sends no token, so it does not log anyone out.
api.interceptors.response.use(
  response => response,
  error => {
    const sentToken = error.config?.headers?.get?.('Authorization')
    if (error.response?.status === 401 && sentToken === `Bearer ${getToken()}`) {
      clearToken()
      window.dispatchEvent(new Event(UNAUTHORIZED_EVENT))
    }
    return Promise.reject(error)
  },
)

// Hebrew messages by the server's error code
const ERROR_MESSAGES = {
  VALIDATION_ERROR: 'חלק מהפרטים אינם תקינים. בדקו ונסו שוב.',
  BAD_REQUEST: 'חלק מהפרטים אינם תקינים. בדקו ונסו שוב.',
  INVALID_ID: 'הפריט המבוקש אינו תקין.',
  INVALID_JSON: 'הבקשה אינה תקינה.',
  UNAUTHORIZED: 'יש להתחבר מחדש.',
  TOKEN_EXPIRED: 'פג תוקף ההתחברות. יש להתחבר מחדש.',
  INVALID_TOKEN: 'יש להתחבר מחדש.',
  FORBIDDEN: 'אין הרשאה לבצע את הפעולה.',
  NOT_FOUND: 'הפריט לא נמצא.',
  LISTING_NOT_FOUND: 'המודעה לא נמצאה ביד 2. ייתכן שהוסרה.',
  CONFLICT: 'הפריט כבר קיים.',
  DUPLICATE: 'הפריט כבר קיים.',
  PAYLOAD_TOO_LARGE: 'הבקשה גדולה מדי.',
  RATE_LIMITED: 'יותר מדי ניסיונות. נסו שוב בעוד כמה דקות.',
  REEF_API_ERROR: 'לא ניתן לקבל נתונים מיד 2 כרגע. נסו שוב מאוחר יותר.',
  SERVICE_UNAVAILABLE: 'השירות אינו זמין כרגע. נסו שוב מאוחר יותר.',
}

/**
 * Returns a Hebrew message for a failed request.
 * `overrides` replaces the message for specific codes, e.g.
 * { UNAUTHORIZED: 'אימייל או סיסמה שגויים' } on the login form.
 * A canceled request returns an empty string.
 */
export function getApiErrorMessage(error, overrides = {}) {
  if (axios.isCancel(error)) return ''
  if (!error?.response) return 'אין חיבור לשרת. נסו שוב בעוד רגע.'

  const code = error.response.data?.code
  return (
    overrides[code] ||
    ERROR_MESSAGES[code] ||
    'משהו השתבש. נסו שוב.'
  )
}

export default api
