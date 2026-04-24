<script setup>
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import {
  createScheduleAssignment,
  deleteScheduleAssignment,
  getAssignmentsByScheduleNeedId,
  getMinistryMembers,
  getScheduleNeedById,
} from '@/api/scheduleAssignments'

const route = useRoute()
const router = useRouter()

const scheduleNeed = ref(null)
const assignments = ref([])
const members = ref([])
const selectedMemberId = ref('')
const isLoading = ref(false)
const isRefreshingAssignments = ref(false)
const isAssigning = ref(false)
const removingMemberId = ref(null)
const feedback = ref(null)

let feedbackTimer

const membersById = computed(
  () => new Map(members.value.map((member) => [Number(member.id), normalizeMember(member)])),
)

const assignedEntries = computed(() =>
  assignments.value
    .map((assignment, index) => {
      const assignmentMember =
        assignment?.member || assignment?.assignedMember || assignment?.memberResponse || null
      const memberId = Number(
        assignmentMember?.id ||
          assignmentMember?.memberId ||
          assignment?.memberId ||
          assignment?.assignedMemberId,
      )
      const knownMember = membersById.value.get(memberId)

      if (!assignmentMember && !knownMember) {
        return null
      }

      return {
        key: assignment?.id || memberId || index,
        assignment,
        member: normalizeMember({
          ...knownMember,
          ...assignmentMember,
          id: assignmentMember?.id || assignmentMember?.memberId || knownMember?.id || memberId,
        }),
      }
    })
    .filter(Boolean),
)

const assignedMemberIds = computed(() => new Set(assignedEntries.value.map((entry) => entry.member.id)))

const availableMemberIds = computed(() => new Set(availableMembers.value.map((member) => member.id)))

const availableMembers = computed(() =>
  members.value.filter((member) => !assignedMemberIds.value.has(member.id)),
)

const isFilled = computed(() => scheduleNeed.value?.status === 'FILLED')
const hasMinistryMembers = computed(() => members.value.length > 0)

function normalizeMember(member) {
  return {
    ...member,
    id: Number(member?.id ?? member?.memberId),
    fullName: member?.fullName || member?.memberName || '',
    active: Boolean(member?.active),
    leader: Boolean(member?.leader),
  }
}

function extractMembers(data) {
  if (Array.isArray(data)) {
    return data
  }

  if (Array.isArray(data?.content)) {
    return data.content
  }

  return []
}

function extractAssignments(data) {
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

function resetPageState() {
  scheduleNeed.value = null
  assignments.value = []
  members.value = []
  selectedMemberId.value = ''
}

function syncSelectedMember() {
  if (!selectedMemberId.value) {
    return
  }

  if (!availableMemberIds.value.has(Number(selectedMemberId.value))) {
    selectedMemberId.value = ''
  }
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

function formatCpf(value) {
  const digits = String(value || '').replace(/\D/g, '')

  if (digits.length !== 11) {
    return value || '-'
  }

  return digits.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4')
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

async function loadAssignments(scheduleNeedId = scheduleNeed.value?.id) {
  if (!scheduleNeedId) {
    assignments.value = []
    syncSelectedMember()
    return
  }

  isRefreshingAssignments.value = true

  try {
    const data = await getAssignmentsByScheduleNeedId(scheduleNeedId)
    assignments.value = extractAssignments(data)
  } finally {
    isRefreshingAssignments.value = false
  }

  syncSelectedMember()
}

async function loadMinistryMembers(ministryId) {
  if (!ministryId) {
    members.value = []
    syncSelectedMember()
    return
  }

  const data = await getMinistryMembers(ministryId)
  members.value = extractMembers(data).map(normalizeMember)
  syncSelectedMember()
}

async function loadPage(id) {
  const scheduleNeedId = Number(id)

  if (!scheduleNeedId) {
    resetPageState()
    setFeedback('error', 'Necessidade de escala invalida.')
    return
  }

  isLoading.value = true

  try {
    const scheduleNeedData = await getScheduleNeedById(scheduleNeedId)
    const [assignmentsData] = await Promise.all([
      getAssignmentsByScheduleNeedId(scheduleNeedId),
      loadMinistryMembers(scheduleNeedData?.ministryId),
    ])

    scheduleNeed.value = scheduleNeedData
    assignments.value = extractAssignments(assignmentsData)
    syncSelectedMember()
  } catch (error) {
    resetPageState()
    setFeedback('error', getErrorMessage(error, 'Nao foi possivel carregar a montagem de escala.'))
  } finally {
    isLoading.value = false
  }
}

async function refreshScheduleNeedState() {
  if (!scheduleNeed.value) {
    return
  }

  try {
    const scheduleNeedData = await getScheduleNeedById(scheduleNeed.value.id)

    await Promise.all([
      loadAssignments(scheduleNeed.value.id),
      loadMinistryMembers(scheduleNeedData?.ministryId),
    ])

    scheduleNeed.value = scheduleNeedData
  } catch (error) {
    setFeedback(
      'error',
      getErrorMessage(error, 'Nao foi possivel atualizar os dados da necessidade.'),
    )
  }
}

async function handleAssign() {
  if (!scheduleNeed.value || !selectedMemberId.value) {
    setFeedback('error', 'Selecione um membro para montar a escala.')
    return
  }

  if (!availableMemberIds.value.has(Number(selectedMemberId.value))) {
    selectedMemberId.value = ''
    setFeedback('error', 'Selecione apenas membros vinculados ao ministerio desta necessidade.')
    return
  }

  isAssigning.value = true

  try {
    await createScheduleAssignment(scheduleNeed.value.id, Number(selectedMemberId.value))
    selectedMemberId.value = ''
    setFeedback('success', 'Membro escalado com sucesso.')
    await refreshScheduleNeedState()
  } catch (error) {
    setFeedback('error', getErrorMessage(error, 'Nao foi possivel escalar o membro.'))
  } finally {
    isAssigning.value = false
  }
}

async function handleRemove(member) {
  if (!scheduleNeed.value) {
    return
  }

  removingMemberId.value = member.id

  try {
    await deleteScheduleAssignment(scheduleNeed.value.id, member.id)
    setFeedback('success', 'Membro removido da escala com sucesso.')
    await refreshScheduleNeedState()
  } catch (error) {
    setFeedback('error', getErrorMessage(error, 'Nao foi possivel remover o membro da escala.'))
  } finally {
    removingMemberId.value = null
  }
}

function selectMember(memberId) {
  if (!availableMemberIds.value.has(Number(memberId))) {
    return
  }

  selectedMemberId.value = String(memberId)
}

function goBack() {
  router.push({ name: 'schedule-needs' })
}

watch(
  () => route.params.id,
  (nextId) => {
    loadPage(nextId)
  },
  { immediate: true },
)

onBeforeUnmount(() => {
  window.clearTimeout(feedbackTimer)
})
</script>

<template>
  <section class="schedule-assignment-page">
    <header class="page-header">
      <div>
        <p class="eyebrow">Montagem de escala</p>
        <h1>Atribuicoes da necessidade</h1>
        <p class="description">
          Adicione ou remova membros da necessidade selecionada usando os endpoints reais do backend.
        </p>
      </div>

      <button type="button" class="secondary-button" @click="goBack">Voltar</button>
    </header>

    <p v-if="feedback" class="feedback-message" :class="feedback.type">
      {{ feedback.text }}
    </p>

    <section v-if="isLoading" class="card">
      <div class="table-state">Carregando necessidade e membros do ministerio...</div>
    </section>

    <template v-else-if="scheduleNeed">
      <section class="summary-card card">
        <div class="summary-header">
          <div>
            <strong>Necessidade #{{ scheduleNeed.id }}</strong>
            <p>Reserva #{{ scheduleNeed.reservationId }} e ministerio #{{ scheduleNeed.ministryId }}</p>
          </div>

          <span class="status-badge" :class="getStatusClass(scheduleNeed.status)">
            {{ getStatusLabel(scheduleNeed.status) }}
          </span>
        </div>

        <div v-if="isFilled" class="filled-banner">
          Esta necessidade esta marcada como preenchida. Voce ainda pode remover atribuicoes para
          ela voltar a pendente.
        </div>

        <div class="summary-grid">
          <article class="detail-item">
            <span class="detail-label">Reserva</span>
            <p>#{{ scheduleNeed.reservationId }}</p>
          </article>

          <article class="detail-item">
            <span class="detail-label">Ministerio</span>
            <p>#{{ scheduleNeed.ministryId }}</p>
          </article>

          <article class="detail-item">
            <span class="detail-label">Data</span>
            <p>{{ formatDate(scheduleNeed.date) }}</p>
          </article>

          <article class="detail-item">
            <span class="detail-label">Horario</span>
            <p>{{ formatTime(scheduleNeed.startTime) }} - {{ formatTime(scheduleNeed.endTime) }}</p>
          </article>
        </div>
      </section>

      <section class="card">
        <div class="section-header">
          <strong>Escalar membro</strong>
          <span>{{ availableMembers.length }} dispon&#237;vel(is)</span>
        </div>

        <div v-if="!hasMinistryMembers" class="table-state">
          Nenhum membro vinculado a este minist&#233;rio.
        </div>

        <form class="assignment-form" @submit.prevent="handleAssign">
          <label class="field member-select-field">
            <span>Membro</span>
            <select
              v-model="selectedMemberId"
              :disabled="!availableMembers.length || !hasMinistryMembers || isAssigning || isFilled"
            >
              <option value="">Selecione um membro</option>
              <option v-for="member in availableMembers" :key="member.id" :value="String(member.id)">
                #{{ member.id }} - {{ member.fullName || 'Sem nome' }} - {{ formatCpf(member.cpf) }}
              </option>
            </select>
          </label>

          <button
            type="submit"
            :disabled="
              !selectedMemberId ||
              !hasMinistryMembers ||
              isAssigning ||
              isFilled ||
              isRefreshingAssignments
            "
          >
            {{ isAssigning ? 'Escalando...' : 'Escalar membro' }}
          </button>
        </form>
      </section>

      <section class="card">
        <div class="section-header">
          <strong>Membros escalados</strong>
          <span>{{ assignedEntries.length }} vinculo(s)</span>
        </div>

        <div v-if="isRefreshingAssignments" class="table-state">Atualizando atribuicoes...</div>

        <div v-else-if="!assignedEntries.length" class="table-state">
          Nenhum membro escalado para esta necessidade.
        </div>

        <div v-else class="table-wrapper">
          <table>
            <thead>
              <tr>
                <th>ID</th>
                <th>Nome</th>
                <th>CPF</th>
                <th>Active</th>
                <th>Acoes</th>
              </tr>
            </thead>

            <tbody>
              <tr v-for="entry in assignedEntries" :key="entry.key">
                <td>{{ entry.member.id }}</td>
                <td>{{ entry.member.fullName || '-' }}</td>
                <td>{{ formatCpf(entry.member.cpf) }}</td>
                <td>
                  <span
                    class="status-badge"
                    :class="entry.member.active ? 'is-active' : 'is-inactive'"
                  >
                    {{ entry.member.active ? 'Ativo' : 'Inativo' }}
                  </span>
                </td>
                <td>
                  <button
                    type="button"
                    class="secondary-button"
                    :disabled="removingMemberId === entry.member.id"
                    @click="handleRemove(entry.member)"
                  >
                    {{ removingMemberId === entry.member.id ? 'Removendo...' : 'Remover' }}
                  </button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section class="card">
        <div class="section-header">
          <strong>Membros disponiveis</strong>
          <span>{{ availableMembers.length }} encontrado(s)</span>
        </div>

        <div v-if="!hasMinistryMembers" class="table-state">
          Nenhum membro vinculado a este minist&#233;rio.
        </div>

        <div v-else-if="!availableMembers.length" class="table-state">
          Nenhum membro disponivel para nova atribuicao.
        </div>

        <div v-else class="table-wrapper">
          <table>
            <thead>
              <tr>
                <th>ID</th>
                <th>Nome</th>
                <th>CPF</th>
                <th>Active</th>
                <th>Acoes</th>
              </tr>
            </thead>

            <tbody>
              <tr v-for="member in availableMembers" :key="member.id">
                <td>{{ member.id }}</td>
                <td>{{ member.fullName || '-' }}</td>
                <td>{{ formatCpf(member.cpf) }}</td>
                <td>
                  <span class="status-badge" :class="member.active ? 'is-active' : 'is-inactive'">
                    {{ member.active ? 'Ativo' : 'Inativo' }}
                  </span>
                </td>
                <td>
                  <button
                    type="button"
                    class="secondary-button"
                    :disabled="isFilled || isAssigning"
                    @click="selectMember(member.id)"
                  >
                    Selecionar
                  </button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </template>

    <section v-else class="card">
      <div class="table-state">Nenhuma necessidade carregada para montagem de escala.</div>
    </section>
  </section>
</template>

<style scoped>
.schedule-assignment-page {
  display: grid;
  gap: 1.5rem;
}

.page-header,
.summary-header,
.section-header {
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

.card {
  display: grid;
  gap: 1rem;
  padding: 1.5rem;
  border: 1px solid var(--color-border);
  border-radius: 1.5rem;
  background: rgba(255, 255, 255, 0.92);
  box-shadow: 0 20px 45px rgba(24, 33, 52, 0.08);
}

.summary-header p {
  margin: 0.45rem 0 0;
  color: var(--color-muted);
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

.filled-banner {
  padding: 1rem 1.1rem;
  border: 1px solid rgba(31, 145, 102, 0.18);
  border-radius: 1rem;
  background: rgba(31, 145, 102, 0.1);
  color: #176f4e;
  font-weight: 600;
  line-height: 1.6;
}

.summary-grid {
  display: grid;
  gap: 1rem;
  grid-template-columns: repeat(4, minmax(0, 1fr));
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

.detail-item p,
.section-header span {
  margin: 0;
  color: var(--color-muted);
}

.section-header strong,
.summary-header strong {
  color: var(--color-ink);
  font-size: 1.05rem;
}

.assignment-form {
  display: grid;
  gap: 1rem;
  grid-template-columns: minmax(0, 1fr) auto;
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

select {
  width: 100%;
  padding: 0.9rem 1rem;
  border: 1px solid var(--color-border);
  border-radius: 0.95rem;
  background: rgba(255, 255, 255, 0.9);
  color: var(--color-ink);
  font: inherit;
}

select:focus {
  outline: none;
  border-color: var(--color-accent);
  box-shadow: 0 0 0 4px rgba(184, 103, 60, 0.12);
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
  background: rgba(31, 145, 102, 0.14);
  color: #176f4e;
}

.status-badge.is-active {
  background: rgba(31, 145, 102, 0.12);
  color: #176f4e;
}

.status-badge.is-inactive {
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

@media (max-width: 980px) {
  .summary-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 760px) {
  .page-header,
  .summary-header,
  .section-header,
  .assignment-form {
    grid-template-columns: 1fr;
    flex-direction: column;
    align-items: stretch;
  }

  .summary-grid {
    grid-template-columns: 1fr;
  }

  th,
  td {
    min-width: 120px;
  }
}
</style>
