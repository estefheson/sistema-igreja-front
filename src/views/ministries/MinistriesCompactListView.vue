<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'

import MinistryFormModal from '@/components/ministries/MinistryCompactFormModal.vue'
import MinistryMembersModal from '@/components/ministries/MinistryCompactMembersModal.vue'
import {
  createMinistry,
  getMinistries,
  getMinistryById,
  updateMinistry,
  updateMinistryActive,
} from '@/api/ministries'

const ministries = ref([])
const isLoading = ref(false)
const isSavingForm = ref(false)
const loadingDetailsId = ref(null)
const togglingMinistryId = ref(null)
const feedback = ref(null)
const activeActionMenuId = ref(null)

const isFormModalOpen = ref(false)
const formMode = ref('create')
const selectedMinistry = ref(null)

const isMembersModalOpen = ref(false)
const selectedMembersMinistry = ref(null)

let feedbackTimer

function normalizeMinistry(ministry) {
  return {
    ...ministry,
    active: Boolean(ministry?.active),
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

function formatValue(value) {
  return value || '-'
}

function summarizeDescription(value) {
  const text = String(value || '').trim()

  if (!text) {
    return 'Sem descricao cadastrada.'
  }

  if (text.length <= 110) {
    return text
  }

  return `${text.slice(0, 107)}...`
}

const resultsLabel = computed(() => `Ministerios (${ministries.value.length})`)

async function fetchMinistries() {
  isLoading.value = true
  activeActionMenuId.value = null

  try {
    const data = await getMinistries()
    ministries.value = Array.isArray(data) ? data.map(normalizeMinistry) : []
  } catch (error) {
    setFeedback('error', getErrorMessage(error, 'Nao foi possivel carregar os ministerios.'))
  } finally {
    isLoading.value = false
  }
}

function openCreateModal() {
  formMode.value = 'create'
  selectedMinistry.value = null
  isFormModalOpen.value = true
}

async function openEditModal(ministry) {
  activeActionMenuId.value = null
  loadingDetailsId.value = ministry.id

  try {
    const data = await getMinistryById(ministry.id)
    selectedMinistry.value = normalizeMinistry(data)
    formMode.value = 'edit'
    isFormModalOpen.value = true
  } catch (error) {
    setFeedback('error', getErrorMessage(error, 'Nao foi possivel carregar o ministerio.'))
  } finally {
    loadingDetailsId.value = null
  }
}

function closeFormModal() {
  isFormModalOpen.value = false
  selectedMinistry.value = null
}

function openMembersModal(ministry) {
  activeActionMenuId.value = null
  selectedMembersMinistry.value = ministry
  isMembersModalOpen.value = true
}

function closeMembersModal() {
  isMembersModalOpen.value = false
  selectedMembersMinistry.value = null
}

async function handleSaveMinistry(payload) {
  isSavingForm.value = true

  try {
    if (formMode.value === 'create') {
      await createMinistry(payload)
      setFeedback('success', 'Ministerio criado com sucesso.')
    } else {
      await updateMinistry(selectedMinistry.value.id, payload)
      setFeedback('success', 'Ministerio atualizado com sucesso.')
    }

    closeFormModal()
    await fetchMinistries()
  } catch (error) {
    setFeedback('error', getErrorMessage(error, 'Nao foi possivel salvar o ministerio.'))
  } finally {
    isSavingForm.value = false
  }
}

async function handleToggleActive(ministry) {
  activeActionMenuId.value = null
  togglingMinistryId.value = ministry.id

  try {
    await updateMinistryActive(ministry.id, { active: !ministry.active })
    setFeedback('success', `Ministerio ${ministry.active ? 'inativado' : 'ativado'} com sucesso.`)
    await fetchMinistries()
  } catch (error) {
    setFeedback('error', getErrorMessage(error, 'Nao foi possivel atualizar o status do ministerio.'))
  } finally {
    togglingMinistryId.value = null
  }
}

function toggleActionMenu(ministryId) {
  activeActionMenuId.value = activeActionMenuId.value === ministryId ? null : ministryId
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

onMounted(() => {
  fetchMinistries()
  window.addEventListener('click', closeActionMenuOnOutsideClick)
})

onBeforeUnmount(() => {
  window.clearTimeout(feedbackTimer)
  window.removeEventListener('click', closeActionMenuOnOutsideClick)
})
</script>

<template>
  <section class="ministries-page">
    <div class="page-actions">
      <button type="button" class="primary-button" @click="openCreateModal">Novo ministerio</button>
    </div>

    <p v-if="feedback" class="feedback-message" :class="feedback.type">
      {{ feedback.text }}
    </p>

    <section class="results-card">
      <div class="results-toolbar">
        <strong>{{ resultsLabel }}</strong>
      </div>

      <div v-if="isLoading" class="empty-state">
        <strong>Carregando ministerios...</strong>
        <p>Estamos buscando os dados atualizados da base.</p>
      </div>

      <div v-else-if="!ministries.length" class="empty-state">
        <strong>Nenhum ministerio encontrado</strong>
        <p>Cadastre um novo ministerio para comecar a organizar os vinculos da igreja.</p>
      </div>

      <template v-else>
        <div class="ministries-mobile-list">
          <article v-for="ministry in ministries" :key="ministry.id" class="ministry-card">
            <div class="ministry-card-header">
              <div class="ministry-card-main">
                <strong>{{ formatValue(ministry.name) }}</strong>
                <p>{{ summarizeDescription(ministry.description) }}</p>
              </div>

              <div class="mobile-actions">
                <button
                  type="button"
                  class="icon-action-button"
                  :aria-expanded="activeActionMenuId === ministry.id ? 'true' : 'false'"
                  @click.stop="toggleActionMenu(ministry.id)"
                >&#8942;</button>

                <div v-if="activeActionMenuId === ministry.id" class="action-menu">
                  <button
                    type="button"
                    class="action-menu-item"
                    :disabled="loadingDetailsId === ministry.id"
                    @click="openEditModal(ministry)"
                  >
                    {{ loadingDetailsId === ministry.id ? 'Abrindo...' : 'Editar' }}
                  </button>

                  <button
                    type="button"
                    class="action-menu-item"
                    :disabled="togglingMinistryId === ministry.id"
                    @click="handleToggleActive(ministry)"
                  >
                    {{
                      togglingMinistryId === ministry.id
                        ? 'Salvando...'
                        : ministry.active
                          ? 'Inativar'
                          : 'Ativar'
                    }}
                  </button>

                  <button
                    type="button"
                    class="action-menu-item"
                    @click="openMembersModal(ministry)"
                  >
                    Gerenciar membros
                  </button>
                </div>
              </div>
            </div>

            <div class="ministry-card-footer">
              <span class="status-badge" :class="ministry.active ? 'is-active' : 'is-inactive'">
                {{ ministry.active ? 'Ativo' : 'Inativo' }}
              </span>
            </div>
          </article>
        </div>

        <div class="ministries-desktop-table">
          <table>
            <thead>
              <tr>
                <th>Nome</th>
                <th>Descricao</th>
                <th>Status</th>
                <th>Acoes</th>
              </tr>
            </thead>

            <tbody>
              <tr v-for="ministry in ministries" :key="ministry.id">
                <td>{{ formatValue(ministry.name) }}</td>
                <td>{{ summarizeDescription(ministry.description) }}</td>
                <td>
                  <span class="status-badge" :class="ministry.active ? 'is-active' : 'is-inactive'">
                    {{ ministry.active ? 'Ativo' : 'Inativo' }}
                  </span>
                </td>
                <td>
                  <div class="actions-cell">
                    <button
                      type="button"
                      class="secondary-button"
                      :disabled="loadingDetailsId === ministry.id"
                      @click="openEditModal(ministry)"
                    >
                      {{ loadingDetailsId === ministry.id ? 'Abrindo...' : 'Editar' }}
                    </button>

                    <button
                      type="button"
                      class="secondary-button"
                      :disabled="togglingMinistryId === ministry.id"
                      @click="handleToggleActive(ministry)"
                    >
                      {{
                        togglingMinistryId === ministry.id
                          ? 'Salvando...'
                          : ministry.active
                            ? 'Inativar'
                            : 'Ativar'
                      }}
                    </button>

                    <button
                      type="button"
                      class="secondary-button"
                      @click="openMembersModal(ministry)"
                    >
                      Gerenciar membros
                    </button>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </template>
    </section>

    <MinistryFormModal
      :is-open="isFormModalOpen"
      :mode="formMode"
      :ministry="selectedMinistry"
      :saving="isSavingForm"
      @close="closeFormModal"
      @save="handleSaveMinistry"
    />

    <MinistryMembersModal
      :is-open="isMembersModalOpen"
      :ministry="selectedMembersMinistry"
      @close="closeMembersModal"
    />
  </section>
</template>

<style scoped>
.ministries-page {
  display: grid;
  gap: 1rem;
}

.page-actions,
.results-toolbar,
.ministry-card-header,
.ministry-card-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
}

.page-actions {
  justify-content: end;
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

.results-card {
  display: grid;
  gap: 1rem;
  padding: 1.25rem;
  border: 1px solid var(--color-border);
  border-radius: 1.5rem;
  background: rgba(255, 255, 255, 0.94);
  box-shadow: 0 18px 38px rgba(24, 33, 52, 0.06);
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

.ministries-mobile-list {
  display: grid;
  gap: 0.85rem;
}

.ministry-card {
  display: grid;
  gap: 0.75rem;
  padding: 0.95rem 1rem;
  border: 1px solid rgba(30, 63, 107, 0.1);
  border-radius: 1rem;
  background: rgba(255, 255, 255, 0.96);
}

.ministry-card-main {
  display: grid;
  gap: 0.35rem;
}

.ministry-card-main strong {
  color: var(--color-ink);
  font-size: 1rem;
  line-height: 1.3;
}

.ministry-card-main p {
  margin: 0;
  color: var(--color-muted);
  font-size: 0.92rem;
  line-height: 1.5;
}

.ministry-card-footer {
  justify-content: start;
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

.ministries-desktop-table {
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
  line-height: 1;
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
  padding: 0.82rem 1.15rem;
  border: none;
  border-radius: 999px;
  background: #195fa7;
  color: #f8fbff;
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

.primary-button {
  background: #195fa7;
}

.secondary-button {
  border: 1px solid var(--color-border);
  background: rgba(255, 255, 255, 0.92);
  color: var(--color-ink);
}

.actions-cell {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}

@media (max-width: 760px) {
  .page-actions {
    justify-content: stretch;
  }

  .page-actions > .primary-button {
    width: 100%;
  }

  .ministry-card-header {
    align-items: start;
  }
}

@media (min-width: 961px) {
  .ministries-mobile-list {
    display: none;
  }

  .ministries-desktop-table {
    display: block;
  }
}
</style>
