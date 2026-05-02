<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'

import {
  approveReservation,
  cancelReservation,
  createReservation,
  getMinistries,
  getPendingReservations,
  getReservationById,
  getReservationCalendarSummary,
  getReservations,
  getRooms,
} from '@/api/reservations'
import CancelReservationModal from '@/components/reservations/CancelReservationModal.vue'
import ReservationDetailsModal from '@/components/reservations/ReservationDetailsModal.vue'
import ReservationFormModal from '@/components/reservations/ReservationFormModal.vue'
import { useAuthStore } from '@/stores/auth'

const authStore = useAuthStore()

const calendarSummary = ref([])
const selectedDayReservations = ref([])
const pendingReservations = ref([])
const rooms = ref([])
const ministries = ref([])
const currentMonth = ref(startOfMonth(new Date()))
const selectedDate = ref('')
const isPendingExpanded = ref(false)
const isLoadingCalendar = ref(false)
const isLoadingSelectedDay = ref(false)
const isLoadingPending = ref(false)
const isSavingForm = ref(false)
const actionReservationId = ref(null)
const feedback = ref(null)
const isLoadingDetails = ref(false)

const isFormModalOpen = ref(false)
const isDetailsModalOpen = ref(false)
const isCancelModalOpen = ref(false)
const reservationDetailsCache = ref({})
const selectedReservation = ref(null)

const WEEKDAY_LABELS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sab']

let feedbackTimer

function normalizeId(value) {
  const normalizedId = Number(value)
  return Number.isFinite(normalizedId) && normalizedId > 0 ? normalizedId : null
}

function normalizeCount(value) {
  const normalizedCount = Number(value)
  return Number.isFinite(normalizedCount) && normalizedCount > 0 ? normalizedCount : 0
}

function startOfMonth(date) {
  return new Date(date.getFullYear(), date.getMonth(), 1)
}

function endOfMonth(date) {
  return new Date(date.getFullYear(), date.getMonth() + 1, 0)
}

function addMonths(date, amount) {
  return new Date(date.getFullYear(), date.getMonth() + amount, 1)
}

function toDateOnly(value) {
  return value ? String(value).slice(0, 10) : ''
}

function toApiDate(date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')

  return `${year}-${month}-${day}`
}

function parseDateOnly(value) {
  const dateOnly = toDateOnly(value)

  if (!dateOnly) {
    return null
  }

  const date = new Date(`${dateOnly}T00:00:00`)

  return Number.isNaN(date.getTime()) ? null : date
}

function formatDate(value) {
  const date = parseDateOnly(value)

  if (!date) {
    return value || '-'
  }

  return new Intl.DateTimeFormat('pt-BR').format(date)
}

function formatMonthYear(date) {
  return new Intl.DateTimeFormat('pt-BR', {
    month: 'long',
    year: 'numeric',
  }).format(date)
}

function formatTime(value) {
  return value ? String(value).slice(0, 5) : '-'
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

function extractList(data) {
  if (Array.isArray(data)) {
    return data
  }

  if (Array.isArray(data?.content)) {
    return data.content
  }

  if (Array.isArray(data?.items)) {
    return data.items
  }

  if (Array.isArray(data?.data)) {
    return data.data
  }

  if (Array.isArray(data?.results)) {
    return data.results
  }

  return []
}

function normalizeSimpleEntity(entity) {
  return {
    ...entity,
    id: normalizeId(entity?.id),
    active: entity?.active ?? true,
  }
}

function normalizeReservation(reservation) {
  const scheduleDemandMinistryNames = Array.isArray(reservation?.scheduleDemandMinistryNames)
    ? reservation.scheduleDemandMinistryNames.map((name) => String(name || '').trim()).filter(Boolean)
    : []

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
    demandMinistryNames: scheduleDemandMinistryNames,
    cancellationReason: String(
      reservation?.cancellationReason ||
        reservation?.cancelReason ||
        reservation?.cancellationDescription ||
        '',
    ).trim(),
  }
}

function normalizeCalendarSummary(entry) {
  return {
    ...entry,
    date: toDateOnly(entry?.date || entry?.reservationDate || entry?.day),
    approvedCount: normalizeCount(
      entry?.approvedCount ?? entry?.approvedReservationsCount ?? entry?.approvedReservations,
    ),
    totalCount: normalizeCount(
      entry?.totalCount ?? entry?.totalReservationsCount ?? entry?.totalReservations,
    ),
  }
}

function buildDateTimeLabel(reservation) {
  return `${formatDate(reservation.reservationDate)} • ${formatTime(reservation.startTime)}-${formatTime(
    reservation.endTime,
  )}`
}

function enrichReservation(reservation) {
  const usingMinistryName =
    reservation.usingMinistryName ||
    ministries.value.find((ministry) => ministry.id === reservation.usingMinistryId)?.name ||
    ''
  const demandMinistryNames = reservation.demandMinistryNames?.length
    ? reservation.demandMinistryNames
    : reservation.demandMinistryIds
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

const isAdmin = computed(() => authStore.isAdmin)
const isMemberConsultOnly = computed(
  () => authStore.hasMemberRole && !authStore.isAdmin && !authStore.hasLeaderRole,
)
const monthTitle = computed(() => formatMonthYear(currentMonth.value))
const monthRange = computed(() => ({
  startDate: toApiDate(currentMonth.value),
  endDate: toApiDate(endOfMonth(currentMonth.value)),
}))
const selectedDateLabel = computed(() => formatDate(selectedDate.value))
const pendingReservationsList = computed(() => pendingReservations.value.map(enrichReservation))
const pendingCountLabel = computed(() => `${pendingReservationsList.value.length} pendente(s)`)
const selectedReservationDetails = computed(() => {
  if (!selectedReservation.value?.id) {
    return null
  }

  const cachedReservation = reservationDetailsCache.value[selectedReservation.value.id]
  return cachedReservation ? enrichReservation(cachedReservation) : enrichReservation(selectedReservation.value)
})

const calendarSummaryByDate = computed(() => {
  const groupedSummaries = new Map()

  calendarSummary.value.forEach((summary) => {
    if (summary.date) {
      groupedSummaries.set(summary.date, summary)
    }
  })

  return groupedSummaries
})

const monthlyApprovedReservationsCount = computed(() =>
  calendarSummary.value.reduce((total, summary) => total + summary.approvedCount, 0),
)

const selectedDayReservationsList = computed(() =>
  selectedDayReservations.value
    .filter((reservation) => !isMemberConsultOnly.value || reservation.status === 'APPROVED')
    .map(enrichReservation)
    .sort((left, right) => String(left.startTime || '').localeCompare(String(right.startTime || ''))),
)

const selectedDayReservationsCount = computed(() => selectedDayReservationsList.value.length)

const calendarDays = computed(() => {
  const firstDayOfMonth = startOfMonth(currentMonth.value)
  const lastDayOfMonth = endOfMonth(currentMonth.value)
  const visibleStart = new Date(firstDayOfMonth)
  visibleStart.setDate(firstDayOfMonth.getDate() - firstDayOfMonth.getDay())

  const visibleDays = []
  const today = toApiDate(new Date())

  for (let index = 0; index < 42; index += 1) {
    const currentDate = new Date(visibleStart)
    currentDate.setDate(visibleStart.getDate() + index)

    const isoDate = toApiDate(currentDate)
    const summary = calendarSummaryByDate.value.get(isoDate)
    const approvedCount = summary?.approvedCount || 0
    const totalCount = summary?.totalCount || 0
    const visibleCount = isMemberConsultOnly.value ? approvedCount : totalCount

    visibleDays.push({
      isoDate,
      dayNumber: currentDate.getDate(),
      isCurrentMonth:
        currentDate.getMonth() === currentMonth.value.getMonth() &&
        currentDate.getFullYear() === currentMonth.value.getFullYear(),
      isToday: isoDate === today,
      isSelected: isoDate === selectedDate.value,
      hasReservations: visibleCount > 0,
      approvedCount,
      totalCount,
    })
  }

  if (lastDayOfMonth.getDay() === 6) {
    return visibleDays.slice(0, 35)
  }

  return visibleDays
})

function syncSelectedDate() {
  const { startDate, endDate } = monthRange.value
  const today = toApiDate(new Date())

  if (selectedDate.value >= startDate && selectedDate.value <= endDate) {
    return
  }

  if (today >= startDate && today <= endDate) {
    selectedDate.value = today
    return
  }

  selectedDate.value = startDate
}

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
    ministries.value = Array.isArray(ministriesData) ? ministriesData.map(normalizeSimpleEntity) : []
  } catch (error) {
    setFeedback('error', getErrorMessage(error, 'Não foi possível carregar os dados auxiliares.'))
  }
}

async function fetchCalendarSummary() {
  isLoadingCalendar.value = true

  try {
    const data = await getReservationCalendarSummary(monthRange.value)
    calendarSummary.value = extractList(data).map(normalizeCalendarSummary).filter((item) => item.date)
  } catch (error) {
    calendarSummary.value = []
    setFeedback('error', getErrorMessage(error, 'Não foi possível carregar o calendário de reservas.'))
  } finally {
    isLoadingCalendar.value = false
  }
}

async function fetchSelectedDayReservations() {
  if (!selectedDate.value) {
    selectedDayReservations.value = []
    return
  }

  isLoadingSelectedDay.value = true

  try {
    const data = await getReservations({
      startDate: selectedDate.value,
      endDate: selectedDate.value,
    })
    selectedDayReservations.value = extractList(data).map(normalizeReservation)
  } catch (error) {
    selectedDayReservations.value = []
    setFeedback('error', getErrorMessage(error, 'Não foi possível carregar as reservas da data.'))
  } finally {
    isLoadingSelectedDay.value = false
  }
}

async function fetchPendingReservations() {
  if (!isAdmin.value) {
    pendingReservations.value = []
    return
  }

  isLoadingPending.value = true

  try {
    const data = await getPendingReservations()
    pendingReservations.value = extractList(data).map(normalizeReservation)
  } catch (error) {
    pendingReservations.value = []
    setFeedback('error', getErrorMessage(error, 'Não foi possível carregar as reservas pendentes.'))
  } finally {
    isLoadingPending.value = false
  }
}

async function refreshReservationData() {
  const tasks = [fetchCalendarSummary(), fetchSelectedDayReservations()]

  if (isAdmin.value) {
    tasks.push(fetchPendingReservations())
  }

  await Promise.all(tasks)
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
    await refreshReservationData()
  } catch (error) {
    setFeedback('error', getErrorMessage(error, 'Não foi possível criar a reserva.'))
  } finally {
    isSavingForm.value = false
  }
}

async function handleApprove(reservation) {
  if (!isAdmin.value || !reservation?.id) {
    return
  }

  actionReservationId.value = reservation.id

  try {
    await approveReservation(reservation.id)
    setFeedback('success', 'Reserva aprovada com sucesso.')
    await refreshReservationData()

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
  if (!isAdmin.value) {
    return
  }

  selectedReservation.value = reservation
  isCancelModalOpen.value = true
}

function closeCancelModal() {
  isCancelModalOpen.value = false
}

async function handleCancel(reason) {
  if (!isAdmin.value || !selectedReservation.value?.id) {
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
    await refreshReservationData()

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
  if (!reservation?.id) {
    return
  }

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

function handleMonthChange(offset) {
  currentMonth.value = startOfMonth(addMonths(currentMonth.value, offset))
}

function selectDate(isoDate) {
  selectedDate.value = isoDate
}

watch(currentMonth, () => {
  syncSelectedDate()
  fetchCalendarSummary()
})

watch(selectedDate, () => {
  fetchSelectedDayReservations()
})

watch(isAdmin, (canManageReservations) => {
  if (canManageReservations) {
    fetchPendingReservations()
    return
  }

  pendingReservations.value = []
  isPendingExpanded.value = false
})

onMounted(() => {
  fetchCatalogs()
  syncSelectedDate()
  fetchCalendarSummary()

  if (isAdmin.value) {
    fetchPendingReservations()
  }
})

onBeforeUnmount(() => {
  window.clearTimeout(feedbackTimer)
})
</script>

<template>
  <section class="reservations-page">
    <header class="page-header">
      <div>
        <h1>Reservas</h1>
        <p>
          Acompanhe as reservas aprovadas no calendário mensal e revise solicitações pendentes
          quando necessário.
        </p>
      </div>

      <button type="button" class="primary-button" @click="openCreateModal">Nova reserva</button>
    </header>

    <p v-if="feedback" class="feedback-message" :class="feedback.type">
      {{ feedback.text }}
    </p>

    <section v-if="isAdmin" class="pending-card">
      <button
        type="button"
        class="pending-toggle"
        :aria-expanded="isPendingExpanded ? 'true' : 'false'"
        @click="isPendingExpanded = !isPendingExpanded"
      >
        <span class="pending-title">
          <span class="section-label">Reservas pendentes</span>
          <strong>{{ pendingCountLabel }}</strong>
        </span>

        <span class="pending-toggle-meta">
          <span class="pending-count">{{ pendingReservationsList.length }}</span>
          <span>{{ isPendingExpanded ? 'Recolher' : 'Expandir' }}</span>
        </span>
      </button>

      <div v-if="isPendingExpanded" class="pending-content">
        <div v-if="isLoadingPending" class="calendar-state">
          Carregando reservas pendentes...
        </div>

        <div v-else-if="!pendingReservationsList.length" class="calendar-state">
          Nenhuma reserva pendente no momento.
        </div>

        <div v-else class="pending-list">
          <article
            v-for="reservation in pendingReservationsList"
            :key="reservation.id"
            class="pending-item"
          >
            <div class="reservation-item-main">
              <div class="reservation-item-top">
                <strong>{{ reservation.roomName }}</strong>
                <span class="status-badge" :class="getStatusClass(reservation.status)">
                  {{ getStatusLabel(reservation.status) }}
                </span>
              </div>

              <div class="reservation-item-grid">
                <span>{{ reservation.dateTimeLabel }}</span>
                <span>Solicitante: {{ reservation.requesterName }}</span>
                <span v-if="reservation.usingMinistryName">
                  Ministério: {{ reservation.usingMinistryName }}
                </span>
              </div>
            </div>

            <div class="item-actions">
              <button type="button" class="secondary-button" @click="openDetailsModal(reservation)">
                Detalhes
              </button>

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
                class="secondary-button danger-outline-button"
                :disabled="actionReservationId === reservation.id || reservation.status === 'CANCELLED'"
                @click="openCancelModal(reservation)"
              >
                {{
                  actionReservationId === reservation.id && reservation.status !== 'CANCELLED'
                    ? 'Salvando...'
                    : 'Cancelar'
                }}
              </button>
            </div>
          </article>
        </div>
      </div>
    </section>

    <section class="summary-card">
      <div class="summary-copy">
        <span class="section-label">Calendário de reservas</span>
        <strong>{{ monthTitle }}</strong>
        <p>
          Os dias destacados possuem reservas aprovadas no período. Selecione uma data para ver os
          registros aprovados disponíveis.
        </p>
      </div>

      <div class="summary-chips">
        <span class="summary-chip">
          {{ monthlyApprovedReservationsCount }} reserva(s) aprovada(s)
        </span>
        <span class="summary-chip">Data selecionada: {{ selectedDateLabel }}</span>
      </div>
    </section>

    <section class="calendar-card">
      <div class="calendar-toolbar">
        <button type="button" class="secondary-button" @click="handleMonthChange(-1)">
          Mês anterior
        </button>

        <strong>{{ monthTitle }}</strong>

        <button type="button" class="secondary-button" @click="handleMonthChange(1)">
          Próximo mês
        </button>
      </div>

      <div class="weekday-row">
        <span v-for="weekday in WEEKDAY_LABELS" :key="weekday">{{ weekday }}</span>
      </div>

      <div v-if="isLoadingCalendar" class="calendar-state">
        Carregando calendário de reservas...
      </div>

      <template v-else>
        <div class="calendar-grid">
          <button
            v-for="day in calendarDays"
            :key="day.isoDate"
            type="button"
            class="day-cell"
            :class="{
              'is-outside': !day.isCurrentMonth,
              'has-reservations': day.hasReservations,
              'is-selected': day.isSelected,
              'is-today': day.isToday,
            }"
            @click="selectDate(day.isoDate)"
          >
            <span class="day-number">{{ day.dayNumber }}</span>
            <span v-if="day.approvedCount" class="day-marker">
              {{ day.approvedCount }} reserva(s) aprovada(s)
            </span>
            <span v-else-if="day.hasReservations" class="day-marker">
              {{ day.totalCount }} reserva(s) no dia
            </span>
          </button>
        </div>

        <div v-if="!monthlyApprovedReservationsCount" class="calendar-state">
          Nenhuma reserva aprovada encontrada neste mês.
        </div>
      </template>
    </section>

    <section class="day-reservations-card">
      <div class="day-reservations-header">
        <div>
          <span class="section-label">Reservas do dia</span>
          <strong>{{ selectedDateLabel }}</strong>
        </div>

        <span>{{ selectedDayReservationsCount }} registro(s)</span>
      </div>

      <div v-if="isLoadingSelectedDay" class="calendar-state">
        Carregando reservas da data selecionada...
      </div>

      <div v-else-if="!selectedDayReservationsList.length" class="calendar-state">
        Nenhuma reserva encontrada para a data selecionada.
      </div>

      <div v-else class="reservations-list">
        <article
          v-for="reservation in selectedDayReservationsList"
          :key="reservation.id || `${reservation.roomId}-${reservation.startTime}`"
          class="reservation-item"
        >
          <div class="reservation-item-main">
            <div class="reservation-item-top">
              <strong>{{ reservation.roomName }}</strong>
              <span class="status-badge" :class="getStatusClass(reservation.status)">
                {{ getStatusLabel(reservation.status) }}
              </span>
            </div>

            <div class="reservation-item-grid">
              <span>{{ reservation.dateTimeLabel }}</span>
              <span>Solicitante: {{ reservation.requesterName }}</span>
              <span v-if="reservation.usingMinistryName">
                Ministério: {{ reservation.usingMinistryName }}
              </span>
            </div>
          </div>

          <div class="item-actions">
            <button type="button" class="secondary-button" @click="openDetailsModal(reservation)">
              Detalhes
            </button>

            <button
              v-if="isAdmin && reservation.status === 'PENDING'"
              type="button"
              class="secondary-button"
              :disabled="actionReservationId === reservation.id"
              @click="handleApprove(reservation)"
            >
              {{ actionReservationId === reservation.id ? 'Salvando...' : 'Aprovar' }}
            </button>

            <button
              v-if="isAdmin && reservation.status !== 'CANCELLED'"
              type="button"
              class="secondary-button danger-outline-button"
              :disabled="actionReservationId === reservation.id"
              @click="openCancelModal(reservation)"
            >
              {{ actionReservationId === reservation.id ? 'Salvando...' : 'Cancelar' }}
            </button>
          </div>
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

.page-header,
.calendar-toolbar,
.day-reservations-header,
.reservation-item-top,
.pending-toggle {
  display: flex;
  align-items: end;
  justify-content: space-between;
  gap: 1rem;
}

.page-header h1 {
  margin: 0;
  color: var(--color-ink);
}

.page-header p,
.summary-copy p {
  margin: 0.45rem 0 0;
  color: var(--color-muted);
  line-height: 1.6;
}

.section-label {
  color: var(--color-muted);
  font-size: 0.82rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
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

.summary-card,
.calendar-card,
.day-reservations-card,
.pending-card {
  display: grid;
  gap: 1rem;
  padding: 1.25rem;
  border: 1px solid var(--color-border);
  border-radius: 1.5rem;
  background: rgba(255, 255, 255, 0.94);
  box-shadow: 0 18px 38px rgba(24, 33, 52, 0.06);
}

.summary-copy,
.summary-chips,
.reservations-list,
.pending-content,
.pending-list {
  display: grid;
  gap: 0.85rem;
}

.summary-copy strong,
.calendar-toolbar strong,
.day-reservations-header strong,
.pending-title strong {
  color: var(--color-ink);
  font-size: 1.08rem;
}

.summary-chips {
  grid-template-columns: repeat(2, minmax(0, 1fr));
}

.summary-chip {
  width: fit-content;
  padding: 0.38rem 0.65rem;
  border-radius: 999px;
  background: rgba(25, 95, 167, 0.12);
  color: #195fa7;
  font-size: 0.82rem;
  font-weight: 700;
}

.pending-toggle {
  width: 100%;
  padding: 0;
  border: none;
  border-radius: 0;
  background: transparent;
  color: inherit;
  font: inherit;
  text-align: left;
}

.pending-title,
.pending-toggle-meta {
  display: grid;
  gap: 0.35rem;
}

.pending-toggle-meta {
  justify-items: end;
  color: var(--color-muted);
  font-size: 0.85rem;
  font-weight: 700;
}

.pending-count {
  display: inline-grid;
  min-width: 2.15rem;
  height: 2.15rem;
  place-items: center;
  border-radius: 999px;
  background: rgba(191, 128, 35, 0.14);
  color: #8d5e17;
}

.calendar-toolbar strong {
  text-transform: capitalize;
}

.weekday-row,
.calendar-grid {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
}

.weekday-row {
  gap: 0.55rem;
}

.weekday-row span {
  color: var(--color-muted);
  font-size: 0.78rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-align: center;
  text-transform: uppercase;
}

.calendar-grid {
  gap: 0.55rem;
}

.calendar-state {
  padding: 2rem 1rem;
  border: 1px dashed var(--color-border);
  border-radius: 1rem;
  color: var(--color-muted);
  text-align: center;
}

.day-cell {
  min-height: 92px;
  display: grid;
  align-content: start;
  gap: 0.35rem;
  padding: 0.7rem;
  border: 1px solid rgba(77, 58, 44, 0.1);
  border-radius: 1rem;
  background: rgba(255, 255, 255, 0.98);
  color: var(--color-ink);
  text-align: left;
  cursor: pointer;
}

.day-cell.is-outside {
  opacity: 0.46;
}

.day-cell.is-today {
  border-color: rgba(25, 95, 167, 0.2);
}

.day-cell.has-reservations {
  border-color: rgba(25, 95, 167, 0.14);
  background: rgba(240, 247, 255, 0.96);
}

.day-cell.is-selected {
  border-color: rgba(25, 95, 167, 0.86);
  background: #195fa7;
  color: #f8fbff;
}

.day-number {
  font-size: 1rem;
  font-weight: 800;
}

.day-marker {
  color: inherit;
  font-size: 0.74rem;
  line-height: 1.35;
}

.reservation-item,
.pending-item {
  display: grid;
  gap: 0.9rem;
  padding: 0.95rem 1rem;
  border: 1px solid rgba(77, 58, 44, 0.1);
  border-radius: 1rem;
  background: rgba(255, 255, 255, 0.78);
}

.reservation-item {
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: center;
}

.pending-item {
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: start;
}

.reservation-item-main {
  min-width: 0;
  display: grid;
  gap: 0.65rem;
}

.reservation-item-top {
  align-items: center;
}

.reservation-item-top strong {
  min-width: 0;
  color: var(--color-ink);
  font-size: 1rem;
  overflow-wrap: anywhere;
}

.reservation-item-grid {
  display: grid;
  gap: 0.35rem;
  color: var(--color-muted);
  font-size: 0.92rem;
  line-height: 1.5;
}

.item-actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: end;
  gap: 0.5rem;
}

.status-badge {
  display: inline-flex;
  align-items: center;
  width: fit-content;
  padding: 0.34rem 0.62rem;
  border-radius: 999px;
  font-size: 0.8rem;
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

.danger-outline-button {
  border-color: rgba(181, 54, 44, 0.2);
  color: #9f2f29;
}

@media (max-width: 760px) {
  .page-header,
  .calendar-toolbar,
  .day-reservations-header,
  .pending-toggle,
  .summary-chips {
    flex-direction: column;
    align-items: stretch;
    grid-template-columns: 1fr;
  }

  .page-header > .primary-button,
  .calendar-toolbar > button {
    width: 100%;
    text-align: center;
  }

  .pending-toggle-meta {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }

  .weekday-row span {
    font-size: 0.72rem;
  }

  .calendar-grid {
    gap: 0.4rem;
  }

  .day-cell {
    min-height: 82px;
    padding: 0.52rem;
    border-radius: 0.85rem;
  }

  .day-marker {
    font-size: 0.68rem;
  }

  .reservation-item,
  .pending-item {
    grid-template-columns: 1fr;
  }

  .reservation-item-top,
  .item-actions {
    align-items: stretch;
    justify-content: stretch;
  }

  .item-actions,
  .item-actions button {
    width: 100%;
  }
}
</style>
