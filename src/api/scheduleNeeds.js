import api from '@/api/axios'

export async function getScheduleNeeds(filters = {}) {
  const { data } = await api.get('/api/schedule-needs', {
    params: filters,
  })

  return data
}

export async function getScheduleNeedById(id) {
  const { data } = await api.get(`/api/schedule-needs/${id}`)
  return data
}

export async function getReservationScheduleNeeds(reservationId, filters = {}) {
  const { data } = await api.get(`/api/reservations/${reservationId}/schedule-needs`, {
    params: filters,
  })

  return data
}
