import api from '@/api/axios'

export async function getUsers() {
  const { data } = await api.get('/api/users')
  return data
}

export async function getUserById(id) {
  const { data } = await api.get(`/api/users/${id}`)
  return data
}

export async function createUser(payload) {
  const { data } = await api.post('/api/users', payload)
  return data
}

export async function updateUser(id, payload) {
  const { data } = await api.put(`/api/users/${id}`, payload)
  return data
}

export async function updateUserActive(id, payload) {
  const { data } = await api.patch(`/api/users/${id}/active`, payload)
  return data
}

export async function updateUserPassword(id, payload) {
  const { data } = await api.patch(`/api/users/${id}/password`, payload)
  return data
}

export async function getMyMenuPermissions() {
  const { data } = await api.get('/api/users/me/menu-permissions')
  return data
}

export async function getUserMenuPermissions(id) {
  const { data } = await api.get(`/api/users/${id}/menu-permissions`)
  return data
}

export async function updateUserMenuPermissions(id, payload) {
  const { data } = await api.put(`/api/users/${id}/menu-permissions`, payload)
  return data
}
