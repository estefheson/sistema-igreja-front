<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'

import CancelReservationModal from '@/components/reservations/CancelReservationModal.vue'
import ReservationDetailsModal from '@/components/reservations/ReservationDetailsModal.vue'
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
const activeActionMenuId = ref(null)
const isLoadingDetails = ref(false)

const isFormModalOpen = ref(false)
const isDetailsModalOpen = ref(false)
const isCancelModalOpen = ref(false)
const reservationDetailsCache = ref({})
const selectedReservation = ref(null)

let feedbackTimer

function normalizeId(value) {
  const normalizedId = Number(value)
  return Number.isFinite(normalizedId) && normalizedId > 0 ? normalizedId : null
}

function toDateOnly(value) {
  return value ? String(value).slice(0, 10) : ''
}

function normalizeReservation(reservation) {
  return {
    ...reservation,
    id: normalizeId(reservation?.id),
    roomId: normalizeId(reservation?.roomId || reservation?.room?.id || reservation?.environmentId),
    roomName:
      String(reservation?.roomName || reservation?.room?.name || '').trim() ||
      'Ambiente não informado',
    reservationDate: toDateOnly(
      reservation?.reservationDate || reservation?.date || reservation?.reservedDate,
    ),
    startTime: reservation?.startTime || reservation?.beginTime || reservation?.fromTime || '',
    endTime: reservation?.endTime || reservation?.finishTime || reservation?.toTime || '',
    status: reservation?.status || 'PENDING',
    description: String(
      reservation?.description || reservation?.reason || reservation?.reservationReason || '',
    ).trim(),
    requesterName: String(
      reservation?.requesterName ||
        reservation?.requestedByName ||
        reservation?.requestorName ||
        reservation?.createdByName ||
        reservation?.createdBy ||
        reservation?.userName ||
        reservation?.username ||
        reservation?.memberName ||
        '',
    ).trim(),
    usingMinistryId: normalizeId(
      reservation?.usingMinistryId || reservation?.ministryId || reservation?.usingMinistry?.id,
    ),
    usingMinistryName: String(
      reservation?.usingMinistryName ||
        reservation?.ministryName ||
        reservation?.usingMinistry?.name ||
        '',
    ).trim(),
    demandMinistryIds: Array.isArray(reservation?.scheduleDemandMinistryIds)
      ? reservation.scheduleDemandMinistryIds.map(normalizeId).filter(Boolean)
      : Array.isArray(reservation?.ministryIds)
        ? reservation.ministryIds.map(normalizeId).filter(Boolean)
        : [],
    cancellationReason: String(
      reservation?.cancellationReason ||
        reservation?.cancelReason ||
        reservation?.cancellationDescription ||
        '',
    ).trim(),
  }
}

function normalizeSimpleEntity(entity) {
  return {
    ...entity,
    id: normalizeId(entity?.id),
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

function formatTime(value) {
  return value ? String(value).slice(0, 5) : '-'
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

function buildDateTimeLabel(reservation) {
  return `${formatDate(reservation.reservationDate)} • ${formatTime(reservation.startTime)}–${formatTime(reservation.endTime)}`
}

function enrichReservation(reservation) {
  const usingMinistryName =
    reservation.usingMinistryName ||
    ministries.value.find((ministry) => ministry.id === reservation.usingMinistryId)?.name ||
    ''
  const demandMinistryNames = reservation.demandMinistryIds
    .map((ministryId) => ministries.value.find((ministry) => ministry.id === ministryId)?.name)
    .filter(Boolean)

  return {
    ...reservation,
    usingMinistryName,
    demandMinistryNames,
    requesterName: reservation.requesterName || 'Solicitante não informado',
    description: reservation.description || '',
    cancellationReason: reservation.cancellationReason || '',
    dateTimeLabel: buildDateTimeLabel(reservation),
  }
}

function cacheReservationDetails(reservation) {
  reservationDetailsCache.value = {
    ...reservationDetailsCache.value,
    [reservation.id]: normalizeReservation(reservation),
  }
}

const reservationsList = computed(() => reservations.value.map(enrichReservation))
const resultsLabel = computed(() => `Reservas (${reservations.value.length})`)
const selectedReservationDetails = computed(() => {
  if (!selectedReservation.value?.id) {
    return null
  }

  const cachedReservation = reservationDetailsCache.value[selectedReservation.value.id]
  return cachedReservation ? enrichReservation(cachedReservation) : enrichReservation(selectedReservation.value)
})

async function fetchReservationDetails(reservationId) {
  const data = await getReservationById(reservationId)
  cacheReservationDetails({
    ...data,
    id: reservationId,
  })
}

async function fetchCatalogs() {
  try {
    const [roomsData, ministriesData] = await Promise.all([getRooms(), getMinistries()])

    rooms.value = Array.isArray(roomsData) ? roomsData.map(normalizeSimpleEntity) : []
    ministries.value = Array.isArray(ministriesData)
      ? ministriesData.map(normalizeSimpleEntity)
      : []
  } catch (error) {
    setFeedback('error', getErrorMessage(error, 'Não foi possível carregar os dados auxiliares.'))
  }
}

async function fetchReservations() {
  isLoading.value = true
  activeActionMenuId.value = null

  try {
    const data = await getReservations()
    reservations.value = Array.isArray(data) ? data.map(normalizeReservation) : []
  } catch (error) {
    setFeedback('error', getErrorMessage(error, 'Não foi possível carregar as reservas.'))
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
    setFeedback('error', getErrorMessage(error, 'Não foi possível criar a reserva.'))
  } finally {
    isSavingForm.value = false
  }
}

async function handleApprove(reservation) {
  activeActionMenuId.value = null
  actionReservationId.value = reservation.id

  try {
    await approveReservation(reservation.id)
    setFeedback('success', 'Reserva aprovada com sucesso.')
    await fetchReservations()

    if (selectedReservation.value?.id === reservation.id) {
      await fetchReservationDetails(reservation.id)
    }
  } catch (error) {
    setFeedback('error', getErrorMessage(error, 'Não foi possível aprovar a reserva.'))
  } finally {
    actionReservationId.value = null
  }
}

function openCancelModal(reservation) {
  activeActionMenuId.value = null
  selectedReservation.value = reservation
  isCancelModalOpen.value = true
}

function closeCancelModal() {
  isCancelModalOpen.value = false
}

async function handleCancel(reason) {
  if (!selectedReservation.value?.id) {
    return
  }

  const reservation = selectedReservation.value
  actionReservationId.value = reservation.id

  try {
    await cancelReservation(reservation.id, {
      cancellationReason: reason,
      reason,
    })
    setFeedback('success', 'Reserva cancelada com sucesso.')
    closeCancelModal()
    await fetchReservations()

    if (selectedReservation.value?.id === reservation.id) {
      await fetchReservationDetails(reservation.id)
    }
  } catch (error) {
    setFeedback('error', getErrorMessage(error, 'Não foi possível cancelar a reserva.'))
  } finally {
    actionReservationId.value = null
  }
}

function closeDetailsModal() {
  isDetailsModalOpen.value = false
}

async function openDetailsModal(reservation) {
  activeActionMenuId.value = null
  selectedReservation.value = reservation
  isDetailsModalOpen.value = true
  isLoadingDetails.value = true

  try {
    if (!reservationDetailsCache.value[reservation.id]) {
      await fetchReservationDetails(reservation.id)
    }
  } catch (error) {
    setFeedback('error', getErrorMessage(error, 'Não foi possível carregar os detalhes da reserva.'))
  } finally {
    isLoadingDetails.value = false
  }
}

function toggleActionMenu(reservationId) {
  activeActionMenuId.value = activeActionMenuId.value === reservationId ? null : reservationId
}

function closeActionMenuOnOutsideClick(event) {
  const target = event.target

  if (!(target instanceof Element)) {
    return
  }

  if (!target.closest('.mobile-actions')) {
    activeActionMenuId.value = null
  }
}

onMounted(() => {
  fetchCatalogs()
  fetchReservations()
  window.addEventListener('click', closeActionMenuOnOutsideClick)
})

onBeforeUnmount(() => {
  window.clearTimeout(feedbackTimer)
  window.removeEventListener('click', closeActionMenuOnOutsideClick)
})
</script>

<template>
  <section class="reservations-page">
    <div class="page-actions">
      <button type="button" class="primary-button" @click="openCreateModal">Nova reserva</button>
    </div>

    <p v-if="feedback" class="feedback-message" :class="feedback.type">
      {{ feedback.text }}
    </p>

    <section class="results-card">
      <div class="results-toolbar">
        <strong>{{ resultsLabel }}</strong>
      </div>

      <div v-if="isLoading" class="empty-state">
        <strong>Carregando reservas...</strong>
        <p>Estamos buscando os registros atualizados da base.</p>
      </div>

      <div v-else-if="!reservations.length" class="empty-state">
        <strong>Nenhuma reserva encontrada</strong>
        <p>As próximas reservas aparecerão aqui assim que forem cadastradas.</p>
      </div>

      <template v-else>
        <div class="reservations-mobile-list">
          <article
            v-for="reservation in reservationsList"
            :key="reservation.id"
            class="reservation-card"
          >
            <div class="reservation-card-header">
              <div class="reservation-card-main">
                <strong>{{ reservation.roomName }}</strong>
                <p>{{ reservation.dateTimeLabel }}</p>
              </div>

              <div class="mobile-actions">
                <button
                  type="button"
                  class="icon-action-button"
                  :aria-expanded="activeActionMenuId === reservation.id ? 'true' : 'false'"
                  @click.stop="toggleActionMenu(reservation.id)"
                >
                  &#8942;
                </button>

                <div v-if="activeActionMenuId === reservation.id" class="action-menu">
                  <button
                    type="button"
                    class="action-menu-item"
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
                    class="action-menu-item"
                    :disabled="actionReservationId === reservation.id || reservation.status === 'CANCELLED'"
                    @click="openCancelModal(reservation)"
                  >
                    {{
                      actionReservationId === reservation.id && reservation.status !== 'CANCELLED'
                        ? 'Salvando...'
                        : 'Cancelar'
                    }}
                  </button>

                  <button type="button" class="action-menu-item" @click="openDetailsModal(reservation)">
                    Detalhes
                  </button>
                </div>
              </div>
            </div>

            <div class="reservation-card-body">
              <span class="status-badge" :class="getStatusClass(reservation.status)">
                {{ getStatusLabel(reservation.status) }}
              </span>
              <p><strong>Solicitante:</strong> {{ reservation.requesterName }}</p>
            </div>
          </article>
        </div>

        <div class="reservations-desktop-table">
          <table>
            <thead>
              <tr>
                <th>Ambiente</th>
                <th>Data e horário</th>
                <th>Status</th>
                <th>Solicitante</th>
                <th>Ações</th>
              </tr>
            </thead>

            <tbody>
              <tr v-for="reservation in reservationsList" :key="reservation.id">
                <td>{{ reservation.roomName }}</td>
                <td>{{ reservation.dateTimeLabel }}</td>
                <td>
                  <span class="status-badge" :class="getStatusClass(reservation.status)">
                    {{ getStatusLabel(reservation.status) }}
                  </span>
                </td>
                <td>{{ reservation.requesterName }}</td>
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
                      @click="openCancelModal(reservation)"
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
                      @click="openDetailsModal(reservation)"
                    >
                      Detalhes
                    </button>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </template>
    </section>

    <ReservationFormModal
      :is-open="isFormModalOpen"
      :saving="isSavingForm"
      :rooms="rooms"
      :ministries="ministries"
      @close="closeFormModal"
      @save="handleSaveReservation"
    />

    <ReservationDetailsModal
      :is-open="isDetailsModalOpen && !isLoadingDetails"
      :reservation="selectedReservationDetails"
      :get-status-label="getStatusLabel"
      @close="closeDetailsModal"
    />

    <CancelReservationModal
      :is-open="isCancelModalOpen"
      :reservation="selectedReservationDetails || selectedReservation"
      :saving="actionReservationId === selectedReservation?.id"
      @close="closeCancelModal"
      @confirm="handleCancel"
    />
  </section>
</template>

<style scoped>
.reservations-page {
  display: grid;
  gap: 1rem;
}

.page-actions,
.results-toolbar,
.reservation-card-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
}

.page-actions {
  justify-content: end;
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

.results-card {
  display: grid;
  gap: 1rem;
  padding: 1.25rem;
  border: 1px solid var(--color-border);
  border-radius: 1.5rem;
  background: rgba(255, 255, 255, 0.94);
  box-shadow: 0 18px 38px rgba(24, 33, 52, 0.06);
}

.results-toolbar strong {
  color: var(--color-ink);
  font-size: 1.05rem;
}

.empty-state {
  display: grid;
  gap: 0.5rem;
  padding: 2rem 1rem;
  border: 1px dashed var(--color-border);
  border-radius: 1rem;
  text-align: center;
}

.empty-state strong {
  color: var(--color-ink);
}

.empty-state p {
  margin: 0;
  color: var(--color-muted);
  line-height: 1.6;
}

.reservations-mobile-list {
  display: grid;
  gap: 0.85rem;
}

.reservation-card {
  display: grid;
  gap: 0.85rem;
  padding: 0.95rem 1rem;
  border: 1px solid rgba(30, 63, 107, 0.1);
  border-radius: 1rem;
  background: rgba(255, 255, 255, 0.96);
}

.reservation-card-main {
  display: grid;
  gap: 0.3rem;
}

.reservation-card-main strong {
  color: var(--color-ink);
  font-size: 1rem;
  line-height: 1.3;
}

.reservation-card-main p,
.reservation-card-body p {
  margin: 0;
  color: var(--color-muted);
  font-size: 0.92rem;
  line-height: 1.5;
}

.reservation-card-body {
  display: grid;
  gap: 0.65rem;
}

.mobile-actions {
  position: relative;
  flex: 0 0 auto;
}

.icon-action-button {
  width: 2.35rem;
  min-width: 2.35rem;
  height: 2.35rem;
  padding: 0;
  border: 1px solid var(--color-border);
  border-radius: 0.85rem;
  background: rgba(255, 255, 255, 0.92);
  color: var(--color-ink);
  font-size: 1.05rem;
  line-height: 1;
}

.action-menu {
  position: absolute;
  top: calc(100% + 0.4rem);
  right: 0;
  z-index: 2;
  min-width: 11rem;
  display: grid;
  padding: 0.35rem;
  border: 1px solid var(--color-border);
  border-radius: 1rem;
  background: rgba(255, 255, 255, 0.98);
  box-shadow: 0 18px 38px rgba(24, 33, 52, 0.12);
}

.action-menu-item {
  padding: 0.8rem 0.9rem;
  border: none;
  border-radius: 0.8rem;
  background: transparent;
  color: var(--color-ink);
  font: inherit;
  text-align: left;
  cursor: pointer;
}

.action-menu-item:hover:not(:disabled) {
  background: rgba(25, 95, 167, 0.08);
}

.reservations-desktop-table {
  display: none;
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
  width: fit-content;
  padding: 0.28rem 0.62rem;
  border-radius: 999px;
  font-size: 0.78rem;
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

button {
  padding: 0.82rem 1.15rem;
  border: none;
  border-radius: 999px;
  background: #195fa7;
  color: #f8fbff;
  font: inherit;
  font-weight: 700;
  cursor: pointer;
}

button:disabled {
  opacity: 0.7;
  cursor: wait;
}

.secondary-button {
  border: 1px solid var(--color-border);
  background: rgba(255, 255, 255, 0.92);
  color: var(--color-ink);
}

@media (max-width: 760px) {
  .page-actions {
    justify-content: stretch;
  }

  .page-actions > .primary-button {
    width: 100%;
  }
}

@media (min-width: 961px) {
  .reservations-mobile-list {
    display: none;
  }

  .reservations-desktop-table {
    display: block;
  }
}
</style>
