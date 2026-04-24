<script setup>
import { computed, onBeforeUnmount, onMounted, reactive, ref } from 'vue'

import {
  createMember,
  getMemberById,
  getMembers,
  updateMember,
  updateMemberActive,
} from '@/api/members'
import MemberFormModal from '@/components/members/MemberFormModal.vue'

const members = ref([])
const isLoading = ref(false)
const isSaving = ref(false)
const loadingDetailsId = ref(null)
const togglingMemberId = ref(null)
const feedback = ref(null)
const areExtraFiltersOpen = ref(false)
const activeActionMenuId = ref(null)

const isFormModalOpen = ref(false)
const formMode = ref('create')
const selectedMember = ref(null)
const clearCreateDraftSignal = ref(0)

const filters = reactive({
  fullName: '',
  cpf: '',
})

let feedbackTimer

function normalizeMember(member) {
  return {
    ...member,
    active: Boolean(member?.active),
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

function buildFilters() {
  const params = {}

  if (filters.fullName.trim()) {
    params.fullName = filters.fullName.trim()
  }

  if (filters.cpf.trim()) {
    params.cpf = filters.cpf.trim()
  }

  return params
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

function formatValue(value) {
  return value || '-'
}

const resultCountLabel = computed(() =>
  `${members.value.length} ${members.value.length === 1 ? 'membro encontrado' : 'membros encontrados'}`,
)

const hasExtraFiltersApplied = computed(() => Boolean(filters.cpf.trim()))
const hasActiveFilters = computed(() => Boolean(filters.fullName.trim() || filters.cpf.trim()))

async function fetchMembers() {
  isLoading.value = true
  activeActionMenuId.value = null

  try {
    const data = await getMembers(buildFilters())
    members.value = extractMembers(data).map(normalizeMember)
  } catch (error) {
    setFeedback('error', getErrorMessage(error, 'Nao foi possivel carregar os membros.'))
  } finally {
    isLoading.value = false
  }
}

function openCreateModal() {
  formMode.value = 'create'
  selectedMember.value = null
  isFormModalOpen.value = true
}

async function openEditModal(member) {
  activeActionMenuId.value = null
  loadingDetailsId.value = member.id

  try {
    const data = await getMemberById(member.id)
    selectedMember.value = normalizeMember(data)
    formMode.value = 'edit'
    isFormModalOpen.value = true
  } catch (error) {
    setFeedback('error', getErrorMessage(error, 'Nao foi possivel carregar o membro.'))
  } finally {
    loadingDetailsId.value = null
  }
}

function closeFormModal() {
  isFormModalOpen.value = false
  selectedMember.value = null
}

async function handleSaveMember(payload) {
  isSaving.value = true

  try {
    if (formMode.value === 'create') {
      await createMember(payload)
      clearCreateDraftSignal.value += 1
      setFeedback('success', 'Membro criado com sucesso.')
    } else {
      await updateMember(selectedMember.value.id, payload)
      setFeedback('success', 'Membro atualizado com sucesso.')
    }

    closeFormModal()
    await fetchMembers()
  } catch (error) {
    setFeedback('error', getErrorMessage(error, 'Nao foi possivel salvar o membro.'))
  } finally {
    isSaving.value = false
  }
}

async function handleToggleActive(member) {
  activeActionMenuId.value = null
  togglingMemberId.value = member.id

  try {
    await updateMemberActive(member.id, { active: !member.active })
    setFeedback('success', `Membro ${member.active ? 'inativado' : 'ativado'} com sucesso.`)
    await fetchMembers()
  } catch (error) {
    setFeedback('error', getErrorMessage(error, 'Nao foi possivel atualizar o status do membro.'))
  } finally {
    togglingMemberId.value = null
  }
}

async function handleSearch() {
  await fetchMembers()
}

async function handleClearFilters() {
  filters.fullName = ''
  filters.cpf = ''
  areExtraFiltersOpen.value = false
  await fetchMembers()
}

function toggleExtraFilters() {
  areExtraFiltersOpen.value = !areExtraFiltersOpen.value
}

function toggleActionMenu(memberId) {
  activeActionMenuId.value = activeActionMenuId.value === memberId ? null : memberId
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
  fetchMembers()
  window.addEventListener('click', closeActionMenuOnOutsideClick)
})

onBeforeUnmount(() => {
  window.clearTimeout(feedbackTimer)
  window.removeEventListener('click', closeActionMenuOnOutsideClick)
})
</script>

<template>
  <section class="members-page">
    <div class="page-actions">
      <button type="button" @click="openCreateModal">Novo membro</button>
    </div>

    <p v-if="feedback" class="feedback-message" :class="feedback.type">
      {{ feedback.text }}
    </p>

    <section class="filters-card">
      <form class="filters-form" @submit.prevent="handleSearch">
        <div class="primary-filter-row">
          <label class="field field-primary">
            <span>Nome completo</span>
            <input v-model="filters.fullName" type="text" placeholder="Buscar por nome" />
          </label>

          <button type="submit" class="secondary-button primary-search-button">Buscar</button>
        </div>

        <div class="filters-toolbar">
          <button
            type="button"
            class="filter-toggle-button"
            :class="{ 'is-active': areExtraFiltersOpen || hasExtraFiltersApplied }"
            @click="toggleExtraFilters"
          >
            {{ areExtraFiltersOpen ? 'Menos filtros' : 'Mais filtros' }}
          </button>

          <div class="filter-actions">
            <button type="submit" class="secondary-button desktop-search-button">Buscar</button>
            <button type="button" class="secondary-button" @click="handleClearFilters">Limpar</button>
          </div>
        </div>

        <div v-if="areExtraFiltersOpen" class="extra-filters">
          <label class="field">
            <span>CPF</span>
            <input v-model="filters.cpf" type="text" placeholder="Buscar por CPF" />
          </label>
        </div>
      </form>
    </section>

    <section class="results-card">
      <div class="results-toolbar">
        <strong>{{ resultCountLabel }}</strong>
        <span v-if="hasActiveFilters" class="results-hint">Filtros aplicados</span>
      </div>

      <div v-if="isLoading" class="empty-state">
        <strong>Carregando membros...</strong>
        <p>Estamos buscando os dados atualizados da base.</p>
      </div>

      <div v-else-if="!members.length" class="empty-state">
        <strong>Nenhum membro encontrado</strong>
        <p>Refine a busca ou limpe os filtros para visualizar novamente a base completa.</p>
        <button
          v-if="hasActiveFilters"
          type="button"
          class="secondary-button empty-state-button"
          @click="handleClearFilters"
        >
          Limpar filtros
        </button>
      </div>

      <template v-else>
        <div class="members-mobile-list">
          <article v-for="member in members" :key="member.id" class="member-card">
            <div class="member-card-header">
              <div class="member-card-main">
                <strong>{{ formatValue(member.fullName) }}</strong>
                <span>{{ formatValue(member.cpf) }}</span>
              </div>

              <div class="member-card-side">
                <span class="status-badge" :class="member.active ? 'is-active' : 'is-inactive'">
                  {{ member.active ? 'Ativo' : 'Inativo' }}
                </span>

                <div class="mobile-actions">
                  <button
                    type="button"
                    class="icon-action-button"
                    :aria-expanded="activeActionMenuId === member.id ? 'true' : 'false'"
                    @click.stop="toggleActionMenu(member.id)"
                  >
                    ⋮
                  </button>

                  <div v-if="activeActionMenuId === member.id" class="action-menu">
                    <button
                      type="button"
                      class="action-menu-item"
                      :disabled="loadingDetailsId === member.id"
                      @click="openEditModal(member)"
                    >
                      {{ loadingDetailsId === member.id ? 'Abrindo...' : 'Editar' }}
                    </button>
                    <button
                      type="button"
                      class="action-menu-item"
                      :disabled="togglingMemberId === member.id"
                      @click="handleToggleActive(member)"
                    >
                      {{
                        togglingMemberId === member.id
                          ? 'Salvando...'
                          : member.active
                            ? 'Inativar'
                            : 'Ativar'
                      }}
                    </button>
                  </div>
                </div>
              </div>
            </div>

            <dl class="member-card-details">
              <div>
                <dt>Telefone</dt>
                <dd>{{ formatValue(member.phone) }}</dd>
              </div>
              <div>
                <dt>Email</dt>
                <dd>{{ formatValue(member.email) }}</dd>
              </div>
              <div>
                <dt>Nascimento</dt>
                <dd>{{ formatDate(member.birthDate) }}</dd>
              </div>
              <div>
                <dt>Inicio</dt>
                <dd>{{ formatDate(member.membershipStartDate) }}</dd>
              </div>
            </dl>
          </article>
        </div>

        <div class="members-desktop-table">
          <table>
            <thead>
              <tr>
                <th>Nome</th>
                <th>CPF</th>
                <th>Telefone</th>
                <th>Email</th>
                <th>Inicio</th>
                <th>Status</th>
                <th>Acoes</th>
              </tr>
            </thead>

            <tbody>
              <tr v-for="member in members" :key="member.id">
                <td>{{ formatValue(member.fullName) }}</td>
                <td>{{ formatValue(member.cpf) }}</td>
                <td>{{ formatValue(member.phone) }}</td>
                <td>{{ formatValue(member.email) }}</td>
                <td>{{ formatDate(member.membershipStartDate) }}</td>
                <td>
                  <span class="status-badge" :class="member.active ? 'is-active' : 'is-inactive'">
                    {{ member.active ? 'Ativo' : 'Inativo' }}
                  </span>
                </td>
                <td>
                  <div class="actions-cell">
                    <button
                      type="button"
                      class="secondary-button"
                      :disabled="loadingDetailsId === member.id"
                      @click="openEditModal(member)"
                    >
                      {{ loadingDetailsId === member.id ? 'Abrindo...' : 'Editar' }}
                    </button>

                    <button
                      type="button"
                      class="secondary-button"
                      :disabled="togglingMemberId === member.id"
                      @click="handleToggleActive(member)"
                    >
                      {{
                        togglingMemberId === member.id
                          ? 'Salvando...'
                          : member.active
                            ? 'Inativar'
                            : 'Ativar'
                      }}
                    </button>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </template>
    </section>

    <MemberFormModal
      :is-open="isFormModalOpen"
      :mode="formMode"
      :member="selectedMember"
      :saving="isSaving"
      :clear-draft-signal="clearCreateDraftSignal"
      @close="closeFormModal"
      @save="handleSaveMember"
    />
  </section>
</template>

<style scoped>
.members-page {
  display: grid;
  gap: 1rem;
}

.page-actions,
.results-toolbar,
.primary-filter-row,
.filters-toolbar,
.member-card-header {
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
.members-mobile-list {
  display: grid;
  gap: 1rem;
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

input {
  width: 100%;
  padding: 0.9rem 1rem;
  border: 1px solid var(--color-border);
  border-radius: 0.95rem;
  background: rgba(255, 255, 255, 0.9);
  color: var(--color-ink);
  font: inherit;
}

input:focus {
  outline: none;
  border-color: var(--color-accent);
  box-shadow: 0 0 0 4px rgba(25, 95, 167, 0.12);
}

button {
  padding: 0.85rem 1.2rem;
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

.secondary-button {
  border: 1px solid var(--color-border);
  background: rgba(255, 255, 255, 0.92);
  color: var(--color-ink);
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

.filter-actions {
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

.results-hint {
  color: var(--color-muted);
  font-size: 0.92rem;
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

.empty-state-button {
  justify-self: center;
}

.member-card {
  display: grid;
  gap: 1rem;
  padding: 1rem;
  border: 1px solid rgba(30, 63, 107, 0.1);
  border-radius: 1.2rem;
  background: rgba(255, 255, 255, 0.96);
}

.member-card-main,
.member-card-side {
  display: grid;
  gap: 0.45rem;
}

.member-card-main strong {
  color: var(--color-ink);
  font-size: 1rem;
}

.member-card-main span {
  color: var(--color-muted);
}

.member-card-side {
  justify-items: end;
}

.mobile-actions {
  position: relative;
}

.icon-action-button {
  width: 2.5rem;
  min-width: 2.5rem;
  height: 2.5rem;
  padding: 0;
  border: 1px solid var(--color-border);
  border-radius: 0.85rem;
  background: rgba(255, 255, 255, 0.92);
  color: var(--color-ink);
  font-size: 1.2rem;
  line-height: 1;
}

.action-menu {
  position: absolute;
  top: calc(100% + 0.4rem);
  right: 0;
  z-index: 2;
  min-width: 10rem;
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

.member-card-details {
  display: grid;
  gap: 0.85rem;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  margin: 0;
}

.member-card-details dt {
  color: var(--color-muted);
  font-size: 0.78rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

.member-card-details dd {
  margin: 0.25rem 0 0;
  color: var(--color-ink);
  line-height: 1.5;
  word-break: break-word;
}

.members-desktop-table {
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
  padding: 0.4rem 0.75rem;
  border-radius: 999px;
  font-size: 0.88rem;
  font-weight: 700;
}

.status-badge.is-active {
  background: rgba(31, 145, 102, 0.12);
  color: #176f4e;
}

.status-badge.is-inactive {
  background: rgba(181, 54, 44, 0.12);
  color: #9f2f29;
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

  .page-actions > button,
  .primary-search-button {
    width: 100%;
  }

  .primary-filter-row,
  .filters-toolbar,
  .member-card-header {
    flex-direction: column;
    align-items: stretch;
  }

  .filters-toolbar {
    gap: 0.85rem;
  }

  .filter-actions {
    width: 100%;
  }

  .filter-actions > .secondary-button {
    flex: 1;
  }

  .member-card-side {
    justify-items: stretch;
  }

  .mobile-actions {
    justify-self: end;
  }

  .member-card-details {
    grid-template-columns: 1fr;
  }
}

@media (min-width: 961px) {
  .members-mobile-list {
    display: none;
  }

  .members-desktop-table {
    display: block;
  }

  .desktop-search-button {
    display: inline-flex;
  }

  .primary-search-button {
    display: none;
  }

  .filters-toolbar {
    justify-content: space-between;
  }
}
</style>
