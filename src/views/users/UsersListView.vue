<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'

import UserFormModal from '@/components/users/UserFormModal.vue'
import UserMenuPermissionsModal from '@/components/users/UserMenuPermissionsModal.vue'
import UserPasswordModal from '@/components/users/UserPasswordModal.vue'
import { normalizeMenuPermissions } from '@/constants/menuPermissions'
import {
  createUser,
  getUserById,
  getUserMenuPermissions,
  getUsers,
  updateUser,
  updateUserActive,
  updateUserMenuPermissions,
  updateUserPassword,
} from '@/api/users'
import { useAuthStore } from '@/stores/auth'

const authStore = useAuthStore()
const users = ref([])
const isLoading = ref(false)
const isSavingForm = ref(false)
const isSavingPassword = ref(false)
const isSavingPermissions = ref(false)
const loadingDetailsId = ref(null)
const loadingPermissionsId = ref(null)
const togglingUserId = ref(null)
const activeActionMenuId = ref(null)
const feedback = ref(null)

const isFormModalOpen = ref(false)
const formMode = ref('create')
const selectedUser = ref(null)
const isPasswordModalOpen = ref(false)
const isPermissionsModalOpen = ref(false)
const selectedUserMenuPermissions = ref([])

let feedbackTimer

const authenticatedUser = computed(() => authStore.user)
const isAdmin = computed(() => authStore.isAdmin)
const resultCountLabel = computed(() =>
  `${users.value.length} ${users.value.length === 1 ? 'usuario encontrado' : 'usuarios encontrados'}`,
)

function normalizeRole(role) {
  if (typeof role === 'string') {
    return role
  }

  return role?.name || role?.authority || role?.role || ''
}

function normalizeRoles(roles) {
  if (!Array.isArray(roles)) {
    return []
  }

  return roles.map(normalizeRole).filter(Boolean)
}

function normalizeId(value) {
  const normalizedId = Number(value)
  return Number.isFinite(normalizedId) && normalizedId > 0 ? normalizedId : null
}

function formatCpf(value) {
  const digits = String(value || '').replace(/\D/g, '')

  if (digits.length !== 11) {
    return value || '-'
  }

  return digits.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4')
}

function normalizeUser(user) {
  return {
    ...user,
    id: normalizeId(user?.id),
    memberId: normalizeId(user?.memberId),
    username: String(user?.username || '').trim() || 'Usuario sem username',
    email: String(user?.email || '').trim() || 'Email nao informado',
    memberName: String(user?.memberName || '').trim() || 'Membro nao vinculado',
    memberCpf: String(user?.memberCpf || '').trim(),
    active: Boolean(user?.active),
    roles: normalizeRoles(user?.roles),
  }
}

function extractUsers(data) {
  if (Array.isArray(data)) {
    return data
  }

  if (Array.isArray(data?.content)) {
    return data.content
  }

  return []
}

function getRoleLabel(role) {
  const labels = {
    ROLE_ADMIN: 'Administrador',
    ROLE_LEADER: 'Lider',
    ROLE_MEMBER: 'Membro',
  }

  return labels[normalizeRole(role)] || normalizeRole(role) || 'Perfil'
}

function getErrorMessage(error, fallbackMessage) {
  return error?.response?.data?.message || error?.message || fallbackMessage
}

function isCurrentUser(user) {
  if (!authenticatedUser.value || !user) {
    return false
  }

  if (authenticatedUser.value.id && user.id) {
    return authenticatedUser.value.id === user.id
  }

  return authenticatedUser.value.username === user.username
}

function formatLinkedMember(user) {
  if (!user?.memberId) {
    return 'Membro nao vinculado'
  }

  if (!user?.memberCpf) {
    return user.memberName
  }

  return `${user.memberName} - CPF ${formatCpf(user.memberCpf)}`
}

function setFeedback(type, text) {
  feedback.value = { type, text }

  window.clearTimeout(feedbackTimer)
  feedbackTimer = window.setTimeout(() => {
    feedback.value = null
  }, 4000)
}

async function fetchUsers() {
  isLoading.value = true
  activeActionMenuId.value = null

  try {
    const data = await getUsers()
    users.value = extractUsers(data).map(normalizeUser)
  } catch (error) {
    setFeedback('error', getErrorMessage(error, 'Nao foi possivel carregar os usuarios.'))
  } finally {
    isLoading.value = false
  }
}

function openCreateModal() {
  formMode.value = 'create'
  selectedUser.value = null
  isFormModalOpen.value = true
}

async function openEditModal(user) {
  activeActionMenuId.value = null
  loadingDetailsId.value = user.id

  try {
    const data = await getUserById(user.id)
    selectedUser.value = normalizeUser(data)
    formMode.value = 'edit'
    isFormModalOpen.value = true
  } catch (error) {
    setFeedback('error', getErrorMessage(error, 'Nao foi possivel carregar o usuario.'))
  } finally {
    loadingDetailsId.value = null
  }
}

function closeFormModal() {
  isFormModalOpen.value = false
  selectedUser.value = null
}

function openPasswordModal(user) {
  activeActionMenuId.value = null
  selectedUser.value = user
  isPasswordModalOpen.value = true
}

function closePasswordModal() {
  isPasswordModalOpen.value = false
  selectedUser.value = null
}

async function openPermissionsModal(user) {
  activeActionMenuId.value = null
  loadingPermissionsId.value = user.id

  try {
    const data = await getUserMenuPermissions(user.id)
    selectedUser.value = user
    selectedUserMenuPermissions.value = normalizeMenuPermissions(data)
    isPermissionsModalOpen.value = true
  } catch (error) {
    setFeedback('error', getErrorMessage(error, 'Nao foi possivel carregar as permissoes do usuario.'))
  } finally {
    loadingPermissionsId.value = null
  }
}

function closePermissionsModal() {
  isPermissionsModalOpen.value = false
  selectedUserMenuPermissions.value = []
  selectedUser.value = null
}

async function handleSaveUser(payload) {
  isSavingForm.value = true

  try {
    if (formMode.value === 'create') {
      await createUser(payload)
      setFeedback('success', 'Usuario criado com sucesso.')
    } else {
      await updateUser(selectedUser.value.id, payload)
      setFeedback('success', 'Usuario atualizado com sucesso.')
    }

    closeFormModal()
    await fetchUsers()
  } catch (error) {
    setFeedback('error', getErrorMessage(error, 'Nao foi possivel salvar o usuario.'))
  } finally {
    isSavingForm.value = false
  }
}

async function handleToggleActive(user) {
  activeActionMenuId.value = null
  togglingUserId.value = user.id

  try {
    await updateUserActive(user.id, { active: !user.active })
    setFeedback('success', `Usuario ${user.active ? 'inativado' : 'ativado'} com sucesso.`)
    await fetchUsers()
  } catch (error) {
    setFeedback('error', getErrorMessage(error, 'Nao foi possivel atualizar o status do usuario.'))
  } finally {
    togglingUserId.value = null
  }
}

async function handleSavePassword(payload) {
  isSavingPassword.value = true

  try {
    await updateUserPassword(selectedUser.value.id, payload)
    setFeedback('success', 'Senha atualizada com sucesso.')
    closePasswordModal()
  } catch (error) {
    setFeedback('error', getErrorMessage(error, 'Nao foi possivel atualizar a senha.'))
  } finally {
    isSavingPassword.value = false
  }
}

async function handleSaveMenuPermissions(payload) {
  if (!selectedUser.value?.id) {
    return
  }

  isSavingPermissions.value = true

  try {
    await updateUserMenuPermissions(selectedUser.value.id, payload)

    if (isCurrentUser(selectedUser.value)) {
      try {
        await authStore.fetchMyMenuPermissions()
      } catch {
        // Preserve the successful main flow if local permission refresh fails.
      }
    }

    setFeedback('success', 'Permissoes de menu atualizadas com sucesso.')
    closePermissionsModal()
  } catch (error) {
    setFeedback('error', getErrorMessage(error, 'Nao foi possivel atualizar as permissoes de menu.'))
  } finally {
    isSavingPermissions.value = false
  }
}

function toggleActionMenu(userId) {
  activeActionMenuId.value = activeActionMenuId.value === userId ? null : userId
}

function closeActionMenuOnOutsideClick(event) {
  const target = event.target

  if (!(target instanceof Element)) {
    return
  }

  if (!target.closest('.user-card-actions')) {
    activeActionMenuId.value = null
  }
}

onMounted(() => {
  fetchUsers()
  window.addEventListener('click', closeActionMenuOnOutsideClick)
})

onBeforeUnmount(() => {
  window.clearTimeout(feedbackTimer)
  window.removeEventListener('click', closeActionMenuOnOutsideClick)
})
</script>

<template>
  <section class="users-page">
    <div class="page-actions">
      <button type="button" class="primary-button" @click="openCreateModal">Novo usuario</button>
    </div>

    <p v-if="feedback" class="feedback-message" :class="feedback.type">
      {{ feedback.text }}
    </p>

    <section class="results-card">
      <div class="results-toolbar">
        <strong>{{ resultCountLabel }}</strong>
      </div>

      <div v-if="isLoading" class="empty-state">
        <strong>Carregando usuarios...</strong>
        <p>Estamos buscando os dados atualizados da base.</p>
      </div>

      <div v-else-if="!users.length" class="empty-state">
        <strong>Nenhum usuario encontrado</strong>
        <p>Cadastre um novo usuario para comecar a organizar os acessos do sistema.</p>
      </div>

      <div v-else class="users-grid">
        <article v-for="user in users" :key="user.id" class="user-card">
          <div class="user-card-top">
            <div class="user-identity">
              <strong>{{ user.username }}</strong>
              <p>{{ user.email }}</p>
            </div>

            <div class="user-card-actions">
              <button
                type="button"
                class="icon-action-button"
                :aria-expanded="activeActionMenuId === user.id ? 'true' : 'false'"
                @click.stop="toggleActionMenu(user.id)"
              >
                &#8942;
              </button>

              <div v-if="activeActionMenuId === user.id" class="action-menu">
                <button
                  type="button"
                  class="action-menu-item"
                  :disabled="loadingDetailsId === user.id"
                  @click="openEditModal(user)"
                >
                  {{ loadingDetailsId === user.id ? 'Abrindo...' : 'Editar' }}
                </button>

                <button
                  type="button"
                  class="action-menu-item"
                  :disabled="togglingUserId === user.id || isCurrentUser(user)"
                  @click="handleToggleActive(user)"
                >
                  {{
                    isCurrentUser(user)
                      ? 'Seu usuario'
                      : togglingUserId === user.id
                        ? 'Salvando...'
                        : user.active
                          ? 'Inativar'
                          : 'Ativar'
                  }}
                </button>

                <button
                  type="button"
                  class="action-menu-item"
                  @click="openPasswordModal(user)"
                >
                  Trocar senha
                </button>

                <button
                  v-if="isAdmin"
                  type="button"
                  class="action-menu-item"
                  :disabled="loadingPermissionsId === user.id"
                  @click="openPermissionsModal(user)"
                >
                  {{ loadingPermissionsId === user.id ? 'Abrindo...' : 'Permissoes' }}
                </button>
              </div>
            </div>
          </div>

          <div class="user-card-body">
            <p class="linked-member">
              <span>Membro vinculado:</span>
              {{ formatLinkedMember(user) }}
            </p>
          </div>

          <div class="user-card-footer">
            <span class="status-badge" :class="user.active ? 'is-active' : 'is-inactive'">
              {{ user.active ? 'Ativo' : 'Inativo' }}
            </span>

            <span
              v-for="role in user.roles"
              :key="`${user.id}-${role}`"
              class="role-badge"
            >
              {{ getRoleLabel(role) }}
            </span>

            <span v-if="!user.roles.length" class="role-badge is-empty">Sem perfis</span>
          </div>
        </article>
      </div>
    </section>

    <UserFormModal
      :is-open="isFormModalOpen"
      :mode="formMode"
      :user="selectedUser"
      :saving="isSavingForm"
      @close="closeFormModal"
      @save="handleSaveUser"
    />

    <UserPasswordModal
      :is-open="isPasswordModalOpen"
      :user="selectedUser"
      :saving="isSavingPassword"
      @close="closePasswordModal"
      @save="handleSavePassword"
    />

    <UserMenuPermissionsModal
      :is-open="isPermissionsModalOpen"
      :user="selectedUser"
      :saving="isSavingPermissions"
      :menu-permissions="selectedUserMenuPermissions"
      @close="closePermissionsModal"
      @save="handleSaveMenuPermissions"
    />
  </section>
</template>

<style scoped>
.users-page {
  display: grid;
  gap: 1rem;
}

.page-actions,
.results-toolbar,
.user-card-top {
  display: flex;
  align-items: start;
  justify-content: space-between;
  gap: 1rem;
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

.users-grid {
  display: grid;
  gap: 0.85rem;
  grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
}

.user-card {
  position: relative;
  display: grid;
  gap: 0.72rem;
  padding: 1rem;
  border: 1px solid rgba(30, 63, 107, 0.1);
  border-radius: 1.2rem;
  background: #ffffff;
  box-shadow: 0 10px 24px rgba(24, 33, 52, 0.04);
}

.user-identity {
  display: grid;
  gap: 0.18rem;
  min-width: 0;
  padding-right: 2.3rem;
}

.user-identity strong {
  color: var(--color-ink);
  font-size: 1rem;
  font-weight: 700;
  line-height: 1.25;
  word-break: break-word;
}

.user-identity p,
.linked-member {
  margin: 0;
  color: var(--color-muted);
  line-height: 1.45;
}

.user-identity p {
  font-size: 0.88rem;
  word-break: break-word;
}

.linked-member {
  font-size: 0.88rem;
}

.linked-member span {
  color: var(--color-ink);
  font-weight: 600;
}

.user-card-body {
  min-width: 0;
}

.user-card-footer {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem;
  align-items: center;
  margin-top: auto;
}

.user-card-actions {
  position: absolute;
  top: 0.9rem;
  right: 0.9rem;
  z-index: 1;
}

.icon-action-button {
  width: 1.85rem;
  min-width: 1.85rem;
  height: 1.85rem;
  padding: 0;
  border: 1px solid rgba(30, 63, 107, 0.12);
  border-radius: 0.7rem;
  background: rgba(255, 255, 255, 0.94);
  color: var(--color-muted);
  font-size: 0.82rem;
  line-height: 1;
}

.icon-action-button:hover:not(:disabled) {
  border-color: rgba(25, 95, 167, 0.18);
  background: rgba(240, 247, 255, 0.9);
  color: var(--color-ink);
  transform: none;
}

.action-menu {
  position: absolute;
  top: calc(100% + 0.45rem);
  right: 0;
  z-index: 2;
  min-width: 11rem;
  display: grid;
  padding: 0.3rem;
  border: 1px solid rgba(30, 63, 107, 0.12);
  border-radius: 0.95rem;
  background: rgba(255, 255, 255, 0.99);
  box-shadow: 0 18px 38px rgba(24, 33, 52, 0.12);
}

.action-menu-item {
  padding: 0.72rem 0.82rem;
  border: none;
  border-radius: 0.75rem;
  background: transparent;
  color: var(--color-ink);
  font: inherit;
  font-weight: 500;
  text-align: left;
  cursor: pointer;
}

.action-menu-item:hover:not(:disabled) {
  background: rgba(25, 95, 167, 0.08);
  transform: none;
}

.status-badge,
.role-badge {
  display: inline-flex;
  align-items: center;
  width: fit-content;
  padding: 0.3rem 0.56rem;
  border-radius: 999px;
  font-size: 0.74rem;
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

.role-badge {
  background: rgba(25, 95, 167, 0.08);
  color: #195fa7;
}

.role-badge.is-empty {
  background: rgba(104, 116, 136, 0.12);
  color: var(--color-muted);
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
    opacity 0.2s ease,
    background-color 0.2s ease,
    border-color 0.2s ease,
    color 0.2s ease;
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

@media (max-width: 760px) {
  .page-actions {
    justify-content: stretch;
  }

  .page-actions > .primary-button {
    width: 100%;
  }

  .results-card {
    padding: 1rem;
  }

  .users-grid {
    grid-template-columns: 1fr;
  }

  .user-card {
    padding: 0.92rem;
  }

  .user-card-actions {
    top: 0.82rem;
    right: 0.82rem;
  }
}

@media (min-width: 1180px) {
  .users-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>
