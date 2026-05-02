<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { RouterLink, useRoute } from 'vue-router'

import CreateRoomReservationRulesModal from '@/components/reservations/CreateRoomReservationRulesModal.vue'
import { getActiveMinistries, getMinistries } from '@/api/ministries'
import { getRoomById } from '@/api/rooms'
import { createReservation, getReservations } from '@/api/reservations'

const route = useRoute()

const room = ref(null)
const reservations = ref([])
const ministriesForUsage = ref([])
const ministriesForDemand = ref([])
const isLoadingRoom = ref(false)
const isLoadingReservations = ref(false)
const isLoadingMinistries = ref(false)
const isSavingReservation = ref(false)
const feedback = ref(null)
const currentMonth = ref(startOfMonth(new Date()))
const selectedDate = ref('')
const isCreateModalOpen = ref(false)

const WEEKDAY_LABELS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sab']
const WEEKDAY_KEYS = ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY']

let feedbackTimer

function normalizeId(value) {
  const normalizedId = Number(value)

  return Number.isFinite(normalizedId) && normalizedId > 0 ? normalizedId : null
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
  if (!value) {
    return ''
  }

  return String(value).slice(0, 10)
}

function formatDate(value) {
  if (!value) {
    return '-'
  }

  const date = new Date(`${toDateOnly(value)}T00:00:00`)

  if (Number.isNaN(date.getTime())) {
    return value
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

function normalizeReservationRules(value) {
  const normalizedRules = {}

  if (Array.isArray(value)) {
    value.forEach((rule) => {
      const dayKey = String(rule?.dayOfWeek || rule?.weekday || rule?.day || rule?.key || '')
        .trim()
        .toUpperCase()

      if (!dayKey) {
        return
      }

      normalizedRules[dayKey] = {
        enabled: Boolean(
          rule?.enabled ?? rule?.available ?? rule?.startTime ?? rule?.endTime ?? false,
        ),
        startTime: String(rule?.startTime || rule?.from || '').slice(0, 5),
        endTime: String(rule?.endTime || rule?.to || '').slice(0, 5),
      }
    })

    return normalizedRules
  }

  if (value && typeof value === 'object') {
    Object.entries(value).forEach(([key, rule]) => {
      const dayKey = String(key).trim().toUpperCase()

      if (!dayKey) {
        return
      }

      normalizedRules[dayKey] = {
        enabled: Boolean(
          rule?.enabled ?? rule?.available ?? rule?.startTime ?? rule?.endTime ?? false,
        ),
        startTime: String(rule?.startTime || rule?.from || '').slice(0, 5),
        endTime: String(rule?.endTime || rule?.to || '').slice(0, 5),
      }
    })
  }

  return normalizedRules
}

function getDayKeyFromDate(value) {
  if (!value) {
    return ''
  }

  const date = new Date(`${value}T00:00:00`)

  if (Number.isNaN(date.getTime())) {
    return ''
  }

  return WEEKDAY_KEYS[date.getDay()] || ''
}

function normalizeRoom(roomData) {
  return {
    ...roomData,
    id: normalizeId(roomData?.id),
    name: String(roomData?.name || roomData?.title || '').trim() || 'Ambiente sem nome',
    reservationRules: normalizeReservationRules(roomData?.reservationRules),
  }
}

function normalizeMinistry(ministry) {
  return {
    ...ministry,
    id: normalizeId(ministry?.id),
    name: String(ministry?.name || '').trim() || 'Ministerio sem nome',
    active: ministry?.active ?? true,
  }
}

function normalizeReservation(reservation) {
  return {
    ...reservation,
    id: normalizeId(reservation?.id),
    roomId: normalizeId(
      reservation?.roomId || reservation?.room?.id || reservation?.environmentId || reservation?.spaceId,
    ),
    roomName: String(reservation?.roomName || reservation?.room?.name || '').trim(),
    reservationDate: toDateOnly(
      reservation?.reservationDate || reservation?.date || reservation?.reservedDate,
    ),
    startTime: reservation?.startTime || reservation?.beginTime || reservation?.fromTime || '',
    endTime: reservation?.endTime || reservation?.finishTime || reservation?.toTime || '',
    status: reservation?.status || 'PENDING',
    requesterName:
      String(
        reservation?.requesterName ||
          reservation?.requestedByName ||
          reservation?.requestorName ||
          reservation?.createdByName ||
          reservation?.username ||
          reservation?.userName ||
          reservation?.createdBy ||
          reservation?.memberName ||
          reservation?.ministryName ||
          '',
      ).trim() || 'Solicitante nao informado',
  }
}

function extractReservations(data) {
  if (Array.isArray(data)) {
    return data
  }

  if (Array.isArray(data?.content)) {
    return data.content
  }

  return []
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

function syncSelectedDate() {
  const monthStart = toDateOnly(currentMonth.value.toISOString())
  const monthEnd = toDateOnly(endOfMonth(currentMonth.value).toISOString())
  const today = toDateOnly(new Date().toISOString())

  if (selectedDate.value >= monthStart && selectedDate.value <= monthEnd) {
    return
  }

  if (today >= monthStart && today <= monthEnd) {
    selectedDate.value = today
    return
  }

  selectedDate.value = monthStart
}

const roomId = computed(() => normalizeId(route.params.id))
const monthTitle = computed(() => formatMonthYear(currentMonth.value))
const monthRange = computed(() => ({
  startDate: toDateOnly(currentMonth.value.toISOString()),
  endDate: toDateOnly(endOfMonth(currentMonth.value).toISOString()),
}))
const selectedDayKey = computed(() => getDayKeyFromDate(selectedDate.value))
const selectedDayReservationRule = computed(
  () => room.value?.reservationRules?.[selectedDayKey.value] || null,
)
const selectedDayAvailabilityText = computed(() => {
  if (!selectedDate.value) {
    return 'Selecione uma data para consultar os horarios permitidos.'
  }

  if (!selectedDayReservationRule.value || !selectedDayReservationRule.value.enabled) {
    return 'O ambiente nao esta disponivel para novas reservas no dia selecionado.'
  }

  if (!selectedDayReservationRule.value.startTime || !selectedDayReservationRule.value.endTime) {
    return 'A regra deste dia ainda nao possui uma faixa de horario valida.'
  }

  return `Faixa permitida: ${selectedDayReservationRule.value.startTime} - ${selectedDayReservationRule.value.endTime}.`
})

const monthlyRoomReservations = computed(() =>
  reservations.value
    .filter((reservation) => {
      if (!reservation.reservationDate) {
        return false
      }

      if (roomId.value && reservation.roomId && reservation.roomId !== roomId.value) {
        return false
      }

      return (
        reservation.reservationDate >= monthRange.value.startDate &&
        reservation.reservationDate <= monthRange.value.endDate
      )
    })
    .sort((left, right) => {
      if (left.reservationDate !== right.reservationDate) {
        return left.reservationDate.localeCompare(right.reservationDate)
      }

      return String(left.startTime || '').localeCompare(String(right.startTime || ''))
    }),
)

const reservationsByDate = computed(() => {
  const groupedReservations = new Map()

  monthlyRoomReservations.value.forEach((reservation) => {
    const currentEntries = groupedReservations.get(reservation.reservationDate) || []
    groupedReservations.set(reservation.reservationDate, [...currentEntries, reservation])
  })

  return groupedReservations
})

const selectedDayReservations = computed(
  () => reservationsByDate.value.get(selectedDate.value)?.slice() || [],
)

const calendarDays = computed(() => {
  const firstDayOfMonth = startOfMonth(currentMonth.value)
  const lastDayOfMonth = endOfMonth(currentMonth.value)
  const visibleStart = new Date(firstDayOfMonth)
  visibleStart.setDate(firstDayOfMonth.getDate() - firstDayOfMonth.getDay())

  const visibleDays = []
  const today = toDateOnly(new Date().toISOString())

  for (let index = 0; index < 42; index += 1) {
    const currentDate = new Date(visibleStart)
    currentDate.setDate(visibleStart.getDate() + index)

    const isoDate = toDateOnly(currentDate.toISOString())
    const reservationsCount = reservationsByDate.value.get(isoDate)?.length || 0

    visibleDays.push({
      isoDate,
      dayNumber: currentDate.getDate(),
      isCurrentMonth:
        currentDate.getMonth() === currentMonth.value.getMonth() &&
        currentDate.getFullYear() === currentMonth.value.getFullYear(),
      isToday: isoDate === today,
      isSelected: isoDate === selectedDate.value,
      hasReservations: reservationsCount > 0,
      reservationsCount,
    })
  }

  if (lastDayOfMonth.getDay() === 6) {
    return visibleDays.slice(0, 35)
  }

  return visibleDays
})

async function fetchRoom() {
  if (!roomId.value) {
    room.value = null
    setFeedback('error', 'Ambiente invalido para exibicao.')
    return
  }

  isLoadingRoom.value = true

  try {
    const data = await getRoomById(roomId.value)
    room.value = normalizeRoom(data)
  } catch (error) {
    room.value = null
    setFeedback('error', getErrorMessage(error, 'Nao foi possivel carregar o ambiente.'))
  } finally {
    isLoadingRoom.value = false
  }
}

async function fetchMinistries() {
  isLoadingMinistries.value = true

  try {
    const [usageResult, demandResult] = await Promise.allSettled([
      getMinistries(),
      getActiveMinistries(),
    ])

    ministriesForUsage.value =
      usageResult.status === 'fulfilled' && Array.isArray(usageResult.value)
        ? usageResult.value.map(normalizeMinistry).filter((item) => item.id)
        : []
    ministriesForDemand.value =
      demandResult.status === 'fulfilled' && Array.isArray(demandResult.value)
        ? demandResult.value.map(normalizeMinistry).filter((item) => item.id)
        : []

    if (usageResult.status === 'rejected' || demandResult.status === 'rejected') {
      setFeedback(
        'error',
        getErrorMessage(
          usageResult.reason || demandResult.reason,
          'Nao foi possivel carregar os ministerios.',
        ),
      )
    }
  } catch (error) {
    ministriesForUsage.value = []
    ministriesForDemand.value = []
    setFeedback('error', getErrorMessage(error, 'Nao foi possivel carregar os ministerios.'))
  } finally {
    isLoadingMinistries.value = false
  }
}

async function fetchReservations() {
  if (!roomId.value) {
    reservations.value = []
    return
  }

  isLoadingReservations.value = true

  try {
    const data = await getReservations({
      roomId: roomId.value,
      startDate: monthRange.value.startDate,
      endDate: monthRange.value.endDate,
    })

    reservations.value = extractReservations(data).map(normalizeReservation)
  } catch (error) {
    reservations.value = []
    setFeedback('error', getErrorMessage(error, 'Nao foi possivel carregar as reservas do ambiente.'))
  } finally {
    isLoadingReservations.value = false
  }
}

function handleMonthChange(offset) {
  currentMonth.value = startOfMonth(addMonths(currentMonth.value, offset))
  syncSelectedDate()
}

function selectDate(isoDate) {
  selectedDate.value = isoDate
}

function openCreateReservationModal() {
  if (!roomId.value || !selectedDate.value) {
    setFeedback('error', 'Selecione uma data para criar a reserva.')
    return
  }

  isCreateModalOpen.value = true
}

function closeCreateReservationModal() {
  isCreateModalOpen.value = false
}

async function handleSaveReservation(payload) {
  isSavingReservation.value = true

  try {
    await createReservation(payload)
    closeCreateReservationModal()
    setFeedback('success', 'Reserva criada com sucesso.')
    await fetchReservations()
  } catch (error) {
    setFeedback('error', getErrorMessage(error, 'Nao foi possivel criar a reserva.'))
  } finally {
    isSavingReservation.value = false
  }
}

watch(
  () => route.params.id,
  () => {
    room.value = null
    reservations.value = []
    currentMonth.value = startOfMonth(new Date())
    syncSelectedDate()
    fetchRoom()
    fetchReservations()
  },
)

watch(currentMonth, () => {
  syncSelectedDate()
  fetchReservations()
})

onMounted(() => {
  syncSelectedDate()
  fetchRoom()
  fetchMinistries()
  fetchReservations()
})

onBeforeUnmount(() => {
  window.clearTimeout(feedbackTimer)
})
</script>

<template>
  <section class="reservation-room-calendar-page">
    <header class="page-header">
      <div>
        <p class="eyebrow">Reserva por ambiente</p>
        <h1>Disponibilidade do ambiente</h1>
        <p class="description">
          Consulte o calendario mensal e veja abaixo as reservas do dia selecionado.
        </p>
      </div>

      <RouterLink
        :to="{ name: 'reservation-room-details', params: { id: roomId } }"
        class="back-link"
      >
        Voltar ao detalhe
      </RouterLink>
    </header>

    <p v-if="feedback" class="feedback-message" :class="feedback.type">
      {{ feedback.text }}
    </p>

    <section class="summary-card">
      <div>
        <p class="section-kicker">Ambiente</p>
        <strong>{{ room?.name || (isLoadingRoom ? 'Carregando...' : 'Ambiente nao encontrado') }}</strong>
        <p class="summary-caption">{{ selectedDayAvailabilityText }}</p>
      </div>

      <div class="summary-actions">
        <button
          type="button"
          :disabled="!selectedDate || isLoadingMinistries"
          @click="openCreateReservationModal"
        >
          {{ isLoadingMinistries ? 'Carregando ministerios...' : 'Nova reserva' }}
        </button>

        <div class="legend">
          <span class="legend-item">
            <span class="legend-dot has-reservation"></span>
            Dia com reserva
          </span>
          <span class="legend-item">
            <span class="legend-dot is-selected"></span>
            Dia selecionado
          </span>
        </div>
      </div>
    </section>

    <section class="calendar-card">
      <div class="calendar-toolbar">
        <button type="button" class="secondary-button" @click="handleMonthChange(-1)">
          Mes anterior
        </button>

        <strong>{{ monthTitle }}</strong>

        <button type="button" class="secondary-button" @click="handleMonthChange(1)">
          Proximo mes
        </button>
      </div>

      <div class="weekday-row">
        <span v-for="weekday in WEEKDAY_LABELS" :key="weekday">{{ weekday }}</span>
      </div>

      <div v-if="isLoadingReservations" class="calendar-state">
        Carregando reservas do ambiente...
      </div>

      <div v-else class="calendar-grid">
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
          <span v-if="day.hasReservations" class="day-marker">
            {{ day.reservationsCount }} reserva(s)
          </span>
        </button>
      </div>
    </section>

    <section class="day-reservations-card">
      <div class="day-reservations-header">
        <div>
          <p class="section-kicker">Reservas do dia</p>
          <strong>{{ formatDate(selectedDate) }}</strong>
        </div>

        <span>{{ selectedDayReservations.length }} registro(s)</span>
      </div>

      <div v-if="!selectedDayReservations.length" class="calendar-state">
        Nenhuma reserva encontrada para a data selecionada.
      </div>

      <div v-else class="reservations-list">
        <article
          v-for="reservation in selectedDayReservations"
          :key="reservation.id"
          class="reservation-item"
        >
          <div class="reservation-main">
            <strong>{{ formatDate(reservation.reservationDate) }}</strong>
            <p>{{ formatTime(reservation.startTime) }} - {{ formatTime(reservation.endTime) }}</p>
          </div>

          <div class="reservation-meta">
            <span class="meta-label">Solicitante</span>
            <p>{{ reservation.requesterName }}</p>
          </div>

          <div class="reservation-status">
            <span class="meta-label">Status</span>
            <span class="status-badge" :class="getStatusClass(reservation.status)">
              {{ getStatusLabel(reservation.status) }}
            </span>
          </div>
        </article>
      </div>
    </section>

    <CreateRoomReservationRulesModal
      :is-open="isCreateModalOpen"
      :saving="isSavingReservation"
      :room-id="roomId"
      :room-name="room?.name || ''"
      :selected-date="selectedDate"
      :ministries-for-usage="ministriesForUsage"
      :ministries-for-demand="ministriesForDemand"
      :reservation-rules="room?.reservationRules || null"
      @close="closeCreateReservationModal"
      @save="handleSaveReservation"
    />
  </section>
</template>

<style scoped>
.reservation-room-calendar-page {
  display: grid;
  gap: 1.5rem;
}

.page-header,
.summary-card,
.calendar-toolbar,
.day-reservations-header {
  display: flex;
  align-items: end;
  justify-content: space-between;
  gap: 1rem;
}

.eyebrow,
.section-kicker,
.meta-label {
  margin: 0;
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

.description,
.reservation-main p,
.reservation-meta p {
  margin: 0.75rem 0 0;
  color: var(--color-muted);
  line-height: 1.7;
}

.summary-caption {
  margin: 0.65rem 0 0;
  color: var(--color-muted);
  line-height: 1.6;
}

.back-link {
  padding: 0.85rem 1.2rem;
  border: 1px solid var(--color-border);
  border-radius: 999px;
  background: rgba(240, 232, 220, 0.65);
  color: var(--color-ink);
  font-weight: 700;
  text-decoration: none;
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
.day-reservations-card {
  display: grid;
  gap: 1rem;
  padding: 1.5rem;
  border: 1px solid var(--color-border);
  border-radius: 1.5rem;
  background: rgba(255, 255, 255, 0.92);
  box-shadow: 0 20px 45px rgba(24, 33, 52, 0.08);
}

.summary-card strong,
.calendar-toolbar strong,
.day-reservations-header strong {
  color: var(--color-ink);
  font-size: 1.08rem;
}

.legend {
  display: flex;
  flex-wrap: wrap;
  gap: 0.85rem;
}

.summary-actions {
  display: grid;
  justify-items: end;
  gap: 0.85rem;
}

.legend-item {
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  color: var(--color-muted);
  font-size: 0.92rem;
}

.legend-dot {
  width: 0.8rem;
  height: 0.8rem;
  border-radius: 999px;
  background: rgba(77, 58, 44, 0.12);
}

.legend-dot.has-reservation {
  background: rgba(184, 103, 60, 0.7);
}

.legend-dot.is-selected {
  background: #1f2937;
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
  gap: 0.65rem;
}

.weekday-row span {
  color: var(--color-muted);
  font-size: 0.82rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-align: center;
  text-transform: uppercase;
}

.calendar-grid {
  gap: 0.65rem;
}

.calendar-state {
  padding: 2.5rem 1rem;
  border: 1px dashed var(--color-border);
  border-radius: 1rem;
  color: var(--color-muted);
  text-align: center;
}

.day-cell {
  min-height: 92px;
  display: grid;
  align-content: start;
  gap: 0.4rem;
  padding: 0.75rem;
  border: 1px solid rgba(77, 58, 44, 0.1);
  border-radius: 1rem;
  background: rgba(255, 255, 255, 0.96);
  color: var(--color-ink);
  text-align: left;
  cursor: pointer;
  transition:
    transform 0.2s ease,
    border-color 0.2s ease,
    background-color 0.2s ease;
}

.day-cell:hover {
  transform: translateY(-1px);
  border-color: rgba(184, 103, 60, 0.28);
}

.day-cell.is-outside {
  opacity: 0.48;
}

.day-cell.is-today {
  border-color: rgba(31, 41, 55, 0.18);
}

.day-cell.has-reservations {
  background: rgba(255, 247, 239, 0.96);
  border-color: rgba(184, 103, 60, 0.2);
}

.day-cell.is-selected {
  background: linear-gradient(135deg, rgba(31, 41, 55, 0.96), rgba(52, 67, 88, 0.94));
  border-color: rgba(31, 41, 55, 0.92);
  color: #fffaf3;
}

.day-number {
  font-size: 1rem;
  font-weight: 800;
}

.day-marker {
  color: inherit;
  font-size: 0.76rem;
  line-height: 1.35;
}

.reservations-list {
  display: grid;
  gap: 0.9rem;
}

.reservation-item {
  display: grid;
  gap: 0.75rem;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) auto;
  align-items: center;
  padding: 1rem;
  border: 1px solid rgba(77, 58, 44, 0.1);
  border-radius: 1rem;
}

.reservation-main,
.reservation-meta,
.reservation-status {
  display: grid;
  gap: 0.2rem;
}

.reservation-main strong,
.reservation-meta p {
  color: var(--color-ink);
}

.reservation-meta p {
  margin: 0;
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

button {
  padding: 0.85rem 1.2rem;
  border: none;
  border-radius: 999px;
  background: linear-gradient(135deg, #b8673c, #cf8c46);
  color: #fffaf3;
  font: inherit;
  font-weight: 700;
  cursor: pointer;
}

button:disabled {
  opacity: 0.7;
  cursor: not-allowed;
}

.secondary-button {
  border: 1px solid var(--color-border);
  background: rgba(240, 232, 220, 0.65);
  color: var(--color-ink);
}

@media (max-width: 920px) {
  .reservation-item {
    grid-template-columns: 1fr;
    align-items: stretch;
  }
}

@media (max-width: 760px) {
  .page-header,
  .summary-card,
  .calendar-toolbar,
  .day-reservations-header {
    flex-direction: column;
    align-items: stretch;
  }

  .weekday-row span {
    font-size: 0.74rem;
  }

  .summary-actions {
    justify-items: stretch;
  }

  .day-cell {
    min-height: 80px;
    padding: 0.6rem;
  }
}
</style>
