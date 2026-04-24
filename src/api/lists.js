import api from '@/api/axios'

export async function getLists() {
  const { data } = await api.get('/api/lists')
  return data
}

export async function getListById(id) {
  const { data } = await api.get(`/api/lists/${id}`)
  return data
}

export async function createList(payload) {
  const { data } = await api.post('/api/lists', payload)
  return data
}

export async function updateList(id, payload) {
  const { data } = await api.put(`/api/lists/${id}`, payload)
  return data
}

export async function addListItem(listId, payload) {
  const { data } = await api.post(`/api/lists/${listId}/items`, payload)
  return data
}

export async function updateListItem(itemId, payload) {
  const { data } = await api.put(`/api/list-items/${itemId}`, payload)
  return data
}

export async function deleteListItem(itemId) {
  const { data } = await api.delete(`/api/list-items/${itemId}`)
  return data
}

export async function uploadListItemImage(itemId, file) {
  const formData = new FormData()
  formData.append('file', file)

  const { data } = await api.post(`/api/list-items/${itemId}/image/upload`, formData, {
    headers: {
      'Content-Type': 'multipart/form-data',
    },
  })

  return data
}

async function requestFirstAvailable(urls) {
  let lastError = null

  for (const url of urls) {
    try {
      const { data } = await api.get(url)
      return data
    } catch (error) {
      if (error?.response?.status === 404) {
        lastError = error
        continue
      }

      throw error
    }
  }

  if (lastError) {
    return null
  }

  return null
}

export async function getListTrackingById(id) {
  return requestFirstAvailable([
    `/api/lists/${id}/tracking`,
    `/api/lists/${id}/progress`,
    `/api/lists/${id}/overview`,
  ])
}

export async function getListSubmissions(id) {
  return requestFirstAvailable([
    `/api/lists/${id}/submissions`,
    `/api/lists/${id}/participants`,
  ])
}

export async function getListItemParticipants(listId, itemId) {
  return requestFirstAvailable([
    `/api/lists/${listId}/items/${itemId}/participants`,
    `/api/list-items/${itemId}/participants`,
  ])
}
