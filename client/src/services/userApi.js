import api from './api'
import { getToken } from './tokenStorage'

// The logged-in user, with the investor profile
export async function getMe() {
  const { data } = await api.get('/users/me')
  return data.data.user
}

// Account details (currently the full name)
export async function updateMe(changes) {
  const { data } = await api.patch('/users/me', changes)
  return data.data.user
}

// Discard late profile responses if the signed-in session changed.
export async function updateInvestorProfile(profile) {
  const session = getToken()
  const { data } = await api.put('/users/me/investor-profile', profile, { timeout: 15000 })
  if (session !== getToken()) throw new Error('Session changed')
  return data.data.user
}
