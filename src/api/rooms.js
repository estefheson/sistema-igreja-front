import api from '@/api/axios'

export async function getRooms() {
  const { data } = await api.get('/api/rooms')
  return data
}

export async function getRoomById(id) {
  const { data } = await api.get(`/api/rooms/${id}`)
  return data
}

export async function createRoom(payload) {
  const { data } = await api.post('/api/rooms', payload)
  return data
}

export async function uploadRoomPhoto(id, file, displayOrder = null) {
  const formData = new FormData()
  formData.append('file', file)

  if (displayOrder !== null && displayOrder !== undefined) {
    formData.append('displayOrder', String(displayOrder))
  }

  const { data } = await api.post(`/api/rooms/${id}/photos/upload`, formData, {
    headers: {
      'Content-Type': 'multipart/form-data',
    },
  })

  return data
}

export async function updateRoom(id, payload) {
  const { data } = await api.put(`/api/rooms/${id}`, payload)
  return data
}

export async function updateRoomActive(id, payload) {
  const { data } = await api.patch(`/api/rooms/${id}/active`, payload)
  return data
}
