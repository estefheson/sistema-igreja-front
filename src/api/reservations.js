import api from '@/api/axios'

export async function getReservations(filters = {}) {
  const { data } = await api.get('/api/reservations', {
    params: filters,
  })
  return data
}

export async function getReservationCalendarSummary(filters = {}) {
  const { data } = await api.get('/api/reservations/calendar-summary', {
    params: filters,
  })
  return data
}

export async function getPendingReservations() {
  const { data } = await api.get('/api/reservations/pending')
  return data
}

export async function getReservationById(id) {
  const { data } = await api.get(`/api/reservations/${id}`)
  return data
}

export async function createReservation(payload) {
  const { data } = await api.post('/api/reservations', payload)
  return data
}

export async function approveReservation(id) {
  const { data } = await api.patch(`/api/reservations/${id}/approve`)
  return data
}

export async function cancelReservation(id, payload = {}) {
  const { data } = await api.patch(`/api/reservations/${id}/cancel`, payload)
  return data
}

export async function getRooms() {
  const { data } = await api.get('/api/rooms')
  return data
}

export async function getMinistries() {
  const { data } = await api.get('/api/ministries')
  return data
}
