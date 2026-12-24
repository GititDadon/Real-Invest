import api from './api'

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

// Replaces the whole investor profile: fields left out are cleared
export async function updateInvestorProfile(profile) {
  const { data } = await api.put('/users/me/investor-profile', profile)
  return data.data.user
}
