import api from '@/api/axios'

export async function getPublicLists() {
  const { data } = await api.get('/api/public/lists')
  return data
}

export async function getPublicListById(id) {
  const { data } = await api.get(`/api/public/lists/${id}`)
  return data
}

export async function createPublicListSubmission(id, payload) {
  const { data } = await api.post(`/api/public/lists/${id}/submissions`, payload)
  return data
}
