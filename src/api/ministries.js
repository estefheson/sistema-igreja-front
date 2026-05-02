import api from '@/api/axios'

export async function getMinistries() {
  const { data } = await api.get('/api/ministries')
  return data
}

export async function getActiveMinistries() {
  const { data } = await api.get('/api/ministries/active')
  return data
}

export async function getMinistryById(id) {
  const { data } = await api.get(`/api/ministries/${id}`)
  return data
}

export async function createMinistry(payload) {
  const { data } = await api.post('/api/ministries', payload)
  return data
}

export async function updateMinistry(id, payload) {
  const { data } = await api.put(`/api/ministries/${id}`, payload)
  return data
}

export async function updateMinistryActive(id, payload) {
  const { data } = await api.patch(`/api/ministries/${id}/active`, payload)
  return data
}

export async function addMemberToMinistry(id, memberId) {
  const { data } = await api.post(`/api/ministries/${id}/members/${memberId}`)
  return data
}

export async function removeMemberFromMinistry(id, memberId) {
  const { data } = await api.delete(`/api/ministries/${id}/members/${memberId}`)
  return data
}

export async function getMinistryMembers(ministryId) {
  const { data } = await api.get(`/api/ministries/${ministryId}/members`)
  return data
}

export async function updateMinistryMemberLeader(ministryId, memberId, payload) {
  const { data } = await api.patch(`/api/ministries/${ministryId}/members/${memberId}/leader`, payload)
  return data
}
