import api from '@/api/axios'

export async function getMembers(filters = {}) {
  const { data } = await api.get('/api/members', {
    params: filters,
  })

  return data
}

export async function getMemberById(id) {
  const { data } = await api.get(`/api/members/${id}`)
  return data
}

export async function createMember(payload) {
  const { data } = await api.post('/api/members', payload)
  return data
}

export async function updateMember(id, payload) {
  const { data } = await api.put(`/api/members/${id}`, payload)
  return data
}

export async function updateMemberActive(id, payload) {
  const { data } = await api.patch(`/api/members/${id}/active`, payload)
  return data
}
