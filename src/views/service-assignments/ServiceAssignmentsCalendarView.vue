<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'

import { getAssignmentsByScheduleNeedId, getMyMinistryAgenda } from '@/api/scheduleAssignments'
import { getScheduleNeedById } from '@/api/scheduleNeeds'
import ServiceAssignmentDetailsModal from '@/components/service-assignments/ServiceAssignmentDetailsModal.vue'
import { useAuthStore } from '@/stores/auth'

const authStore = useAuthStore()

const agendaItems = ref([])
const isLoadingAgenda = ref(false)
const isLoadingDetails = ref(false)
const feedback = ref(null)
const currentMonth = ref(startOfMonth(new Date()))
const selectedDate = ref('')
const selectedAgendaItem = ref(null)

const WEEKDAY_LABELS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sab']
const AGENDA_LOAD_ERROR_MESSAGES = {
  403: 'Voc\u00ea n\u00e3o tem permiss\u00e3o para visualizar esta agenda.',
  500:
    'N\u00e3o foi poss\u00edvel carregar sua agenda ministerial. Tente novamente ou contate um administrador.',
}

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

function getErrorMessage(error, fallbackMessage) {
  return error?.response?.data?.message || error?.message || fallbackMessage
}

function getAgendaLoadErrorMessage(error) {
  const status = Number(error?.response?.status)

  return (
    AGENDA_LOAD_ERROR_MESSAGES[status] ||
    getErrorMessage(error, 'Nao foi possivel carregar a agenda ministerial do periodo.')
  )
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
    FILLED: 'Preenchida',
    APPROVED: 'Aprovada',
    CONFIRMED: 'Confirmada',
    CANCELLED: 'Cancelada',
  }

  return labels[status] || status || 'Confirmada'
}

function getStatusClass(status) {
  const classes = {
    PENDING: 'is-pending',
    FILLED: 'is-approved',
    APPROVED: 'is-approved',
    CONFIRMED: 'is-approved',
    CANCELLED: 'is-cancelled',
  }

  return classes[status] || 'is-approved'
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

function firstArray(...candidates) {
  return candidates.find((candidate) => Array.isArray(candidate)) || []
}

function normalizeAssignedMember(entry) {
  const member =
    entry?.member || entry?.assignedMember || entry?.memberResponse || entry?.user || entry || null

  if (!member) {
    return null
  }

  const id = normalizeId(member?.id || member?.memberId || entry?.memberId || entry?.id)
  const fullName = String(
    member?.fullName || member?.memberName || member?.name || entry?.memberName || '',
  ).trim()
  const cpf = String(member?.cpf || entry?.cpf || '').trim()

  if (!id && !fullName) {
    return null
  }

  return {
    id,
    fullName: fullName || 'Membro sem nome informado',
    cpf,
  }
}

function extractAssignedMembers(entry) {
  const assignments = firstArray(
    entry?.assignments,
    entry?.assignedMembers,
    entry?.members,
    entry?.scaleMembers,
    entry?.scheduleNeed?.assignments,
    entry?.scheduleNeed?.assignedMembers,
  )

  const uniqueMembers = new Map()

  assignments.forEach((assignment) => {
    const member = normalizeAssignedMember(assignment)

    if (!member) {
      return
    }

    const key = member.id || member.fullName

    if (!uniqueMembers.has(key)) {
      uniqueMembers.set(key, member)
    }
  })

  return [...uniqueMembers.values()]
}

function resolveUserAssigned(entry, assignedMembers) {
  const explicitValueCandidates = [
    entry?.isUserAssigned,
    entry?.userAssigned,
    entry?.memberAssigned,
    entry?.assignedToMe,
    entry?.meAssigned,
    entry?.currentUserAssigned,
  ]

  const explicitValue = explicitValueCandidates.find((value) => typeof value === 'boolean')

  if (typeof explicitValue === 'boolean') {
    return explicitValue
  }

  const memberId = authStore.memberId

  if (!memberId) {
    return false
  }

  return assignedMembers.some((member) => member.id === memberId)
}

function buildDateTimeLabel(date, startTime, endTime) {
  if (!date) {
    return '-'
  }

  if (!startTime && !endTime) {
    return formatDate(date)
  }

  return `${formatDate(date)} • ${formatTime(startTime)}-${formatTime(endTime)}`
}

function normalizeAgendaItem(entry) {
  const scheduleNeed =
    entry?.scheduleNeed || entry?.need || entry?.scheduleNeedResponse || entry?.scheduleNeedDto || null
  const reservation =
    entry?.reservation || entry?.booking || entry?.reservationResponse || scheduleNeed?.reservation || null
  const ministry = entry?.ministry || scheduleNeed?.ministry || reservation?.ministry || null

  const scheduleNeedId = normalizeId(
    entry?.scheduleNeedId || scheduleNeed?.id || (scheduleNeed ? entry?.id : null),
  )
  const reservationId = normalizeId(
    entry?.reservationId || scheduleNeed?.reservationId || reservation?.id,
  )
  const ministryId = normalizeId(
    entry?.ministryId || scheduleNeed?.ministryId || ministry?.id || entry?.requestedMinistryId,
  )
  const roomName = String(
    entry?.roomName ||
      scheduleNeed?.roomName ||
      reservation?.roomName ||
      reservation?.room?.name ||
      entry?.room?.name ||
      '',
  ).trim()
  const ministryName = String(
    entry?.ministryName || scheduleNeed?.ministryName || ministry?.name || '',
  ).trim()
  const date = toDateOnly(
    entry?.date ||
      entry?.reservationDate ||
      scheduleNeed?.date ||
      scheduleNeed?.reservationDate ||
      reservation?.reservationDate ||
      reservation?.date,
  )
  const startTime =
    entry?.startTime ||
    scheduleNeed?.startTime ||
    reservation?.startTime ||
    entry?.fromTime ||
    ''
  const endTime =
    entry?.endTime ||
    scheduleNeed?.endTime ||
    reservation?.endTime ||
    entry?.toTime ||
    ''
  const status = entry?.status || scheduleNeed?.status || reservation?.status || 'CONFIRMED'
  const description = String(
    entry?.description ||
      entry?.reason ||
      entry?.notes ||
      scheduleNeed?.description ||
      scheduleNeed?.reason ||
      reservation?.description ||
      reservation?.reason ||
      reservation?.notes ||
      '',
  ).trim()
  const assignedMembers = extractAssignedMembers(entry)
  const isUserAssigned = resolveUserAssigned(entry, assignedMembers)

  return {
    ...entry,
    id: normalizeId(entry?.id) || scheduleNeedId || reservationId,
    scheduleNeedId,
    reservationId,
    reservationLabel: reservationId ? `Reserva #${reservationId}` : 'Reserva nao informada',
    ministryId,
    ministryName,
    ministryLabel:
      ministryName || (ministryId ? `Ministerio #${ministryId}` : 'Ministerio nao informado'),
    roomName,
    date,
    dateLabel: formatDate(date),
    startTime,
    endTime,
    dateTimeLabel: buildDateTimeLabel(date, startTime, endTime),
    status,
    description,
    assignedMembers,
    assignedMembersCount: assignedMembers.length,
    isUserAssigned,
    personalAssignmentLabel: isUserAssigned
      ? 'Voce esta escalado'
      : 'Escala ainda nao definida para voce',
    personalAssignmentClass: isUserAssigned ? 'is-assigned' : 'is-unassigned',
    rawEntry: entry,
  }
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

const monthTitle = computed(() => formatMonthYear(currentMonth.value))
const monthRange = computed(() => ({
  startDate: toDateOnly(currentMonth.value.toISOString()),
  endDate: toDateOnly(endOfMonth(currentMonth.value).toISOString()),
}))
const selectedDateLabel = computed(() => formatDate(selectedDate.value))

const monthlyAgendaItems = computed(() =>
  agendaItems.value
    .filter((item) => {
      if (!item.date) {
        return false
      }

      return item.date >= monthRange.value.startDate && item.date <= monthRange.value.endDate
    })
    .sort((left, right) => {
      if (left.date !== right.date) {
        return left.date.localeCompare(right.date)
      }

      return String(left.startTime || '').localeCompare(String(right.startTime || ''))
    }),
)

const agendaItemsByDate = computed(() => {
  const groupedItems = new Map()

  monthlyAgendaItems.value.forEach((item) => {
    const currentEntries = groupedItems.get(item.date) || []
    groupedItems.set(item.date, [...currentEntries, item])
  })

  return groupedItems
})

const selectedDayAgendaItems = computed(() => agendaItemsByDate.value.get(selectedDate.value)?.slice() || [])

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
    const itemsCount = agendaItemsByDate.value.get(isoDate)?.length || 0

    visibleDays.push({
      isoDate,
      dayNumber: currentDate.getDate(),
      isCurrentMonth:
        currentDate.getMonth() === currentMonth.value.getMonth() &&
        currentDate.getFullYear() === currentMonth.value.getFullYear(),
      isToday: isoDate === today,
      isSelected: isoDate === selectedDate.value,
      hasItems: itemsCount > 0,
      itemsCount,
    })
  }

  if (lastDayOfMonth.getDay() === 6) {
    return visibleDays.slice(0, 35)
  }

  return visibleDays
})

async function fetchAgenda() {
  isLoadingAgenda.value = true
  feedback.value = null

  try {
    const data = await getMyMinistryAgenda({
      startDate: monthRange.value.startDate,
      endDate: monthRange.value.endDate,
    })

    agendaItems.value = extractList(data).map(normalizeAgendaItem)
  } catch (error) {
    agendaItems.value = []
    setFeedback('error', getAgendaLoadErrorMessage(error))
  } finally {
    isLoadingAgenda.value = false
  }
}

function handleMonthChange(offset) {
  currentMonth.value = startOfMonth(addMonths(currentMonth.value, offset))
  syncSelectedDate()
}

function selectDate(isoDate) {
  selectedDate.value = isoDate
}

async function openAgendaItemDetails(item) {
  selectedAgendaItem.value = item

  if (!item?.scheduleNeedId) {
    return
  }

  isLoadingDetails.value = true

  try {
    const [detailsResult, assignmentsResult] = await Promise.allSettled([
      getScheduleNeedById(item.scheduleNeedId),
      getAssignmentsByScheduleNeedId(item.scheduleNeedId),
    ])

    const detailsData =
      detailsResult.status === 'fulfilled' && detailsResult.value ? detailsResult.value : item.rawEntry
    const assignmentsData =
      assignmentsResult.status === 'fulfilled' ? extractList(assignmentsResult.value) : item.assignedMembers

    selectedAgendaItem.value = normalizeAgendaItem({
      ...item.rawEntry,
      ...detailsData,
      scheduleNeed: detailsData,
      reservation: detailsData?.reservation || item.rawEntry?.reservation,
      ministry: detailsData?.ministry || item.rawEntry?.ministry,
      assignments: assignmentsData,
    })

    if (detailsResult.status === 'rejected' && assignmentsResult.status === 'rejected') {
      setFeedback(
        'error',
        getErrorMessage(
          detailsResult.reason || assignmentsResult.reason,
          'Nao foi possivel atualizar os detalhes do servico selecionado.',
        ),
      )
    }
  } finally {
    isLoadingDetails.value = false
  }
}

function closeAgendaItemDetails() {
  selectedAgendaItem.value = null
  isLoadingDetails.value = false
}

watch(currentMonth, () => {
  syncSelectedDate()
  fetchAgenda()
})

onMounted(() => {
  syncSelectedDate()
  fetchAgenda()
})

onBeforeUnmount(() => {
  window.clearTimeout(feedbackTimer)
})
</script>

<template>
  <section class="service-assignments-page">
    <header class="page-header">
      <div>
        <h1>Escalas de servico</h1>
        <p>
          Acompanhe a agenda ministerial dos ministerios em que voce participa e veja quem ja foi
          escalado em cada necessidade.
        </p>
      </div>
    </header>

    <p v-if="feedback" class="feedback-message" :class="feedback.type">
      {{ feedback.text }}
    </p>

    <section class="summary-card">
      <div class="summary-copy">
        <span class="section-label">Agenda ministerial</span>
        <strong>{{ monthTitle }}</strong>
        <p>
          O calendario destaca os dias com reservas e necessidades ligadas aos seus ministerios,
          mesmo quando sua escala pessoal ainda nao foi definida.
        </p>
      </div>

      <div class="summary-chips">
        <span class="summary-chip">{{ monthlyAgendaItems.length }} servico(s) no periodo</span>
        <span class="summary-chip">Data selecionada: {{ selectedDateLabel }}</span>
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

      <div v-if="isLoadingAgenda" class="calendar-state">
        Carregando agenda ministerial do periodo...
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
              'has-items': day.hasItems,
              'is-selected': day.isSelected,
              'is-today': day.isToday,
            }"
            @click="selectDate(day.isoDate)"
          >
            <span class="day-number">{{ day.dayNumber }}</span>
            <span v-if="day.hasItems" class="day-marker">
              {{ day.itemsCount }} servico(s)
            </span>
          </button>
        </div>

        <div v-if="!monthlyAgendaItems.length" class="calendar-state">
          Nenhuma necessidade de escala encontrada para os seus ministerios neste periodo.
        </div>
      </template>
    </section>

    <section class="day-assignments-card">
      <div class="day-assignments-header">
        <div>
          <span class="section-label">Servicos do dia</span>
          <strong>{{ selectedDateLabel }}</strong>
        </div>

        <span>{{ selectedDayAgendaItems.length }} registro(s)</span>
      </div>

      <div v-if="!selectedDayAgendaItems.length" class="calendar-state">
        Nenhum servico encontrado para a data selecionada.
      </div>

      <div v-else class="assignments-list">
        <article
          v-for="item in selectedDayAgendaItems"
          :key="item.id || `${item.scheduleNeedId}-${item.date}-${item.startTime}`"
          class="assignment-item"
          @click="openAgendaItemDetails(item)"
        >
          <div class="assignment-top">
            <strong class="assignment-time">
              {{ formatTime(item.startTime) }} - {{ formatTime(item.endTime) }}
            </strong>
            <span class="status-badge" :class="getStatusClass(item.status)">
              {{ getStatusLabel(item.status) }}
            </span>
          </div>

          <div class="assignment-grid">
            <div class="assignment-main">
              <span class="meta-label">Ambiente</span>
              <p>{{ item.roomName || 'Ambiente nao informado' }}</p>
            </div>

            <div class="assignment-main">
              <span class="meta-label">Ministerio</span>
              <p>{{ item.ministryName || 'Ministerio nao informado' }}</p>
            </div>

            <div class="assignment-main">
              <span class="meta-label">Data e horario</span>
              <p>{{ item.dateTimeLabel }}</p>
            </div>

            <div class="assignment-main">
              <span class="meta-label">Sua participacao</span>
              <p class="assignment-indicator" :class="item.personalAssignmentClass">
                {{ item.personalAssignmentLabel }}
              </p>
            </div>
          </div>
        </article>
      </div>
    </section>

    <ServiceAssignmentDetailsModal
      :is-open="Boolean(selectedAgendaItem)"
      :loading="isLoadingDetails"
      :agenda-item="selectedAgendaItem"
      :current-user-member-id="authStore.memberId"
      :get-status-label="getStatusLabel"
      :get-status-class="getStatusClass"
      @close="closeAgendaItemDetails"
    />
  </section>
</template>

<style scoped>
.service-assignments-page {
  display: grid;
  gap: 1rem;
}

.page-header,
.calendar-toolbar,
.day-assignments-header {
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
.summary-copy p,
.assignment-main p {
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

.feedback-message {
  margin: 0;
  padding: 0.95rem 1rem;
  border-radius: 1rem;
  font-weight: 600;
}

.feedback-message.error {
  background: rgba(181, 54, 44, 0.12);
  color: #9f2f29;
}

.summary-card,
.calendar-card,
.day-assignments-card {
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
.assignments-list {
  display: grid;
  gap: 0.85rem;
}

.summary-copy strong,
.calendar-toolbar strong,
.day-assignments-header strong {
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

.day-cell.has-items {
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

.assignment-item {
  display: grid;
  gap: 0.9rem;
  padding: 0.95rem 1rem;
  border: 1px solid rgba(77, 58, 44, 0.1);
  border-radius: 1rem;
  cursor: pointer;
  transition:
    border-color 0.2s ease,
    box-shadow 0.2s ease,
    transform 0.2s ease;
}

.assignment-item:hover {
  border-color: rgba(25, 95, 167, 0.18);
  box-shadow: 0 14px 30px rgba(24, 33, 52, 0.08);
  transform: translateY(-1px);
}

.assignment-top,
.assignment-main {
  display: grid;
  gap: 0.2rem;
}

.assignment-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
}

.assignment-grid {
  display: grid;
  gap: 0.9rem;
  grid-template-columns: repeat(2, minmax(0, 1fr));
}

.assignment-time {
  color: var(--color-ink);
  font-size: 1rem;
}

.assignment-indicator {
  width: fit-content;
  margin-top: 0.25rem;
  padding: 0.42rem 0.72rem;
  border-radius: 999px;
  font-size: 0.82rem;
  font-weight: 700;
}

.assignment-indicator.is-assigned {
  background: rgba(31, 145, 102, 0.12);
  color: #176f4e;
}

.assignment-indicator.is-unassigned {
  background: rgba(25, 95, 167, 0.08);
  color: #195fa7;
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

@media (max-width: 760px) {
  .page-header,
  .calendar-toolbar,
  .day-assignments-header,
  .summary-chips {
    flex-direction: column;
    align-items: stretch;
    grid-template-columns: 1fr;
  }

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

  .assignment-grid {
    grid-template-columns: 1fr;
  }
}
</style>
