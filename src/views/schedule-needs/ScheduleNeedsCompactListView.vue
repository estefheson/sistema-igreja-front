<script setup>
import { computed, onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import ScheduleNeedDetailsModal from '@/components/schedule-needs/ScheduleNeedDetailsModal.vue'
import { getAssignmentsByScheduleNeedId } from '@/api/scheduleAssignments'
import {
  getReservationScheduleNeeds,
  getScheduleNeedById,
  getScheduleNeeds,
} from '@/api/scheduleNeeds'

const route = useRoute()
const router = useRouter()

const scheduleNeeds = ref([])
const isLoading = ref(false)
const isLoadingDetails = ref(false)
const feedback = ref(null)
const activeActionMenuId = ref(null)
const areExtraFiltersOpen = ref(false)
const selectedScheduleNeed = ref(null)
const selectedAssignments = ref([])

const filters = reactive({
  status: '',
  date: '',
})

let feedbackTimer

function normalizeId(value) {
  const normalizedId = Number(value)
  return Number.isFinite(normalizedId) && normalizedId > 0 ? normalizedId : null
}

function normalizeScheduleNeed(scheduleNeed) {
  const reservationId = normalizeId(
    scheduleNeed?.reservationId || scheduleNeed?.reservation?.id || scheduleNeed?.bookingId,
  )
  const ministryId = normalizeId(
    scheduleNeed?.ministryId || scheduleNeed?.ministry?.id || scheduleNeed?.requestedMinistryId,
  )
  const roomName = String(
    scheduleNeed?.roomName ||
      scheduleNeed?.reservation?.roomName ||
      scheduleNeed?.reservation?.room?.name ||
      scheduleNeed?.room?.name ||
      '',
  ).trim()
  const ministryName = String(
    scheduleNeed?.ministryName || scheduleNeed?.ministry?.name || '',
  ).trim()

  return {
    ...scheduleNeed,
    id: normalizeId(scheduleNeed?.id),
    reservationId,
    ministryId,
    reservationLabel: reservationId ? `Reserva #${reservationId}` : 'Reserva não informada',
    ministryLabel: ministryName || (ministryId ? `Ministério #${ministryId}` : 'Ministério não informado'),
    roomName,
    date: String(scheduleNeed?.date || scheduleNeed?.reservationDate || '').slice(0, 10),
    startTime: scheduleNeed?.startTime || scheduleNeed?.fromTime || '',
    endTime: scheduleNeed?.endTime || scheduleNeed?.toTime || '',
    status: scheduleNeed?.status || 'PENDING',
  }
}

function normalizeAssignment(assignment) {
  const member =
    assignment?.member || assignment?.assignedMember || assignment?.memberResponse || assignment || null

  return {
    ...assignment,
    member,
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

function buildFilters() {
  const params = {}

  if (filters.status) {
    params.status = filters.status
  }

  if (filters.date) {
    params.date = filters.date
  }

  return params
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
    FILLED: 'Preenchida',
  }

  return labels[status] || status || '-'
}

function getStatusClass(status) {
  const classes = {
    PENDING: 'is-pending',
    FILLED: 'is-filled',
  }

  return classes[status] || 'is-pending'
}

async function fetchScheduleNeeds() {
  isLoading.value = true
  activeActionMenuId.value = null

  try {
    const reservationId = route.query.reservationId ? Number(route.query.reservationId) : null
    const data = reservationId
      ? await getReservationScheduleNeeds(reservationId, buildFilters())
      : await getScheduleNeeds(buildFilters())

    scheduleNeeds.value = Array.isArray(data) ? data.map(normalizeScheduleNeed) : []
  } catch (error) {
    setFeedback('error', getErrorMessage(error, 'Não foi possível carregar as necessidades de escala.'))
  } finally {
    isLoading.value = false
  }
}

async function openDetailsModal(scheduleNeed) {
  activeActionMenuId.value = null
  selectedScheduleNeed.value = scheduleNeed
  selectedAssignments.value = []
  isLoadingDetails.value = true

  try {
    const [detailsData, assignmentsData] = await Promise.all([
      getScheduleNeedById(scheduleNeed.id),
      getAssignmentsByScheduleNeedId(scheduleNeed.id),
    ])

    selectedScheduleNeed.value = normalizeScheduleNeed(detailsData)
    selectedAssignments.value = Array.isArray(assignmentsData)
      ? assignmentsData.map(normalizeAssignment)
      : []
  } catch (error) {
    setFeedback(
      'error',
      getErrorMessage(error, 'Não foi possível carregar os detalhes da necessidade.'),
    )
  } finally {
    isLoadingDetails.value = false
  }
}

function closeDetailsModal() {
  selectedScheduleNeed.value = null
  selectedAssignments.value = []
}

async function handleSearch() {
  await fetchScheduleNeeds()
}

async function handleClearFilters() {
  filters.status = ''
  filters.date = ''
  areExtraFiltersOpen.value = false
  await fetchScheduleNeeds()
}

async function navigateToAssembly(scheduleNeed) {
  activeActionMenuId.value = null

  await router.push({
    name: 'schedule-assignments',
    params: {
      id: String(scheduleNeed.id),
    },
  })
}

function toggleActionMenu(scheduleNeedId) {
  activeActionMenuId.value = activeActionMenuId.value === scheduleNeedId ? null : scheduleNeedId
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

onMounted(async () => {
  filters.status = typeof route.query.status === 'string' ? route.query.status : ''
  filters.date = typeof route.query.date === 'string' ? route.query.date : ''

  await fetchScheduleNeeds()
  window.addEventListener('click', closeActionMenuOnOutsideClick)
})

onBeforeUnmount(() => {
  window.clearTimeout(feedbackTimer)
  window.removeEventListener('click', closeActionMenuOnOutsideClick)
})

const scheduleNeedsList = computed(() =>
  scheduleNeeds.value.map((scheduleNeed) => ({
    ...scheduleNeed,
    dateTimeLabel: `${formatDate(scheduleNeed.date)} • ${formatTime(scheduleNeed.startTime)}–${formatTime(scheduleNeed.endTime)}`,
  })),
)

const hasExtraFiltersApplied = computed(() => Boolean(filters.date))
const resultsLabel = computed(() => `Necessidades (${scheduleNeeds.value.length})`)
</script>

<template>
  <section class="schedule-needs-page">
    <p v-if="feedback" class="feedback-message" :class="feedback.type">
      {{ feedback.text }}
    </p>

    <section class="filters-card">
      <form class="filters-form" @submit.prevent="handleSearch">
        <div class="primary-filter-row">
          <label class="field field-primary">
            <span>Status</span>
            <select v-model="filters.status">
              <option value="">Todos</option>
              <option value="PENDING">Pendente</option>
              <option value="FILLED">Preenchida</option>
            </select>
          </label>

          <button type="submit" class="secondary-button primary-search-button">Buscar</button>
        </div>

        <div class="filters-toolbar">
          <button
            type="button"
            class="filter-toggle-button"
            :class="{ 'is-active': areExtraFiltersOpen || hasExtraFiltersApplied }"
            @click="areExtraFiltersOpen = !areExtraFiltersOpen"
          >
            {{ areExtraFiltersOpen ? 'Menos filtros' : 'Mais filtros' }}
          </button>

          <div class="filter-actions">
            <button type="submit" class="secondary-button desktop-search-button">Buscar</button>
            <button
              v-if="areExtraFiltersOpen || hasExtraFiltersApplied"
              type="button"
              class="secondary-button"
              @click="handleClearFilters"
            >
              Limpar
            </button>
          </div>
        </div>

        <div v-if="areExtraFiltersOpen" class="extra-filters">
          <label class="field">
            <span>Data</span>
            <input v-model="filters.date" type="date" />
          </label>
        </div>
      </form>
    </section>

    <section class="results-card">
      <div class="results-toolbar">
        <strong>{{ resultsLabel }}</strong>
      </div>

      <div v-if="isLoading" class="empty-state">
        <strong>Carregando necessidades de escala...</strong>
        <p>Estamos buscando os registros atualizados da base.</p>
      </div>

      <div v-else-if="!scheduleNeeds.length" class="empty-state">
        <strong>Nenhuma necessidade encontrada</strong>
        <p>Ajuste os filtros ou aguarde novas necessidades geradas pelas reservas.</p>
      </div>

      <template v-else>
        <div class="schedule-needs-mobile-list">
          <article v-for="scheduleNeed in scheduleNeedsList" :key="scheduleNeed.id" class="need-card">
            <div class="need-card-header">
              <div class="need-card-main">
                <strong>{{ scheduleNeed.reservationLabel }}</strong>
                <p>{{ scheduleNeed.ministryLabel }}</p>
              </div>

              <div class="mobile-actions">
                <button
                  type="button"
                  class="icon-action-button"
                  :aria-expanded="activeActionMenuId === scheduleNeed.id ? 'true' : 'false'"
                  @click.stop="toggleActionMenu(scheduleNeed.id)"
                >
                  &#8942;
                </button>

                <div v-if="activeActionMenuId === scheduleNeed.id" class="action-menu">
                  <button
                    type="button"
                    class="action-menu-item"
                    @click="openDetailsModal(scheduleNeed)"
                  >
                    Detalhes
                  </button>

                  <button
                    type="button"
                    class="action-menu-item"
                    @click="navigateToAssembly(scheduleNeed)"
                  >
                    Montar escala
                  </button>
                </div>
              </div>
            </div>

            <div class="need-card-body">
              <p>{{ scheduleNeed.dateTimeLabel }}</p>
              <span class="status-badge" :class="getStatusClass(scheduleNeed.status)">
                {{ getStatusLabel(scheduleNeed.status) }}
              </span>
            </div>
          </article>
        </div>

        <div class="schedule-needs-desktop-table">
          <table>
            <thead>
              <tr>
                <th>Reserva</th>
                <th>Ministério</th>
                <th>Data e horário</th>
                <th>Status</th>
                <th>Ações</th>
              </tr>
            </thead>

            <tbody>
              <tr v-for="scheduleNeed in scheduleNeedsList" :key="scheduleNeed.id">
                <td>{{ scheduleNeed.reservationLabel }}</td>
                <td>{{ scheduleNeed.ministryLabel }}</td>
                <td>{{ scheduleNeed.dateTimeLabel }}</td>
                <td>
                  <span class="status-badge" :class="getStatusClass(scheduleNeed.status)">
                    {{ getStatusLabel(scheduleNeed.status) }}
                  </span>
                </td>
                <td>
                  <div class="actions-cell">
                    <button
                      type="button"
                      class="secondary-button"
                      @click="openDetailsModal(scheduleNeed)"
                    >
                      Detalhes
                    </button>

                    <button
                      type="button"
                      class="secondary-button"
                      @click="navigateToAssembly(scheduleNeed)"
                    >
                      Montar escala
                    </button>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </template>
    </section>

    <ScheduleNeedDetailsModal
      :is-open="Boolean(selectedScheduleNeed)"
      :loading="isLoadingDetails"
      :schedule-need="selectedScheduleNeed"
      :assignments="selectedAssignments"
      :get-status-label="getStatusLabel"
      @close="closeDetailsModal"
    />
  </section>
</template>

<style scoped>
.schedule-needs-page {
  display: grid;
  gap: 1rem;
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

.filters-card,
.results-card {
  display: grid;
  gap: 1rem;
  padding: 1.25rem;
  border: 1px solid var(--color-border);
  border-radius: 1.5rem;
  background: rgba(255, 255, 255, 0.94);
  box-shadow: 0 18px 38px rgba(24, 33, 52, 0.06);
}

.filters-form,
.extra-filters,
.schedule-needs-mobile-list {
  display: grid;
  gap: 1rem;
}

.primary-filter-row,
.filters-toolbar,
.results-toolbar,
.need-card-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
}

.field {
  display: grid;
  gap: 0.45rem;
}

.field-primary {
  flex: 1;
}

.field span {
  color: var(--color-ink);
  font-size: 0.94rem;
  font-weight: 600;
}

input,
select {
  width: 100%;
  padding: 0.9rem 1rem;
  border: 1px solid var(--color-border);
  border-radius: 0.95rem;
  background: rgba(255, 255, 255, 0.9);
  color: var(--color-ink);
  font: inherit;
}

input:focus,
select:focus {
  outline: none;
  border-color: var(--color-accent);
  box-shadow: 0 0 0 4px rgba(25, 95, 167, 0.12);
}

.filter-toggle-button {
  padding: 0;
  border: none;
  background: transparent;
  color: var(--color-accent);
  font: inherit;
  font-weight: 700;
  cursor: pointer;
}

.filter-toggle-button.is-active {
  color: var(--color-ink);
}

.filter-actions,
.actions-cell {
  display: flex;
  gap: 0.75rem;
}

.desktop-search-button {
  display: none;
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

.need-card {
  display: grid;
  gap: 0.75rem;
  padding: 0.95rem 1rem;
  border: 1px solid rgba(30, 63, 107, 0.1);
  border-radius: 1rem;
  background: rgba(255, 255, 255, 0.96);
}

.need-card-main {
  display: grid;
  gap: 0.3rem;
}

.need-card-main strong {
  color: var(--color-ink);
  font-size: 1rem;
  line-height: 1.3;
}

.need-card-main p,
.need-card-body p {
  margin: 0;
  color: var(--color-muted);
  font-size: 0.92rem;
  line-height: 1.5;
}

.need-card-body {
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

.schedule-needs-desktop-table {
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

.status-badge.is-filled {
  background: rgba(31, 145, 102, 0.12);
  color: #176f4e;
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
  .primary-filter-row,
  .filters-toolbar {
    flex-direction: column;
    align-items: stretch;
  }

  .filter-actions {
    width: 100%;
  }

  .filter-actions > .secondary-button {
    flex: 1;
  }

  .primary-search-button {
    width: 100%;
  }
}

@media (min-width: 961px) {
  .schedule-needs-mobile-list {
    display: none;
  }

  .schedule-needs-desktop-table {
    display: block;
  }

  .desktop-search-button {
    display: inline-flex;
  }

  .primary-search-button {
    display: none;
  }
}
</style>
