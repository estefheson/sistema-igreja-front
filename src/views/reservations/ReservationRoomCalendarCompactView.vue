<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { RouterLink, useRoute } from 'vue-router'

import CreateRoomReservationRulesModal from '@/components/reservations/CreateRoomReservationRulesModal.vue'
import { getActiveMinistries, getMinistries } from '@/api/ministries'
import { getRoomById } from '@/api/rooms'
import { createReservation, getReservations } from '@/api/reservations'
import {
  getRoomInitials,
  getRoomPrimaryImageUrl,
  normalizeRoomCapacity,
} from '@/utils/roomPresentation'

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
const isRoomImageBroken = ref(false)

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
    description: String(roomData?.description || roomData?.details || roomData?.summary || '').trim(),
    capacity: normalizeRoomCapacity(roomData),
    imageUrl: getRoomPrimaryImageUrl(roomData),
    reservationRules: normalizeReservationRules(roomData?.reservationRules),
  }
}

function normalizeMinistry(ministry) {
  return {
    ...ministry,
    id: normalizeId(ministry?.id),
    name: String(ministry?.name || '').trim() || 'Ministério sem nome',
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
      ).trim() || 'Solicitante não informado',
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

function formatCapacity(value) {
  return value ? `${value} pessoas` : 'Capacidade não informada'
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
const selectedDateLabel = computed(() => formatDate(selectedDate.value))
const selectedDayKey = computed(() => getDayKeyFromDate(selectedDate.value))
const selectedDayReservationRule = computed(
  () => room.value?.reservationRules?.[selectedDayKey.value] || null,
)
const selectedDayAvailabilityText = computed(() => {
  if (!selectedDate.value) {
    return 'Selecione uma data para consultar os horários permitidos.'
  }

  if (!selectedDayReservationRule.value || !selectedDayReservationRule.value.enabled) {
    return 'O ambiente não está disponível para novas reservas no dia selecionado.'
  }

  if (!selectedDayReservationRule.value.startTime || !selectedDayReservationRule.value.endTime) {
    return 'A regra deste dia ainda não possui uma faixa de horário válida.'
  }

  return `Faixa permitida: ${selectedDayReservationRule.value.startTime} - ${selectedDayReservationRule.value.endTime}.`
})
const selectedDayStatusLabel = computed(() =>
  selectedDayReservationRule.value?.enabled ? 'Dia disponível' : 'Dia indisponível',
)
const selectedDayRangeLabel = computed(() => {
  if (!selectedDayReservationRule.value?.enabled) {
    return 'Faixa não disponível'
  }

  if (!selectedDayReservationRule.value.startTime || !selectedDayReservationRule.value.endTime) {
    return 'Faixa não configurada'
  }

  return `${selectedDayReservationRule.value.startTime} - ${selectedDayReservationRule.value.endTime}`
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
    setFeedback('error', 'Ambiente inválido para exibição.')
    return
  }

  isLoadingRoom.value = true

  try {
    const data = await getRoomById(roomId.value)
    room.value = normalizeRoom(data)
  } catch (error) {
    room.value = null
    setFeedback('error', getErrorMessage(error, 'Não foi possível carregar o ambiente.'))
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
          'Não foi possível carregar os ministérios.',
        ),
      )
    }
  } catch (error) {
    ministriesForUsage.value = []
    ministriesForDemand.value = []
    setFeedback('error', getErrorMessage(error, 'Não foi possível carregar os ministérios.'))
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
    setFeedback('error', getErrorMessage(error, 'Não foi possível carregar as reservas do ambiente.'))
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
    setFeedback('error', getErrorMessage(error, 'Não foi possível criar a reserva.'))
  } finally {
    isSavingReservation.value = false
  }
}

watch(
  () => route.params.id,
  () => {
    room.value = null
    reservations.value = []
    isRoomImageBroken.value = false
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
        <h1>Disponibilidade do ambiente</h1>
        <p>Selecione uma data para consultar horários e criar uma nova reserva.</p>
      </div>

      <RouterLink
        :to="{ name: 'reservation-room-details', params: { id: roomId } }"
        class="back-link"
      >
        Voltar ao ambiente
      </RouterLink>
    </header>

    <p v-if="feedback" class="feedback-message" :class="feedback.type">
      {{ feedback.text }}
    </p>

    <section class="room-summary-card">
      <div v-if="room?.imageUrl && !isRoomImageBroken" class="room-image-frame">
        <img
          :src="room.imageUrl"
          :alt="`Imagem do ambiente ${room?.name || ''}`"
          class="room-image"
          @error="isRoomImageBroken = true"
        />
      </div>

      <div v-else class="room-image-placeholder">
        <span>{{ getRoomInitials(room?.name || '') }}</span>
      </div>

      <div class="room-summary-copy">
        <span class="section-label">Ambiente</span>
        <strong>{{ room?.name || (isLoadingRoom ? 'Carregando...' : 'Ambiente não encontrado') }}</strong>
        <p>{{ room?.description || 'Sem descrição cadastrada.' }}</p>

        <div class="summary-chips">
          <span class="summary-chip is-status">{{ selectedDayStatusLabel }}</span>
          <span class="summary-chip">{{ formatCapacity(room?.capacity) }}</span>
          <span class="summary-chip">Data: {{ selectedDateLabel }}</span>
          <span class="summary-chip">Faixa: {{ selectedDayRangeLabel }}</span>
        </div>

        <div class="availability-card" :class="{ 'is-blocked': !selectedDayReservationRule?.enabled }">
          <strong>{{ selectedDayAvailabilityText }}</strong>
        </div>

        <div class="summary-actions">
          <button
            type="button"
            :disabled="!selectedDate || isLoadingMinistries"
            @click="openCreateReservationModal"
          >
            {{ isLoadingMinistries ? 'Carregando ministérios...' : 'Nova reserva' }}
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
          <span class="section-label">Reservas do dia</span>
          <strong>{{ selectedDateLabel }}</strong>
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
          <div class="reservation-top">
            <strong class="reservation-time">
              {{ formatTime(reservation.startTime) }} - {{ formatTime(reservation.endTime) }}
            </strong>
            <span class="status-badge" :class="getStatusClass(reservation.status)">
              {{ getStatusLabel(reservation.status) }}
            </span>
          </div>

          <div class="reservation-main">
            <span class="meta-label">Solicitante</span>
            <p>{{ reservation.requesterName }}</p>
          </div>

          <div class="reservation-meta">
            <span class="meta-label">Data</span>
            <p>{{ formatDate(reservation.reservationDate) }}</p>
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
  gap: 1rem;
}

.page-header,
.calendar-toolbar,
.day-reservations-header {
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
.room-summary-copy p,
.reservation-main p,
.reservation-meta p {
  margin: 0.45rem 0 0;
  color: var(--color-muted);
  line-height: 1.6;
}

.section-label,
.meta-label {
  color: var(--color-muted);
  font-size: 0.82rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

.back-link {
  padding: 0.82rem 1.15rem;
  border: 1px solid var(--color-border);
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.92);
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

.room-summary-card,
.calendar-card,
.day-reservations-card {
  display: grid;
  gap: 1rem;
  padding: 1.25rem;
  border: 1px solid var(--color-border);
  border-radius: 1.5rem;
  background: rgba(255, 255, 255, 0.94);
  box-shadow: 0 18px 38px rgba(24, 33, 52, 0.06);
}

.room-summary-card {
  grid-template-columns: minmax(220px, 300px) minmax(0, 1fr);
}

.room-image-frame,
.room-image-placeholder {
  min-height: 240px;
  border-radius: 1rem;
  overflow: hidden;
}

.room-image {
  width: 100%;
  height: 100%;
  display: block;
  object-fit: cover;
}

.room-image-placeholder {
  display: grid;
  place-items: center;
  background:
    linear-gradient(135deg, rgba(25, 95, 167, 0.14), rgba(25, 95, 167, 0.24)),
    linear-gradient(180deg, rgba(247, 249, 252, 0.96), rgba(233, 238, 245, 0.98));
}

.room-image-placeholder span {
  padding: 0.85rem 1rem;
  border: 1px solid rgba(255, 255, 255, 0.42);
  border-radius: 1rem;
  background: rgba(255, 255, 255, 0.16);
  color: #f8fbff;
  font-size: 1.35rem;
  font-weight: 800;
  letter-spacing: 0.08em;
}

.room-summary-copy {
  display: grid;
  align-content: start;
  gap: 0.85rem;
}

.room-summary-copy strong,
.calendar-toolbar strong,
.day-reservations-header strong {
  color: var(--color-ink);
  font-size: 1.08rem;
}

.summary-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 0.65rem;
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

.summary-chip.is-status {
  background: rgba(31, 145, 102, 0.12);
  color: #176f4e;
}

.availability-card {
  padding: 0.95rem 1rem;
  border: 1px solid rgba(77, 58, 44, 0.1);
  border-radius: 1rem;
  background: rgba(255, 255, 255, 0.88);
}

.availability-card.is-blocked {
  border-color: rgba(181, 54, 44, 0.18);
  background: rgba(255, 240, 238, 0.72);
}

.availability-card strong {
  color: var(--color-ink);
  font-size: 0.95rem;
  line-height: 1.5;
}

.summary-actions {
  display: grid;
  gap: 0.85rem;
  justify-items: start;
}

.legend {
  display: flex;
  flex-wrap: wrap;
  gap: 0.85rem;
}

.legend-item {
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  color: var(--color-muted);
  font-size: 0.9rem;
}

.legend-dot {
  width: 0.8rem;
  height: 0.8rem;
  border-radius: 999px;
  background: rgba(77, 58, 44, 0.12);
}

.legend-dot.has-reservation {
  background: rgba(25, 95, 167, 0.64);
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
  min-height: 88px;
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

.reservations-list {
  display: grid;
  gap: 0.85rem;
}

.reservation-item {
  display: grid;
  gap: 0.75rem;
  padding: 0.95rem 1rem;
  border: 1px solid rgba(77, 58, 44, 0.1);
  border-radius: 1rem;
}

.reservation-top,
.reservation-main,
.reservation-meta {
  display: grid;
  gap: 0.2rem;
}

.reservation-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
}

.reservation-main strong,
.reservation-meta p {
  color: var(--color-ink);
}

.reservation-time {
  color: var(--color-ink);
  font-size: 1rem;
}

.reservation-meta p {
  margin: 0;
}

.status-badge {
  display: inline-flex;
  align-items: center;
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
  cursor: not-allowed;
}

.secondary-button {
  border: 1px solid var(--color-border);
  background: rgba(255, 255, 255, 0.92);
  color: var(--color-ink);
}

@media (max-width: 920px) {
  .room-summary-card,
  .reservation-item {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 760px) {
  .page-header,
  .calendar-toolbar,
  .day-reservations-header {
    flex-direction: column;
    align-items: stretch;
  }

  .back-link,
  .summary-actions > button,
  .calendar-toolbar > button {
    width: 100%;
    text-align: center;
  }

  .weekday-row span {
    font-size: 0.72rem;
  }

  .day-cell {
    min-height: 74px;
    padding: 0.55rem;
  }
}
</style>
