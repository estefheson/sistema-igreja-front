import api from '@/api/axios'

function shouldTryNextAssignmentsEndpoint(error) {
  const status = Number(error?.response?.status)
  return status === 404 || status === 405
}

async function requestFirstAvailableAssignmentsEndpoint(endpointCandidates, filters = {}) {
  let lastError = null

  for (const endpoint of endpointCandidates) {
    try {
      const { data } = await api.get(endpoint, {
        params: filters,
      })

      return data
    } catch (error) {
      lastError = error

      if (!shouldTryNextAssignmentsEndpoint(error)) {
        throw error
      }
    }
  }

  throw lastError || new Error('Nao foi possivel carregar os dados da agenda do usuario autenticado.')
}

export async function createScheduleAssignment(scheduleNeedId, memberId) {
  const { data } = await api.post(`/api/schedule-needs/${scheduleNeedId}/assignments/${memberId}`)
  return data
}

export async function deleteScheduleAssignment(scheduleNeedId, memberId) {
  const { data } = await api.delete(
    `/api/schedule-needs/${scheduleNeedId}/assignments/${memberId}`,
  )
  return data
}

export async function getAssignmentsByScheduleNeedId(id) {
  const { data } = await api.get(`/api/schedule-needs/${id}/assignments`)
  return data
}

export async function getScheduleNeedById(id) {
  const { data } = await api.get(`/api/schedule-needs/${id}`)
  return data
}

export async function getMinistryMembers(ministryId) {
  const { data } = await api.get(`/api/ministries/${ministryId}/members`)
  return data
}

export async function getMemberAssignments(memberId, filters = {}) {
  const { data } = await api.get(`/api/members/${memberId}/assignments`, {
    params: filters,
  })

  return data
}

export async function getMyAssignments(filters = {}) {
  const endpointCandidates = [
    '/api/schedule-assignments/me',
    '/api/service-assignments/me',
    '/api/members/me/assignments',
  ]

  return requestFirstAvailableAssignmentsEndpoint(endpointCandidates, filters)
}

export async function getMyMinistryAgenda(filters = {}) {
  const endpointCandidates = [
    '/api/service-assignments/me/ministry-agenda',
    '/api/service-assignments/me/agenda',
    '/api/schedule-assignments/me/ministry-agenda',
    '/api/schedule-assignments/me/agenda',
    '/api/members/me/ministry-agenda',
    '/api/members/me/service-agenda',
    '/api/schedule-assignments/me',
    '/api/service-assignments/me',
    '/api/members/me/assignments',
  ]

  return requestFirstAvailableAssignmentsEndpoint(endpointCandidates, filters)
}
