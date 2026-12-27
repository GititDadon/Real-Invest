import api from './api'
import { clearToken, setToken } from './tokenStorage'

// Both calls save the token, so later requests are sent as the logged-in user

export async function register({ fullName, email, password }) {
  const { data } = await api.post('/auth/register', { fullName, email, password })
  setToken(data.data.token)
  return data.data.user
}

export async function login({ email, password }) {
  const { data } = await api.post('/auth/login', { email, password })
  setToken(data.data.token)
  return data.data.user
}

// The token is stateless, so logging out only forgets it in the browser
export function logout() {
  clearToken()
}

export async function googleLogin(credential) {
  const { data } = await api.post('/auth/google', { credential })
  setToken(data.data.token)
  return data.data.user
}
