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
    setFeedback('error', getErrorMessage(error, 'Nao foi possivel carregar os membros do ministerio.'))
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
    setFeedback('success', 'Membro vinculado ao ministerio com sucesso.')
  } catch (error) {
    setFeedback('error', getErrorMessage(error, 'Nao foi possivel criar o vinculo do membro.'))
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
    setFeedback('success', 'Vinculo removido com sucesso.')
  } catch (error) {
    setFeedback('error', getErrorMessage(error, 'Nao foi possivel remover o vinculo do membro.'))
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
      nextLeaderValue ? 'Lideranca definida com sucesso.' : 'Lideranca removida com sucesso.',
    )
  } catch (error) {
    setFeedback('error', getErrorMessage(error, 'Nao foi possivel atualizar a lideranca do membro.'))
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
        <div class="modal-title">
          <h2>Gerenciar membros</h2>
          <p v-if="ministry?.name">{{ ministry.name }}</p>
        </div>

        <button
          type="button"
          class="icon-close-button"
          aria-label="Fechar modal"
          @click="emit('close')"
        >
          X
        </button>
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

            <div class="panel-list-wrap">
              <div v-if="isInitialLoadingMembers" class="empty-state">Carregando membros...</div>

              <div v-else-if="!linkedMembers.length" class="empty-state">
                Nenhum membro vinculado a este ministerio.
              </div>

              <ul v-else class="member-list">
                <li v-for="member in sortedLinkedMembers" :key="member.id" class="member-item">
                  <div class="member-main">
                    <div class="member-heading">
                      <strong>{{ member.fullName }}</strong>
                      <span v-if="member.leader" class="leader-badge">Lider</span>
                      <span v-if="!member.active" class="inactive-badge">Inativo</span>
                    </div>
                    <p>CPF {{ member.cpf }}</p>
                  </div>

                  <div class="member-actions">
                    <button
                      v-if="isAdmin"
                      type="button"
                      class="secondary-button compact-button"
                      :disabled="actionMemberId !== null || isInitialLoadingMembers"
                      @click="handleToggleLeader(member, !member.leader)"
                    >
                      {{
                        isActionLoading(member.id, 'leader')
                          ? 'Salvando...'
                          : member.leader
                            ? 'Remover lideranca'
                            : 'Definir como lider'
                      }}
                    </button>

                    <button
                      type="button"
                      class="secondary-button compact-button"
                      :disabled="actionMemberId !== null || isInitialLoadingMembers"
                      @click="handleRemoveMember(member)"
                    >
                      {{ isActionLoading(member.id, 'remove') ? 'Salvando...' : 'Desvincular' }}
                    </button>
                  </div>
                </li>
              </ul>
            </div>
          </article>

          <article class="members-panel">
            <div class="panel-header">
              <strong>Disponiveis</strong>
              <span>{{ availableMembers.length }}</span>
            </div>

            <div class="panel-list-wrap">
              <div v-if="isInitialLoadingMembers" class="empty-state">Carregando membros...</div>

              <div v-else-if="!availableMembers.length" class="empty-state">
                Nenhum membro disponivel para vincular.
              </div>

              <ul v-else class="member-list">
                <li v-for="member in availableMembers" :key="member.id" class="member-item">
                  <div class="member-main">
                    <strong>{{ member.fullName }}</strong>
                    <p>CPF {{ member.cpf }}</p>
                  </div>

                  <button
                    type="button"
                    class="secondary-button compact-button"
                    :disabled="actionMemberId !== null || isInitialLoadingMembers"
                    @click="handleAddMember(member)"
                  >
                    {{ isActionLoading(member.id, 'add') ? 'Salvando...' : 'Adicionar' }}
                  </button>
                </li>
              </ul>
            </div>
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
  display: grid;
  place-items: center;
  padding: 1rem;
  background: rgba(19, 24, 35, 0.45);
  backdrop-filter: blur(6px);
}

.modal-card {
  width: min(100%, 960px);
  max-height: calc(100vh - 2rem);
  display: grid;
  grid-template-rows: auto minmax(0, 1fr);
  gap: 1rem;
  padding: 1.25rem;
  border: 1px solid var(--color-border);
  border-radius: 1.5rem;
  background: rgba(255, 250, 244, 0.98);
  box-shadow: 0 24px 60px rgba(30, 37, 52, 0.18);
  overflow: hidden;
}

.modal-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
}

.modal-title {
  display: grid;
  gap: 0.3rem;
}

.modal-title h2,
.modal-title p,
.feedback-message,
.member-main p {
  margin: 0;
}

.modal-title h2 {
  color: var(--color-ink);
  font-size: 1.35rem;
}

.modal-title p {
  color: var(--color-muted);
  font-size: 0.94rem;
}

.modal-body {
  min-height: 0;
  display: grid;
  gap: 1rem;
  overflow-y: auto;
  padding-right: 0.15rem;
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
  min-height: 0;
  display: grid;
  grid-template-rows: auto minmax(0, 1fr);
  gap: 0.9rem;
  padding: 1rem;
  border: 1px solid var(--color-border);
  border-radius: 1.25rem;
  background: rgba(255, 255, 255, 0.9);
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

.panel-header span {
  color: var(--color-muted);
  font-size: 0.92rem;
}

.panel-list-wrap {
  min-height: 0;
  max-height: 24rem;
  overflow-y: auto;
}

.empty-state {
  padding: 1.2rem 1rem;
  border: 1px dashed var(--color-border);
  border-radius: 1rem;
  color: var(--color-muted);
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
  display: grid;
  gap: 0.8rem;
  padding: 0.9rem;
  border: 1px solid rgba(77, 58, 44, 0.1);
  border-radius: 1rem;
  background: rgba(255, 255, 255, 0.96);
}

.member-main {
  display: grid;
  gap: 0.3rem;
}

.member-main strong {
  color: var(--color-ink);
  line-height: 1.35;
}

.member-main p {
  color: var(--color-muted);
  font-size: 0.9rem;
}

.member-heading {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  flex-wrap: wrap;
}

.member-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.leader-badge,
.inactive-badge {
  display: inline-flex;
  align-items: center;
  padding: 0.26rem 0.58rem;
  border-radius: 999px;
  font-size: 0.76rem;
  font-weight: 700;
  line-height: 1;
}

.leader-badge {
  background: rgba(25, 95, 167, 0.12);
  color: #195fa7;
}

.inactive-badge {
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

.compact-button {
  padding: 0.68rem 0.9rem;
  font-size: 0.9rem;
}

.icon-close-button {
  width: 2.4rem;
  min-width: 2.4rem;
  height: 2.4rem;
  padding: 0;
  border: 1px solid var(--color-border);
  border-radius: 0.85rem;
  background: rgba(255, 255, 255, 0.9);
  color: var(--color-ink);
  font-size: 0.92rem;
  font-weight: 700;
}

@media (max-width: 820px) {
  .members-grid {
    grid-template-columns: 1fr;
  }

  .panel-list-wrap {
    max-height: min(38vh, 22rem);
  }
}

@media (max-width: 640px) {
  .modal-card {
    padding: 1.1rem;
  }

  .member-actions {
    flex-direction: column;
  }

  .compact-button {
    width: 100%;
  }
}
</style>
