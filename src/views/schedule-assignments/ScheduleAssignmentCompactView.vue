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
const selectedMemberIds = ref([])
const isLoading = ref(false)
const isRefreshingAssignments = ref(false)
const isAssigning = ref(false)
const removingMemberId = ref(null)
const feedback = ref(null)

let feedbackTimer

function normalizeId(value) {
  const normalizedId = Number(value)
  return Number.isFinite(normalizedId) && normalizedId > 0 ? normalizedId : null
}

function normalizeMember(member) {
  return {
    ...member,
    id: normalizeId(member?.id ?? member?.memberId),
    fullName: String(member?.fullName || member?.memberName || '').trim(),
    cpf: String(member?.cpf || '').trim(),
    active: member?.active ?? true,
    leader: Boolean(member?.leader),
  }
}

function normalizeScheduleNeed(data) {
  const reservationId = normalizeId(data?.reservationId || data?.reservation?.id || data?.bookingId)
  const ministryId = normalizeId(
    data?.ministryId || data?.ministry?.id || data?.requestedMinistryId,
  )

  return {
    ...data,
    id: normalizeId(data?.id),
    reservationId,
    ministryId,
    reservationLabel: reservationId ? `Reserva #${reservationId}` : 'Reserva não informada',
    ministryLabel:
      String(data?.ministryName || data?.ministry?.name || '').trim() ||
      (ministryId ? `Ministério #${ministryId}` : 'Ministério não informado'),
    roomName: String(
      data?.roomName ||
        data?.reservation?.roomName ||
        data?.reservation?.room?.name ||
        data?.room?.name ||
        '',
    ).trim(),
    date: String(data?.date || data?.reservationDate || '').slice(0, 10),
    startTime: data?.startTime || data?.fromTime || '',
    endTime: data?.endTime || data?.toTime || '',
    status: data?.status || 'PENDING',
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

function setFeedback(type, text) {
  feedback.value = { type, text }

  window.clearTimeout(feedbackTimer)
  feedbackTimer = window.setTimeout(() => {
    feedback.value = null
  }, 4000)
}

function resetPageState() {
  scheduleNeed.value = null
  assignments.value = []
  members.value = []
  selectedMemberIds.value = []
}

function syncSelectedMembers() {
  const availableMemberIds = new Set(availableMembers.value.map((member) => member.id))

  selectedMemberIds.value = selectedMemberIds.value.filter((memberId) => availableMemberIds.has(memberId))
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
    return value || 'CPF não informado'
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

const membersById = computed(
  () => new Map(members.value.map((member) => [Number(member.id), normalizeMember(member)])),
)

const assignedEntries = computed(() =>
  assignments.value
    .map((assignment, index) => {
      const assignmentMember =
        assignment?.member || assignment?.assignedMember || assignment?.memberResponse || null
      const memberId = normalizeId(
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

const availableMembers = computed(() =>
  members.value.filter((member) => member.id && !assignedMemberIds.value.has(member.id)),
)

const selectedMembers = computed(() =>
  availableMembers.value.filter((member) => selectedMemberIds.value.includes(member.id)),
)

const isFilled = computed(() => scheduleNeed.value?.status === 'FILLED')
const hasMinistryMembers = computed(() => members.value.length > 0)
const summaryDateTime = computed(
  () =>
    `${formatDate(scheduleNeed.value?.date)} • ${formatTime(scheduleNeed.value?.startTime)}-${formatTime(scheduleNeed.value?.endTime)}`,
)

async function loadAssignments(scheduleNeedId = scheduleNeed.value?.id) {
  if (!scheduleNeedId) {
    assignments.value = []
    syncSelectedMembers()
    return
  }

  isRefreshingAssignments.value = true

  try {
    const data = await getAssignmentsByScheduleNeedId(scheduleNeedId)
    assignments.value = extractAssignments(data)
  } finally {
    isRefreshingAssignments.value = false
  }

  syncSelectedMembers()
}

async function loadMinistryMembers(ministryId) {
  if (!ministryId) {
    members.value = []
    syncSelectedMembers()
    return
  }

  const data = await getMinistryMembers(ministryId)
  members.value = extractMembers(data).map(normalizeMember).filter((member) => member.id)
  syncSelectedMembers()
}

async function loadPage(id) {
  const scheduleNeedId = normalizeId(id)

  if (!scheduleNeedId) {
    resetPageState()
    setFeedback('error', 'Necessidade de escala inválida.')
    return
  }

  isLoading.value = true

  try {
    const scheduleNeedData = normalizeScheduleNeed(await getScheduleNeedById(scheduleNeedId))

    await Promise.all([
      loadAssignments(scheduleNeedId),
      loadMinistryMembers(scheduleNeedData.ministryId),
    ])

    scheduleNeed.value = scheduleNeedData
  } catch (error) {
    resetPageState()
    setFeedback('error', getErrorMessage(error, 'Não foi possível carregar a montagem da escala.'))
  } finally {
    isLoading.value = false
  }
}

async function refreshScheduleNeedState() {
  if (!scheduleNeed.value?.id) {
    return
  }

  try {
    const scheduleNeedData = normalizeScheduleNeed(await getScheduleNeedById(scheduleNeed.value.id))

    await Promise.all([
      loadAssignments(scheduleNeed.value.id),
      loadMinistryMembers(scheduleNeedData.ministryId),
    ])

    scheduleNeed.value = scheduleNeedData
  } catch (error) {
    setFeedback(
      'error',
      getErrorMessage(error, 'Não foi possível atualizar os dados desta necessidade.'),
    )
  }
}

function toggleMemberSelection(memberId) {
  const normalizedId = normalizeId(memberId)

  if (!normalizedId || isFilled.value) {
    return
  }

  if (selectedMemberIds.value.includes(normalizedId)) {
    selectedMemberIds.value = selectedMemberIds.value.filter((id) => id !== normalizedId)
    return
  }

  selectedMemberIds.value = [...selectedMemberIds.value, normalizedId]
}

function clearSelectedMembers() {
  selectedMemberIds.value = []
}

async function handleAssign() {
  if (!scheduleNeed.value?.id) {
    return
  }

  if (!selectedMemberIds.value.length) {
    setFeedback('error', 'Selecione pelo menos um membro para montar a escala.')
    return
  }

  isAssigning.value = true

  try {
    for (const memberId of selectedMemberIds.value) {
      await createScheduleAssignment(scheduleNeed.value.id, memberId)
    }

    clearSelectedMembers()
    setFeedback('success', 'Membros escalados com sucesso.')
    await refreshScheduleNeedState()
  } catch (error) {
    setFeedback('error', getErrorMessage(error, 'Não foi possível escalar os membros selecionados.'))
  } finally {
    isAssigning.value = false
  }
}

async function handleRemove(member) {
  if (!scheduleNeed.value?.id || !member?.id) {
    return
  }

  removingMemberId.value = member.id

  try {
    await deleteScheduleAssignment(scheduleNeed.value.id, member.id)
    setFeedback('success', 'Membro removido da escala com sucesso.')
    await refreshScheduleNeedState()
  } catch (error) {
    setFeedback('error', getErrorMessage(error, 'Não foi possível remover o membro da escala.'))
  } finally {
    removingMemberId.value = null
  }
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
        <span class="section-label">Montagem da escala</span>
        <h1>Necessidade de escala</h1>
      </div>

      <button type="button" class="secondary-button back-button" @click="goBack">
        Voltar para necessidades
      </button>
    </header>

    <p v-if="feedback" class="feedback-message" :class="feedback.type">
      {{ feedback.text }}
    </p>

    <section v-if="isLoading" class="content-card empty-state">
      Carregando necessidade e membros do ministério...
    </section>

    <template v-else-if="scheduleNeed">
      <section class="content-card summary-card">
        <div class="summary-heading">
          <div>
            <span class="section-label">Resumo da necessidade</span>
            <strong>{{ scheduleNeed.reservationLabel }}</strong>
          </div>

          <span class="status-badge" :class="getStatusClass(scheduleNeed.status)">
            {{ getStatusLabel(scheduleNeed.status) }}
          </span>
        </div>

        <div v-if="isFilled" class="filled-banner">
          Esta necessidade já está marcada como preenchida. Você ainda pode remover membros se precisar reabrir a escala.
        </div>

        <div class="summary-grid">
          <article class="summary-item">
            <span>Ministério</span>
            <strong>{{ scheduleNeed.ministryLabel }}</strong>
          </article>

          <article class="summary-item">
            <span>Ambiente</span>
            <strong>{{ scheduleNeed.roomName || 'Ambiente não informado' }}</strong>
          </article>

          <article class="summary-item">
            <span>Data e horário</span>
            <strong>{{ summaryDateTime }}</strong>
          </article>

          <article class="summary-item">
            <span>Status</span>
            <strong>{{ getStatusLabel(scheduleNeed.status) }}</strong>
          </article>
        </div>
      </section>

      <section class="content-card selection-card">
        <div class="section-header">
          <div>
            <strong>Escalar membros</strong>
            <p>Selecione um ou mais liderados do ministério e confirme a escala logo abaixo.</p>
          </div>

          <span>{{ availableMembers.length }} disponível(is)</span>
        </div>

        <div v-if="!hasMinistryMembers" class="empty-state">
          Nenhum membro vinculado a este ministério.
        </div>

        <template v-else>
          <div class="selection-toolbar">
            <button
              type="button"
              class="secondary-button"
              :disabled="!selectedMemberIds.length || isAssigning"
              @click="clearSelectedMembers"
            >
              Limpar seleção
            </button>

            <button
              type="button"
              :disabled="!selectedMemberIds.length || isAssigning || isFilled || isRefreshingAssignments"
              @click="handleAssign"
            >
              {{ isAssigning ? 'Escalando...' : `Escalar selecionados (${selectedMemberIds.length})` }}
            </button>
          </div>

          <div class="selected-members-card">
            <span class="section-label">Selecionados para escalar</span>

            <div v-if="selectedMembers.length" class="selected-members-list">
              <article
                v-for="member in selectedMembers"
                :key="member.id"
                class="selected-member-item"
              >
                <div>
                  <strong>{{ member.fullName || 'Sem nome informado' }}</strong>
                  <p>{{ formatCpf(member.cpf) }}</p>
                </div>

                <button
                  type="button"
                  class="secondary-button compact-button"
                  @click="toggleMemberSelection(member.id)"
                >
                  Remover
                </button>
              </article>
            </div>

            <p v-else class="support-copy">
              Nenhum membro selecionado ainda.
            </p>
          </div>
        </template>
      </section>

      <section class="content-card">
        <div class="section-header">
          <div>
            <strong>Membros disponíveis</strong>
            <p>Use a lista abaixo para montar a escala de forma rápida, sem tabela apertada no mobile.</p>
          </div>

          <span>{{ availableMembers.length }} encontrado(s)</span>
        </div>

        <div v-if="!hasMinistryMembers" class="empty-state">
          Nenhum membro vinculado a este ministério.
        </div>

        <div v-else-if="!availableMembers.length" class="empty-state">
          Nenhum membro disponível para nova atribuição.
        </div>

        <div v-else class="member-list">
          <article v-for="member in availableMembers" :key="member.id" class="member-card">
            <div class="member-copy">
              <strong>{{ member.fullName || 'Sem nome informado' }}</strong>
              <p>{{ formatCpf(member.cpf) }}</p>
            </div>

            <div class="member-meta">
              <span class="member-badge" :class="member.active ? 'is-active' : 'is-inactive'">
                {{ member.active ? 'Ativo' : 'Inativo' }}
              </span>

              <span v-if="member.leader" class="member-badge is-leader">Líder</span>
            </div>

            <button
              type="button"
              class="secondary-button compact-button"
              :disabled="isFilled || isAssigning"
              @click="toggleMemberSelection(member.id)"
            >
              {{ selectedMemberIds.includes(member.id) ? 'Selecionado' : 'Adicionar' }}
            </button>
          </article>
        </div>
      </section>

      <section class="content-card">
        <div class="section-header">
          <div>
            <strong>Membros escalados</strong>
            <p>Aqui ficam visíveis as atribuições já realizadas para este ministério.</p>
          </div>

          <span>{{ assignedEntries.length }} vínculo(s)</span>
        </div>

        <div v-if="isRefreshingAssignments" class="empty-state">
          Atualizando atribuições...
        </div>

        <div v-else-if="!assignedEntries.length" class="empty-state">
          Nenhum membro escalado para esta necessidade.
        </div>

        <div v-else class="member-list">
          <article v-for="entry in assignedEntries" :key="entry.key" class="member-card">
            <div class="member-copy">
              <strong>{{ entry.member.fullName || 'Sem nome informado' }}</strong>
              <p>{{ formatCpf(entry.member.cpf) }}</p>
            </div>

            <div class="member-meta">
              <span class="member-badge" :class="entry.member.active ? 'is-active' : 'is-inactive'">
                {{ entry.member.active ? 'Ativo' : 'Inativo' }}
              </span>

              <span v-if="entry.member.leader" class="member-badge is-leader">Líder</span>
            </div>

            <button
              type="button"
              class="secondary-button compact-button"
              :disabled="removingMemberId === entry.member.id"
              @click="handleRemove(entry.member)"
            >
              {{ removingMemberId === entry.member.id ? 'Removendo...' : 'Remover' }}
            </button>
          </article>
        </div>
      </section>
    </template>

    <section v-else class="content-card empty-state">
      Nenhuma necessidade carregada para montagem da escala.
    </section>
  </section>
</template>

<style scoped>
.schedule-assignment-page {
  display: grid;
  gap: 1rem;
}

.page-header,
.summary-heading,
.section-header,
.selection-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
}

.page-header h1,
.summary-heading strong,
.section-header strong,
.member-copy strong,
.summary-item strong {
  margin: 0;
  color: var(--color-ink);
}

.section-label {
  color: var(--color-muted);
  font-size: 0.82rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

.content-card {
  display: grid;
  gap: 1rem;
  padding: 1.25rem;
  border: 1px solid var(--color-border);
  border-radius: 1.5rem;
  background: rgba(255, 255, 255, 0.94);
  box-shadow: 0 18px 38px rgba(24, 33, 52, 0.06);
}

.summary-card,
.selected-members-card {
  gap: 0.9rem;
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

.section-header p,
.member-copy p,
.support-copy,
.section-header span,
.summary-item span,
.filled-banner,
.empty-state {
  margin: 0;
  color: var(--color-muted);
  line-height: 1.6;
}

.summary-grid {
  display: grid;
  gap: 0.85rem;
  grid-template-columns: repeat(2, minmax(0, 1fr));
}

.summary-item,
.selected-members-card,
.member-card {
  border: 1px solid rgba(77, 58, 44, 0.1);
  border-radius: 1rem;
  background: rgba(255, 255, 255, 0.9);
}

.summary-item {
  display: grid;
  gap: 0.35rem;
  padding: 0.95rem 1rem;
}

.filled-banner {
  padding: 0.95rem 1rem;
  border: 1px solid rgba(31, 145, 102, 0.18);
  border-radius: 1rem;
  background: rgba(31, 145, 102, 0.1);
  color: #176f4e;
  font-weight: 600;
}

.status-badge,
.member-badge {
  display: inline-flex;
  align-items: center;
  width: fit-content;
  padding: 0.3rem 0.62rem;
  border-radius: 999px;
  font-size: 0.78rem;
  font-weight: 700;
}

.status-badge.is-pending {
  background: rgba(191, 128, 35, 0.14);
  color: #8d5e17;
}

.status-badge.is-filled,
.member-badge.is-active {
  background: rgba(31, 145, 102, 0.12);
  color: #176f4e;
}

.member-badge.is-inactive {
  background: rgba(181, 54, 44, 0.12);
  color: #9f2f29;
}

.member-badge.is-leader {
  background: rgba(25, 95, 167, 0.12);
  color: #195fa7;
}

.selected-members-card {
  display: grid;
  gap: 0.85rem;
  padding: 1rem;
}

.selected-members-list,
.member-list {
  display: grid;
  gap: 0.85rem;
}

.selected-member-item,
.member-card {
  display: grid;
  gap: 0.75rem;
  padding: 0.95rem 1rem;
}

.member-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.empty-state {
  padding: 2rem 1rem;
  border: 1px dashed var(--color-border);
  border-radius: 1rem;
  text-align: center;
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

.compact-button {
  width: fit-content;
}

.back-button {
  text-align: center;
}

@media (max-width: 760px) {
  .page-header,
  .summary-heading,
  .section-header,
  .selection-toolbar,
  .summary-grid {
    grid-template-columns: 1fr;
    flex-direction: column;
    align-items: stretch;
  }

  .summary-grid {
    display: grid;
  }

  .selection-toolbar button,
  .back-button,
  .compact-button {
    width: 100%;
  }
}
</style>
