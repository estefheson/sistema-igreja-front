<script setup>
import { onMounted, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'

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
const selectedScheduleNeed = ref(null)

const filters = reactive({
  status: '',
  date: '',
})

let feedbackTimer

function normalizeScheduleNeed(scheduleNeed) {
  return {
    ...scheduleNeed,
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

  try {
    const reservationId = route.query.reservationId ? Number(route.query.reservationId) : null
    const data = reservationId
      ? await getReservationScheduleNeeds(reservationId, buildFilters())
      : await getScheduleNeeds(buildFilters())

    scheduleNeeds.value = Array.isArray(data) ? data.map(normalizeScheduleNeed) : []
  } catch (error) {
    setFeedback('error', getErrorMessage(error, 'Nao foi possivel carregar as necessidades de escala.'))
  } finally {
    isLoading.value = false
  }
}

async function loadScheduleNeedDetails(id) {
  isLoadingDetails.value = true

  try {
    const data = await getScheduleNeedById(id)
    selectedScheduleNeed.value = normalizeScheduleNeed(data)
  } catch (error) {
    setFeedback(
      'error',
      getErrorMessage(error, 'Nao foi possivel carregar os detalhes da necessidade.'),
    )
  } finally {
    isLoadingDetails.value = false
  }
}

async function handleSearch() {
  await fetchScheduleNeeds()

  if (route.query.needId) {
    await loadScheduleNeedDetails(Number(route.query.needId))
  }
}

async function handleClearFilters() {
  filters.status = ''
  filters.date = ''

  await fetchScheduleNeeds()
}

async function toggleDetails(scheduleNeed) {
  if (selectedScheduleNeed.value?.id === scheduleNeed.id) {
    selectedScheduleNeed.value = null
    await router.replace({
      name: 'schedule-needs',
      query: route.query.reservationId ? { reservationId: route.query.reservationId } : {},
    })
    return
  }

  await loadScheduleNeedDetails(scheduleNeed.id)

  await router.replace({
    name: 'schedule-needs',
    query: {
      ...buildFilters(),
      ...(route.query.reservationId ? { reservationId: route.query.reservationId } : {}),
      needId: String(scheduleNeed.id),
    },
  })
}

async function navigateToAssembly(scheduleNeed) {
  await router.push({
    name: 'schedule-assignments',
    params: {
      id: String(scheduleNeed.id),
    },
  })
}

watch(
  () => route.query,
  async (query) => {
    const nextStatus = typeof query.status === 'string' ? query.status : ''
    const nextDate = typeof query.date === 'string' ? query.date : ''

    if (filters.status !== nextStatus) {
      filters.status = nextStatus
    }

    if (filters.date !== nextDate) {
      filters.date = nextDate
    }

    if (query.needId) {
      await loadScheduleNeedDetails(Number(query.needId))
    } else {
      selectedScheduleNeed.value = null
    }
  },
  { immediate: false },
)

onMounted(async () => {
  filters.status = typeof route.query.status === 'string' ? route.query.status : ''
  filters.date = typeof route.query.date === 'string' ? route.query.date : ''

  await fetchScheduleNeeds()

  if (route.query.needId) {
    await loadScheduleNeedDetails(Number(route.query.needId))
  }
})
</script>

<template>
  <section class="schedule-needs-page">
    <header class="page-header">
      <div>
        <p class="eyebrow">Modulo real</p>
        <h1>Necessidades de escala</h1>
        <p class="description">
          Consulte necessidades geradas pelas reservas, filtre por status ou data e avance para a
          montagem de escala a partir da necessidade selecionada.
        </p>
      </div>
    </header>

    <p v-if="feedback" class="feedback-message" :class="feedback.type">
      {{ feedback.text }}
    </p>

    <section class="filters-card">
      <form class="filters-form" @submit.prevent="handleSearch">
        <label class="field">
          <span>Status</span>
          <select v-model="filters.status">
            <option value="">Todos</option>
            <option value="PENDING">Pendente</option>
            <option value="FILLED">Preenchida</option>
          </select>
        </label>

        <label class="field">
          <span>Data</span>
          <input v-model="filters.date" type="date" />
        </label>

        <div class="filter-actions">
          <button type="submit" class="secondary-button">Buscar</button>
          <button type="button" class="secondary-button" @click="handleClearFilters">Limpar</button>
        </div>
      </form>
    </section>

    <section class="table-card">
      <div class="table-toolbar">
        <strong>Lista de necessidades</strong>
        <span>{{ scheduleNeeds.length }} registro(s)</span>
      </div>

      <div v-if="isLoading" class="table-state">Carregando necessidades de escala...</div>

      <div v-else-if="!scheduleNeeds.length" class="table-state">
        Nenhuma necessidade encontrada para exibir.
      </div>

      <div v-else class="table-wrapper">
        <table>
          <thead>
            <tr>
              <th>ID</th>
              <th>Reserva</th>
              <th>Ministerio</th>
              <th>Data</th>
              <th>Inicio</th>
              <th>Fim</th>
              <th>Status</th>
              <th>Acoes</th>
            </tr>
          </thead>

          <tbody>
            <tr v-for="scheduleNeed in scheduleNeeds" :key="scheduleNeed.id">
              <td>{{ scheduleNeed.id }}</td>
              <td>{{ scheduleNeed.reservationId }}</td>
              <td>{{ scheduleNeed.ministryId }}</td>
              <td>{{ formatDate(scheduleNeed.date) }}</td>
              <td>{{ formatTime(scheduleNeed.startTime) }}</td>
              <td>{{ formatTime(scheduleNeed.endTime) }}</td>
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
                    @click="toggleDetails(scheduleNeed)"
                  >
                    {{ selectedScheduleNeed?.id === scheduleNeed.id ? 'Ocultar' : 'Detalhes' }}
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
    </section>

    <section v-if="selectedScheduleNeed" class="details-card">
      <div class="details-header">
        <strong>Detalhes da necessidade #{{ selectedScheduleNeed.id }}</strong>
      </div>

      <div v-if="isLoadingDetails" class="table-state">Carregando detalhes...</div>

      <div v-else class="details-grid">
        <article class="detail-item">
          <span class="detail-label">Reserva</span>
          <p>#{{ selectedScheduleNeed.reservationId }}</p>
        </article>

        <article class="detail-item">
          <span class="detail-label">Ministerio</span>
          <p>#{{ selectedScheduleNeed.ministryId }}</p>
        </article>

        <article class="detail-item">
          <span class="detail-label">Data e horario</span>
          <p>
            {{ formatDate(selectedScheduleNeed.date) }} de
            {{ formatTime(selectedScheduleNeed.startTime) }} ate
            {{ formatTime(selectedScheduleNeed.endTime) }}
          </p>
        </article>

        <article class="detail-item">
          <span class="detail-label">Status</span>
          <p>{{ getStatusLabel(selectedScheduleNeed.status) }}</p>
        </article>
      </div>
    </section>
  </section>
</template>

<style scoped>
.schedule-needs-page {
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
  max-width: 52rem;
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

.feedback-message.error {
  background: rgba(181, 54, 44, 0.12);
  color: #9f2f29;
}

.filters-card,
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

.filters-form {
  display: grid;
  gap: 1rem;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) auto;
  align-items: end;
}

.field {
  display: grid;
  gap: 0.45rem;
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
  box-shadow: 0 0 0 4px rgba(184, 103, 60, 0.12);
}

.filter-actions,
.actions-cell {
  display: flex;
  flex-wrap: wrap;
  gap: 0.75rem;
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

.status-badge.is-filled {
  background: rgba(31, 145, 102, 0.12);
  color: #176f4e;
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
  .filters-form,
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

  th,
  td {
    min-width: 120px;
  }
}
</style>
