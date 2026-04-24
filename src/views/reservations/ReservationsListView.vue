<script setup>
import { computed, onMounted, ref } from 'vue'

import ReservationFormModal from '@/components/reservations/ReservationFormModal.vue'
import {
  approveReservation,
  cancelReservation,
  createReservation,
  getMinistries,
  getReservationById,
  getReservations,
  getRooms,
} from '@/api/reservations'

const reservations = ref([])
const rooms = ref([])
const ministries = ref([])

const isLoading = ref(false)
const isSavingForm = ref(false)
const actionReservationId = ref(null)
const feedback = ref(null)

const isFormModalOpen = ref(false)
const expandedReservationId = ref(null)
const reservationDetailsCache = ref({})

let feedbackTimer

function normalizeReservation(reservation) {
  return {
    ...reservation,
    ministryIds: Array.isArray(reservation?.ministryIds) ? reservation.ministryIds : [],
  }
}

function normalizeSimpleEntity(entity) {
  return {
    ...entity,
    active: entity?.active ?? true,
  }
}

function getErrorMessage(error, fallbackMessage) {
  return error?.response?.data?.message || error?.message || fallbackMessage
}

function setFeedback(type, text) {
  feedback.value = { type, text }

  window.clearTimeout(feedbackTimer)
  feedbackTimer = window.setTimeout(() => {
    feedback.value = null
  }, 4000)
}

function formatDate(value) {
  if (!value) {
    return '-'
  }

  const date = new Date(`${String(value).slice(0, 10)}T00:00:00`)

  if (Number.isNaN(date.getTime())) {
    return value
  }

  return new Intl.DateTimeFormat('pt-BR').format(date)
}

function formatDateTime(value) {
  if (!value) {
    return '-'
  }

  const date = new Date(value)

  if (Number.isNaN(date.getTime())) {
    return value
  }

  return new Intl.DateTimeFormat('pt-BR', {
    dateStyle: 'short',
    timeStyle: 'short',
  }).format(date)
}

function formatTime(value) {
  return value ? String(value).slice(0, 5) : '-'
}

function formatValue(value) {
  return value || '-'
}

function getStatusLabel(status) {
  const labels = {
    PENDING: 'Pendente',
    APPROVED: 'Aprovada',
    CANCELLED: 'Cancelada',
  }

  return labels[status] || status || '-'
}

function getStatusClass(status) {
  const classes = {
    PENDING: 'is-pending',
    APPROVED: 'is-approved',
    CANCELLED: 'is-cancelled',
  }

  return classes[status] || 'is-pending'
}

function getMinistryNames(ministryIds) {
  if (!Array.isArray(ministryIds) || !ministryIds.length) {
    return 'Sem ministerios'
  }

  const names = ministryIds
    .map((ministryId) => ministries.value.find((ministry) => ministry.id === ministryId)?.name)
    .filter(Boolean)

  return names.length ? names.join(', ') : 'Sem ministerios'
}

const expandedReservation = computed(() => {
  if (!expandedReservationId.value) {
    return null
  }

  return reservationDetailsCache.value[expandedReservationId.value] || null
})

async function fetchReservationDetails(reservationId) {
  const data = await getReservationById(reservationId)

  reservationDetailsCache.value = {
    ...reservationDetailsCache.value,
    [reservationId]: normalizeReservation(data),
  }
}

async function fetchCatalogs() {
  try {
    const [roomsData, ministriesData] = await Promise.all([getRooms(), getMinistries()])

    rooms.value = Array.isArray(roomsData) ? roomsData.map(normalizeSimpleEntity) : []
    ministries.value = Array.isArray(ministriesData)
      ? ministriesData.map(normalizeSimpleEntity)
      : []
  } catch (error) {
    setFeedback('error', getErrorMessage(error, 'Nao foi possivel carregar os dados auxiliares.'))
  }
}

async function fetchReservations() {
  isLoading.value = true

  try {
    const data = await getReservations()
    reservations.value = Array.isArray(data) ? data.map(normalizeReservation) : []
  } catch (error) {
    setFeedback('error', getErrorMessage(error, 'Nao foi possivel carregar as reservas.'))
  } finally {
    isLoading.value = false
  }
}

function openCreateModal() {
  isFormModalOpen.value = true
}

function closeFormModal() {
  isFormModalOpen.value = false
}

async function handleSaveReservation(payload) {
  isSavingForm.value = true

  try {
    await createReservation(payload)
    closeFormModal()
    setFeedback('success', 'Reserva criada com sucesso.')
    await fetchReservations()
  } catch (error) {
    setFeedback('error', getErrorMessage(error, 'Nao foi possivel criar a reserva.'))
  } finally {
    isSavingForm.value = false
  }
}

async function handleApprove(reservation) {
  actionReservationId.value = reservation.id

  try {
    await approveReservation(reservation.id)
    setFeedback('success', 'Reserva aprovada com sucesso.')
    await fetchReservations()
    if (expandedReservationId.value === reservation.id) {
      await fetchReservationDetails(reservation.id)
    }
  } catch (error) {
    setFeedback('error', getErrorMessage(error, 'Nao foi possivel aprovar a reserva.'))
  } finally {
    actionReservationId.value = null
  }
}

async function handleCancel(reservation) {
  actionReservationId.value = reservation.id

  try {
    await cancelReservation(reservation.id)
    setFeedback('success', 'Reserva cancelada com sucesso.')
    await fetchReservations()
    if (expandedReservationId.value === reservation.id) {
      await fetchReservationDetails(reservation.id)
    }
  } catch (error) {
    setFeedback('error', getErrorMessage(error, 'Nao foi possivel cancelar a reserva.'))
  } finally {
    actionReservationId.value = null
  }
}

async function toggleDetails(reservation) {
  if (expandedReservationId.value === reservation.id) {
    expandedReservationId.value = null
    return
  }

  expandedReservationId.value = reservation.id

  if (!reservationDetailsCache.value[reservation.id]) {
    try {
      await fetchReservationDetails(reservation.id)
    } catch (error) {
      setFeedback('error', getErrorMessage(error, 'Nao foi possivel carregar os detalhes da reserva.'))
    }
  }
}

onMounted(() => {
  fetchCatalogs()
  fetchReservations()
})
</script>

<template>
  <section class="reservations-page">
    <header class="page-header">
      <div>
        <p class="eyebrow">Modulo real</p>
        <h1>Reservas</h1>
        <p class="description">
          Gerencie reservas com criacao, aprovacao, cancelamento e detalhes integrados ao backend.
        </p>
      </div>

      <button type="button" @click="openCreateModal">Nova reserva</button>
    </header>

    <p v-if="feedback" class="feedback-message" :class="feedback.type">
      {{ feedback.text }}
    </p>

    <section class="table-card">
      <div class="table-toolbar">
        <strong>Lista de reservas</strong>
        <span>{{ reservations.length }} registro(s)</span>
      </div>

      <div v-if="isLoading" class="table-state">Carregando reservas...</div>

      <div v-else-if="!reservations.length" class="table-state">
        Nenhuma reserva encontrada para exibir.
      </div>

      <div v-else class="table-wrapper">
        <table>
          <thead>
            <tr>
              <th>ID</th>
              <th>Ambiente</th>
              <th>Data</th>
              <th>Inicio</th>
              <th>Fim</th>
              <th>Status</th>
              <th>Criada em</th>
              <th>Acoes</th>
            </tr>
          </thead>

          <tbody>
            <tr v-for="reservation in reservations" :key="reservation.id">
              <td>{{ reservation.id }}</td>
              <td>{{ formatValue(reservation.roomName) }}</td>
              <td>{{ formatDate(reservation.reservationDate) }}</td>
              <td>{{ formatTime(reservation.startTime) }}</td>
              <td>{{ formatTime(reservation.endTime) }}</td>
              <td>
                <span class="status-badge" :class="getStatusClass(reservation.status)">
                  {{ getStatusLabel(reservation.status) }}
                </span>
              </td>
              <td>{{ formatDateTime(reservation.createdAt) }}</td>
              <td>
                <div class="actions-cell">
                  <button
                    type="button"
                    class="secondary-button"
                    :disabled="actionReservationId === reservation.id || reservation.status !== 'PENDING'"
                    @click="handleApprove(reservation)"
                  >
                    {{
                      actionReservationId === reservation.id && reservation.status === 'PENDING'
                        ? 'Salvando...'
                        : 'Aprovar'
                    }}
                  </button>

                  <button
                    type="button"
                    class="secondary-button"
                    :disabled="actionReservationId === reservation.id || reservation.status === 'CANCELLED'"
                    @click="handleCancel(reservation)"
                  >
                    {{
                      actionReservationId === reservation.id && reservation.status !== 'CANCELLED'
                        ? 'Salvando...'
                        : 'Cancelar'
                    }}
                  </button>

                  <button
                    type="button"
                    class="secondary-button"
                    @click="toggleDetails(reservation)"
                  >
                    {{ expandedReservationId === reservation.id ? 'Ocultar' : 'Detalhes' }}
                  </button>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <section v-if="expandedReservation" class="details-card">
      <div class="details-header">
        <strong>Detalhes da reserva #{{ expandedReservation.id }}</strong>
        <span>{{ expandedReservation.roomName }}</span>
      </div>

      <div class="details-grid">
        <article class="detail-item">
          <span class="detail-label">Descricao</span>
          <p>{{ formatValue(expandedReservation.description) }}</p>
        </article>

        <article class="detail-item">
          <span class="detail-label">Ministerios</span>
          <p>{{ getMinistryNames(expandedReservation.ministryIds) }}</p>
        </article>

        <article class="detail-item">
          <span class="detail-label">Data e horario</span>
          <p>
            {{ formatDate(expandedReservation.reservationDate) }} de
            {{ formatTime(expandedReservation.startTime) }} ate
            {{ formatTime(expandedReservation.endTime) }}
          </p>
        </article>

        <article class="detail-item">
          <span class="detail-label">Status</span>
          <p>{{ getStatusLabel(expandedReservation.status) }}</p>
        </article>
      </div>
    </section>

    <ReservationFormModal
      :is-open="isFormModalOpen"
      :saving="isSavingForm"
      :rooms="rooms"
      :ministries="ministries"
      @close="closeFormModal"
      @save="handleSaveReservation"
    />
  </section>
</template>

<style scoped>
.reservations-page {
  display: grid;
  gap: 1.5rem;
}

.page-header {
  display: flex;
  align-items: end;
  justify-content: space-between;
  gap: 1rem;
}

.eyebrow {
  margin: 0 0 0.5rem;
  color: var(--color-accent);
  font-size: 0.78rem;
  font-weight: 700;
  letter-spacing: 0.14em;
  text-transform: uppercase;
}

h1 {
  margin: 0;
  color: var(--color-ink);
  font-size: clamp(2rem, 4vw, 2.75rem);
}

.description {
  max-width: 48rem;
  margin: 0.75rem 0 0;
  color: var(--color-muted);
  line-height: 1.7;
}

.feedback-message {
  margin: 0;
  padding: 0.95rem 1rem;
  border-radius: 1rem;
  font-weight: 600;
}

.feedback-message.success {
  background: rgba(31, 145, 102, 0.12);
  color: #176f4e;
}

.feedback-message.error {
  background: rgba(181, 54, 44, 0.12);
  color: #9f2f29;
}

.table-card,
.details-card {
  display: grid;
  gap: 1rem;
  padding: 1.5rem;
  border: 1px solid var(--color-border);
  border-radius: 1.5rem;
  background: rgba(255, 255, 255, 0.92);
  box-shadow: 0 20px 45px rgba(24, 33, 52, 0.08);
}

.table-toolbar,
.details-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  color: var(--color-muted);
}

.table-toolbar strong,
.details-header strong {
  color: var(--color-ink);
  font-size: 1.05rem;
}

.table-state {
  padding: 2.5rem 1rem;
  border: 1px dashed var(--color-border);
  border-radius: 1rem;
  color: var(--color-muted);
  text-align: center;
}

.table-wrapper {
  overflow-x: auto;
}

table {
  width: 100%;
  border-collapse: collapse;
}

th,
td {
  padding: 1rem 0.75rem;
  border-bottom: 1px solid rgba(77, 58, 44, 0.1);
  text-align: left;
}

th {
  color: var(--color-muted);
  font-size: 0.84rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

td {
  color: var(--color-ink);
  vertical-align: top;
}

.status-badge {
  display: inline-flex;
  align-items: center;
  padding: 0.4rem 0.75rem;
  border-radius: 999px;
  font-size: 0.88rem;
  font-weight: 700;
}

.status-badge.is-pending {
  background: rgba(191, 128, 35, 0.14);
  color: #8d5e17;
}

.status-badge.is-approved {
  background: rgba(31, 145, 102, 0.12);
  color: #176f4e;
}

.status-badge.is-cancelled {
  background: rgba(181, 54, 44, 0.12);
  color: #9f2f29;
}

.actions-cell {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.details-grid {
  display: grid;
  gap: 1rem;
  grid-template-columns: repeat(2, minmax(0, 1fr));
}

.detail-item {
  display: grid;
  gap: 0.45rem;
  padding: 1rem;
  border: 1px solid rgba(77, 58, 44, 0.1);
  border-radius: 1rem;
}

.detail-label {
  color: var(--color-muted);
  font-size: 0.82rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

.detail-item p {
  margin: 0;
  color: var(--color-ink);
  line-height: 1.6;
}

button {
  padding: 0.85rem 1.2rem;
  border: none;
  border-radius: 999px;
  background: linear-gradient(135deg, #b8673c, #cf8c46);
  color: #fffaf3;
  font: inherit;
  font-weight: 700;
  cursor: pointer;
  transition:
    transform 0.2s ease,
    opacity 0.2s ease;
}

button:hover:not(:disabled) {
  transform: translateY(-1px);
}

button:disabled {
  opacity: 0.7;
  cursor: wait;
}

.secondary-button {
  border: 1px solid var(--color-border);
  background: rgba(240, 232, 220, 0.65);
  color: var(--color-ink);
}

@media (max-width: 920px) {
  .details-grid {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 760px) {
  .page-header,
  .table-toolbar,
  .details-header {
    flex-direction: column;
    align-items: stretch;
  }

  .page-header > button {
    width: 100%;
  }

  th,
  td {
    min-width: 120px;
  }
}
</style>
