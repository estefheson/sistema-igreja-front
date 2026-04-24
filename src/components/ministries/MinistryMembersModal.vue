<script setup>
import { computed, ref, watch } from 'vue'

import {
  addMemberToMinistry,
  getMinistryMembers,
  removeMemberFromMinistry,
  updateMinistryMemberLeader,
} from '@/api/ministries'
import { getMembers } from '@/api/members'
import { useAuthStore } from '@/stores/auth'

const props = defineProps({
  isOpen: {
    type: Boolean,
    default: false,
  },
  ministry: {
    type: Object,
    default: null,
  },
})

const emit = defineEmits(['close'])

const authStore = useAuthStore()
const allMembers = ref([])
const linkedMembers = ref([])
const isLoadingMembers = ref(false)
const actionMemberId = ref(null)
const actionType = ref('')
const feedback = ref(null)

function normalizeMember(member) {
  return {
    ...member,
    id: Number(member?.id ?? member?.memberId),
    fullName: member?.fullName || member?.memberName || 'Membro sem nome',
    cpf: member?.cpf || '-',
    active: member?.active ?? true,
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

function getErrorMessage(error, fallbackMessage) {
  const responseData = error?.response?.data

  if (typeof responseData?.message === 'string' && responseData.message.trim()) {
    return responseData.message
  }

  if (typeof responseData === 'string' && responseData.trim()) {
    return responseData
  }

  if (typeof responseData?.error === 'string' && responseData.error.trim()) {
    return responseData.error
  }

  if (Array.isArray(responseData?.errors)) {
    const firstError = responseData.errors.find(Boolean)

    if (typeof firstError === 'string' && firstError.trim()) {
      return firstError
    }

    if (typeof firstError?.message === 'string' && firstError.message.trim()) {
      return firstError.message
    }
  }

  if (typeof error?.message === 'string' && error.message.trim()) {
    return error.message
  }

  return fallbackMessage
}

function setFeedback(type, text) {
  feedback.value = { type, text }
}

function clearFeedback() {
  feedback.value = null
}

function sortMembersByName(members) {
  return [...members].sort((left, right) => left.fullName.localeCompare(right.fullName, 'pt-BR'))
}

function sortLinkedMembers(members) {
  return [...members].sort((left, right) => {
    if (left.leader !== right.leader) {
      return Number(right.leader) - Number(left.leader)
    }

    return left.fullName.localeCompare(right.fullName, 'pt-BR')
  })
}

function resetMembersState() {
  allMembers.value = []
  linkedMembers.value = []
}

const linkedMemberIds = computed(() => new Set(linkedMembers.value.map((member) => member.id)))

const availableMembers = computed(() =>
  sortMembersByName(allMembers.value.filter((member) => !linkedMemberIds.value.has(member.id))),
)

const sortedLinkedMembers = computed(() => sortLinkedMembers(linkedMembers.value))
const isAdmin = computed(() => authStore.isAdmin)
const isInitialLoadingMembers = computed(() => isLoadingMembers.value && actionMemberId.value === null)

function startAction(memberId, type) {
  clearFeedback()
  actionMemberId.value = memberId
  actionType.value = type
}

function finishAction() {
  actionMemberId.value = null
  actionType.value = ''
}

function isActionLoading(memberId, type) {
  return actionMemberId.value === memberId && actionType.value === type
}

async function loadMembersData() {
  if (!props.ministry?.id) {
    resetMembersState()
    return
  }

  isLoadingMembers.value = true

  try {
    const [allMembersData, linkedMembersData] = await Promise.all([
      getMembers(),
      getMinistryMembers(props.ministry.id),
    ])

    allMembers.value = sortMembersByName(extractMembers(allMembersData).map(normalizeMember))
    linkedMembers.value = extractMembers(linkedMembersData).map(normalizeMember)
  } catch (error) {
    resetMembersState()
    setFeedback('error', getErrorMessage(error, 'Não foi possível carregar os membros do ministério.'))
  } finally {
    isLoadingMembers.value = false
  }
}

async function handleAddMember(member) {
  if (!props.ministry?.id || actionMemberId.value !== null) {
    return
  }

  startAction(member.id, 'add')

  try {
    await addMemberToMinistry(props.ministry.id, member.id)
    await loadMembersData()
    setFeedback('success', 'Membro vinculado ao ministério com sucesso.')
  } catch (error) {
    setFeedback('error', getErrorMessage(error, 'Não foi possível criar o vínculo do membro.'))
  } finally {
    finishAction()
  }
}

async function handleRemoveMember(member) {
  if (!props.ministry?.id || actionMemberId.value !== null) {
    return
  }

  startAction(member.id, 'remove')

  try {
    await removeMemberFromMinistry(props.ministry.id, member.id)
    await loadMembersData()
    setFeedback('success', 'Vínculo removido com sucesso.')
  } catch (error) {
    setFeedback('error', getErrorMessage(error, 'Não foi possível remover o vínculo do membro.'))
  } finally {
    finishAction()
  }
}

async function handleToggleLeader(member, nextLeaderValue) {
  if (!props.ministry?.id || !isAdmin.value || actionMemberId.value !== null) {
    return
  }

  startAction(member.id, 'leader')

  try {
    await updateMinistryMemberLeader(props.ministry.id, member.id, {
      leader: nextLeaderValue,
    })
    await loadMembersData()
    setFeedback(
      'success',
      nextLeaderValue ? 'Liderança definida com sucesso.' : 'Liderança removida com sucesso.',
    )
  } catch (error) {
    setFeedback('error', getErrorMessage(error, 'Não foi possível atualizar a liderança do membro.'))
  } finally {
    finishAction()
  }
}

watch(
  () => [props.isOpen, props.ministry?.id],
  ([isOpen]) => {
    if (!isOpen) {
      return
    }

    feedback.value = null
    loadMembersData()
  },
  { immediate: true },
)
</script>

<template>
  <div v-if="isOpen" class="modal-backdrop" @click.self="emit('close')">
    <section class="modal-card">
      <header class="modal-header">
        <div>
          <p class="eyebrow">Ministério</p>
          <h2>Gerenciar membros</h2>
          <p class="support-text">
            Os dados abaixo refletem os vínculos reais do ministério no backend e são atualizados a
            cada alteração.
          </p>
        </div>

        <button type="button" class="ghost-button" @click="emit('close')">Fechar</button>
      </header>

      <div class="modal-body">
        <p v-if="feedback" class="feedback-message" :class="feedback.type">
          {{ feedback.text }}
        </p>

        <section class="members-grid">
          <article class="members-panel">
          <div class="panel-header">
            <strong>Vinculados</strong>
            <span>{{ linkedMembers.length }}</span>
          </div>

          <div v-if="isInitialLoadingMembers" class="empty-state">Carregando membros...</div>

          <div v-else-if="!linkedMembers.length" class="empty-state">
            Nenhum membro vinculado a este ministério.
          </div>

          <ul v-else class="member-list">
            <li v-for="member in sortedLinkedMembers" :key="member.id" class="member-item">
              <div>
                <div class="member-heading">
                  <strong>{{ member.fullName }}</strong>
                  <span v-if="member.leader" class="leader-badge">Líder</span>
                  <span v-if="!member.active" class="inactive-badge">Inativo</span>
                </div>
                <p>CPF {{ member.cpf }}</p>
              </div>

              <div class="member-actions">
                <button
                  v-if="isAdmin"
                  type="button"
                  class="secondary-button"
                  :disabled="actionMemberId !== null || isInitialLoadingMembers"
                  @click="handleToggleLeader(member, !member.leader)"
                >
                  {{
                    isActionLoading(member.id, 'leader')
                      ? 'Salvando...'
                      : member.leader
                        ? 'Remover liderança'
                        : 'Definir como líder'
                  }}
                </button>

                <button
                  type="button"
                  class="secondary-button"
                  :disabled="actionMemberId !== null || isInitialLoadingMembers"
                  @click="handleRemoveMember(member)"
                >
                  {{ isActionLoading(member.id, 'remove') ? 'Salvando...' : 'Desvincular' }}
                </button>
              </div>
            </li>
          </ul>
          </article>

          <article class="members-panel">
          <div class="panel-header">
            <strong>Disponíveis</strong>
            <span>{{ availableMembers.length }}</span>
          </div>

          <div v-if="isInitialLoadingMembers" class="empty-state">Carregando membros...</div>

          <div v-else-if="!availableMembers.length" class="empty-state">
            Nenhum membro disponível para vincular.
          </div>

          <ul v-else class="member-list">
            <li v-for="member in availableMembers" :key="member.id" class="member-item">
              <div>
                <strong>{{ member.fullName }}</strong>
                <p>CPF {{ member.cpf }}</p>
              </div>

              <button
                type="button"
                class="secondary-button"
                :disabled="actionMemberId !== null || isInitialLoadingMembers"
                @click="handleAddMember(member)"
              >
                {{ isActionLoading(member.id, 'add') ? 'Salvando...' : 'Adicionar' }}
              </button>
            </li>
          </ul>
          </article>
        </section>
      </div>
    </section>
  </div>
</template>

<style scoped>
.modal-backdrop {
  position: fixed;
  inset: 0;
  z-index: 30;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1rem;
  background: rgba(19, 24, 35, 0.45);
  backdrop-filter: blur(6px);
}

.modal-card {
  width: min(100%, 960px);
  max-height: 90vh;
  min-height: 0;
  display: flex;
  flex-direction: column;
  gap: 1rem;
  padding: 1.5rem;
  overflow: hidden;
  border: 1px solid var(--color-border);
  border-radius: 1.5rem;
  background: rgba(255, 250, 244, 0.98);
  box-shadow: 0 24px 60px rgba(30, 37, 52, 0.18);
}

.modal-body {
  flex: 1;
  min-height: 0;
  display: grid;
  gap: 1rem;
  overflow-y: auto;
  padding-right: 0.15rem;
}

.modal-header {
  display: flex;
  align-items: start;
  justify-content: space-between;
  gap: 1rem;
}

.eyebrow {
  margin: 0 0 0.4rem;
  color: var(--color-accent);
  font-size: 0.78rem;
  font-weight: 700;
  letter-spacing: 0.14em;
  text-transform: uppercase;
}

h2,
.support-text,
.feedback-message,
.member-item p {
  margin: 0;
}

h2 {
  color: var(--color-ink);
  font-size: 1.55rem;
}

.support-text {
  max-width: 48rem;
  margin-top: 0.65rem;
  color: var(--color-muted);
  line-height: 1.6;
}

.feedback-message {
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

.members-grid {
  display: grid;
  gap: 1rem;
  grid-template-columns: repeat(2, minmax(0, 1fr));
}

.members-panel {
  display: grid;
  gap: 1rem;
  padding: 1rem;
  border: 1px solid var(--color-border);
  border-radius: 1.25rem;
  background: rgba(255, 255, 255, 0.88);
}

.panel-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
}

.panel-header strong {
  color: var(--color-ink);
}

.panel-header span,
.member-item p,
.empty-state {
  color: var(--color-muted);
}

.empty-state {
  padding: 1.5rem 1rem;
  border: 1px dashed var(--color-border);
  border-radius: 1rem;
  text-align: center;
}

.member-list {
  display: grid;
  gap: 0.75rem;
  padding: 0;
  margin: 0;
  list-style: none;
}

.member-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  padding: 0.95rem 1rem;
  border: 1px solid rgba(77, 58, 44, 0.1);
  border-radius: 1rem;
}

.member-heading {
  display: flex;
  align-items: center;
  gap: 0.65rem;
  flex-wrap: wrap;
}

.member-item strong {
  color: var(--color-ink);
}

.member-actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: end;
  gap: 0.5rem;
}

.leader-badge {
  display: inline-flex;
  align-items: center;
  padding: 0.35rem 0.7rem;
  border-radius: 999px;
  background: rgba(184, 103, 60, 0.14);
  color: #8d5e17;
  font-size: 0.82rem;
  font-weight: 700;
}

.inactive-badge {
  display: inline-flex;
  align-items: center;
  padding: 0.35rem 0.7rem;
  border-radius: 999px;
  background: rgba(181, 54, 44, 0.12);
  color: #9f2f29;
  font-size: 0.82rem;
  font-weight: 700;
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
  cursor: wait;
}

.ghost-button,
.secondary-button {
  border: 1px solid var(--color-border);
  background: rgba(240, 232, 220, 0.65);
  color: var(--color-ink);
}

@media (max-width: 820px) {
  .members-grid {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 640px) {
  .modal-backdrop {
    align-items: flex-end;
    padding: 0.75rem;
  }

  .modal-card {
    width: 100%;
    padding: 1.25rem;
    border-bottom-right-radius: 0;
    border-bottom-left-radius: 0;
  }

  .modal-header,
  .member-item {
    flex-direction: column;
    align-items: stretch;
  }

  .member-actions {
    justify-content: stretch;
  }

  button,
  .ghost-button,
  .secondary-button {
    width: 100%;
  }
}
</style>
