<script setup>
import { computed, onBeforeUnmount, reactive, ref, watch } from 'vue'

import { getMembers } from '@/api/members'

const props = defineProps({
  isOpen: {
    type: Boolean,
    default: false,
  },
  mode: {
    type: String,
    default: 'create',
  },
  user: {
    type: Object,
    default: null,
  },
  saving: {
    type: Boolean,
    default: false,
  },
})

const emit = defineEmits(['close', 'save'])

const availableRoles = [
  {
    value: 'ROLE_ADMIN',
    label: 'Administrador',
    description: 'Acesso total ao sistema e as configuracoes administrativas.',
  },
  {
    value: 'ROLE_LEADER',
    label: 'Lider',
    description: 'Gerencia ministerios, reservas e necessidades de escala.',
  },
  {
    value: 'ROLE_MEMBER',
    label: 'Membro',
    description: 'Acessa agenda ministerial e escalas de servico.',
  },
]

const form = reactive({
  username: '',
  email: '',
  memberId: null,
  active: true,
  roles: [],
  password: '',
})

const allMembers = ref([])
const isLoadingMembers = ref(false)
const isMemberDropdownOpen = ref(false)
const memberSearch = ref('')
const memberFieldError = ref('')

const isEditMode = computed(() => props.mode === 'edit')
const title = computed(() => (isEditMode.value ? 'Editar usuario' : 'Novo usuario'))
const saveLabel = computed(() => (props.saving ? 'Salvando...' : 'Salvar'))
let previousBodyOverflow = ''

const filteredMembers = computed(() => {
  const normalizedQuery = memberSearch.value.trim().toLowerCase()
  const normalizedDigits = memberSearch.value.replace(/\D/g, '')

  if (!normalizedQuery) {
    return allMembers.value.slice(0, 12)
  }

  return allMembers.value
    .filter((member) => {
      const searchableText = `${member.fullName} ${member.cpf}`.toLowerCase()
      const memberDigits = String(member.cpf || '').replace(/\D/g, '')

      return searchableText.includes(normalizedQuery) || memberDigits.includes(normalizedDigits)
    })
    .slice(0, 12)
})

function normalizeRoles(roles) {
  if (!Array.isArray(roles)) {
    return []
  }

  return roles
    .map((role) => {
      const normalizedRole =
        typeof role === 'string' ? role : role?.name || role?.authority || role?.role || ''

      if (normalizedRole === 'ADMIN') {
        return 'ROLE_ADMIN'
      }

      if (normalizedRole === 'LEADER') {
        return 'ROLE_LEADER'
      }

      if (normalizedRole === 'MEMBER') {
        return 'ROLE_MEMBER'
      }

      return normalizedRole
    })
    .filter(Boolean)
}

function buildRolesPayload() {
  return [...new Set(form.roles)].filter(Boolean)
}

function getRoleCheckedState(roleValue) {
  return form.roles.includes(roleValue)
}

function toggleRole(roleValue) {
  if (form.roles.includes(roleValue)) {
    form.roles = form.roles.filter((role) => role !== roleValue)
    return
  }

  form.roles = [...form.roles, roleValue]
}

function normalizeRoleLabel(roleValue) {
  const matchedRole = availableRoles.find((role) => role.value === roleValue)
  return matchedRole?.label || roleValue
}

function normalizeMemberId(value) {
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

function normalizeMember(member) {
  return {
    ...member,
    id: normalizeMemberId(member?.id ?? member?.memberId),
    fullName: member?.fullName || member?.memberName || 'Membro sem nome',
    cpf: String(member?.cpf || member?.memberCpf || ''),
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

function formatMemberLabel(member) {
  return `${member.fullName} - CPF ${formatCpf(member.cpf)}`
}

function clearMemberSelectionState() {
  form.memberId = null
  memberSearch.value = ''
  memberFieldError.value = ''
  isMemberDropdownOpen.value = false
}

function syncSelectedMemberLabel() {
  const normalizedUserMemberId = normalizeMemberId(props.user?.memberId)

  if (!form.memberId) {
    memberSearch.value = ''
    return
  }

  if (
    isEditMode.value &&
    props.user &&
    normalizedUserMemberId &&
    normalizedUserMemberId === form.memberId
  ) {
    memberSearch.value = formatMemberLabel({
      id: form.memberId,
      fullName: props.user?.memberName || 'Membro sem nome',
      cpf: props.user?.memberCpf || '-',
    })
    return
  }

  const selectedMember = allMembers.value.find((member) => member.id === form.memberId)
  memberSearch.value = selectedMember ? formatMemberLabel(selectedMember) : ''
}

async function loadMembers() {
  isLoadingMembers.value = true
  memberFieldError.value = ''

  try {
    const data = await getMembers({ size: 1000 })
    allMembers.value = extractMembers(data)
      .map(normalizeMember)
      .filter((member) => member.id)
      .sort((left, right) => left.fullName.localeCompare(right.fullName, 'pt-BR'))
    syncSelectedMemberLabel()
  } catch {
    allMembers.value = []
    memberFieldError.value = 'Nao foi possivel carregar os membros para vinculo.'
  } finally {
    isLoadingMembers.value = false
  }
}

function resetForm() {
  const isEditingExistingUser = isEditMode.value && Boolean(props.user)

  form.username = isEditingExistingUser ? props.user?.username || '' : ''
  form.email = isEditingExistingUser ? props.user?.email || '' : ''
  form.memberId = isEditingExistingUser ? normalizeMemberId(props.user?.memberId) : null
  form.active = isEditingExistingUser ? props.user?.active ?? true : true
  form.roles = isEditingExistingUser ? normalizeRoles(props.user?.roles) : []
  form.password = ''

  clearMemberSelectionState()

  if (isEditingExistingUser) {
    form.memberId = normalizeMemberId(props.user?.memberId)
    syncSelectedMemberLabel()
  }
}

function handleMemberSearchInput(event) {
  memberSearch.value = event.target.value
  form.memberId = null
  memberFieldError.value = ''
  isMemberDropdownOpen.value = true
}

function handleMemberSearchFocus() {
  isMemberDropdownOpen.value = true
}

function handleMemberSearchBlur() {
  window.setTimeout(() => {
    isMemberDropdownOpen.value = false
    syncSelectedMemberLabel()
  }, 120)
}

function selectMember(member) {
  form.memberId = member.id
  memberSearch.value = formatMemberLabel(member)
  memberFieldError.value = ''
  isMemberDropdownOpen.value = false
}

function handleSubmit() {
  if (!form.memberId) {
    memberFieldError.value = 'Selecione o membro vinculado ao usuario.'
    isMemberDropdownOpen.value = true
    return
  }

  const payload = {
    username: form.username.trim(),
    email: form.email.trim(),
    memberId: Number(form.memberId),
    active: form.active,
    roles: buildRolesPayload(),
  }

  if (!isEditMode.value) {
    payload.password = form.password
  }

  emit('save', payload)
}

function lockBodyScroll() {
  if (typeof document === 'undefined') {
    return
  }

  previousBodyOverflow = document.body.style.overflow
  document.body.style.overflow = 'hidden'
}

function unlockBodyScroll() {
  if (typeof document === 'undefined') {
    return
  }

  document.body.style.overflow = previousBodyOverflow
}

watch(
  () => [props.isOpen, props.mode, props.user],
  () => {
    if (props.isOpen) {
      resetForm()
      loadMembers()
    }
  },
  { immediate: true },
)

watch(
  () => props.isOpen,
  (isOpen) => {
    if (isOpen) {
      lockBodyScroll()
      return
    }

    unlockBodyScroll()
  },
  { immediate: true },
)

onBeforeUnmount(() => {
  unlockBodyScroll()
})
</script>

<template>
  <div v-if="isOpen" class="modal-backdrop" @click.self="emit('close')">
    <section class="modal-card">
      <header class="modal-header">
        <div class="modal-title">
          <h2>{{ title }}</h2>
          <p>Preencha os dados do usuario e defina os perfis de acesso.</p>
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

      <form class="modal-body" @submit.prevent="handleSubmit">
        <section class="fields-grid">
          <label class="field">
            <span>Username</span>
            <input v-model="form.username" type="text" placeholder="Digite o username" required />
          </label>

          <label class="field">
            <span>Email</span>
            <input v-model="form.email" type="email" placeholder="Digite o email" required />
          </label>
        </section>

        <label class="field">
          <span>Membro vinculado</span>

          <div class="searchable-dropdown">
            <input
              :value="memberSearch"
              type="text"
              placeholder="Busque por nome ou CPF"
              required
              @focus="handleMemberSearchFocus"
              @input="handleMemberSearchInput"
              @blur="handleMemberSearchBlur"
            />

            <div v-if="isMemberDropdownOpen" class="dropdown-panel">
              <div v-if="isLoadingMembers" class="dropdown-state">Carregando membros...</div>

              <div v-else-if="!filteredMembers.length" class="dropdown-state">
                Nenhum membro encontrado.
              </div>

              <button
                v-for="member in filteredMembers"
                v-else
                :key="member.id"
                type="button"
                class="dropdown-option"
                @mousedown.prevent="selectMember(member)"
              >
                {{ formatMemberLabel(member) }}
              </button>
            </div>
          </div>

          <small v-if="memberFieldError" class="field-error">{{ memberFieldError }}</small>
        </label>

        <label v-if="!isEditMode" class="field">
          <span>Senha inicial</span>
          <input
            v-model="form.password"
            type="password"
            placeholder="Defina a senha inicial"
            minlength="6"
            required
          />
        </label>

        <section class="settings-card">
          <label class="toggle-row">
            <div class="toggle-copy">
              <strong>Usuario ativo</strong>
              <p>Desative apenas quando precisar bloquear o acesso sem excluir o cadastro.</p>
            </div>

            <input v-model="form.active" type="checkbox" />
          </label>
        </section>

        <section class="roles-card">
          <div class="section-header">
            <strong>Perfis de acesso</strong>
            <p>Voce pode combinar mais de um perfil no mesmo usuario.</p>
          </div>

          <label
            v-for="role in availableRoles"
            :key="role.value"
            class="role-option"
            :class="{ 'is-selected': getRoleCheckedState(role.value) }"
          >
            <input
              :checked="getRoleCheckedState(role.value)"
              type="checkbox"
              :value="role.value"
              @change="toggleRole(role.value)"
            />

            <div class="role-copy">
              <strong>{{ role.label }}</strong>
              <small>{{ role.description }}</small>
            </div>
          </label>

          <small v-if="form.roles.length" class="roles-summary">
            Perfis selecionados: {{ form.roles.map(normalizeRoleLabel).join(', ') }}
          </small>
        </section>
      </form>

      <footer class="modal-actions">
        <button type="button" class="ghost-button" @click="emit('close')">Cancelar</button>
        <button type="button" :disabled="saving" @click="handleSubmit">
          {{ saveLabel }}
        </button>
      </footer>
    </section>
  </div>
</template>

<style scoped>
.modal-backdrop {
  position: fixed;
  inset: 0;
  z-index: 40;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1rem;
  overflow: hidden;
  background: rgba(19, 24, 35, 0.45);
  backdrop-filter: blur(6px);
}

.modal-card {
  width: min(100%, 680px);
  max-height: calc(100vh - 2rem);
  display: flex;
  flex-direction: column;
  gap: 0.85rem;
  padding: 1rem;
  overflow: hidden;
  border: 1px solid var(--color-border);
  border-radius: 1.5rem;
  background: rgba(255, 255, 255, 0.98);
  box-shadow: 0 24px 60px rgba(30, 37, 52, 0.18);
}

.modal-header,
.toggle-row,
.modal-actions {
  display: flex;
  align-items: start;
  justify-content: space-between;
  gap: 1rem;
}

.modal-title {
  display: grid;
  gap: 0.24rem;
}

.modal-title h2,
.modal-title p,
.toggle-copy p {
  margin: 0;
}

.modal-title h2,
.section-header strong,
.toggle-copy strong {
  color: var(--color-ink);
}

.modal-title p,
.section-header p,
.toggle-copy p,
.role-copy small {
  color: var(--color-muted);
  line-height: 1.6;
}

.modal-body,
.fields-grid,
.field,
.settings-card,
.roles-card,
.section-header {
  display: grid;
  gap: 0.9rem;
}

.modal-body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding-right: 0.2rem;
  overscroll-behavior: contain;
}

.fields-grid {
  grid-template-columns: repeat(2, minmax(0, 1fr));
}

.field span {
  color: var(--color-ink);
  font-size: 0.92rem;
  font-weight: 600;
}

input[type='text'],
input[type='email'],
input[type='password'] {
  width: 100%;
  padding: 0.82rem 0.95rem;
  border: 1px solid var(--color-border);
  border-radius: 0.95rem;
  background: rgba(255, 255, 255, 0.9);
  color: var(--color-ink);
  font: inherit;
}

input[type='text']:focus,
input[type='email']:focus,
input[type='password']:focus {
  outline: none;
  border-color: #195fa7;
  box-shadow: 0 0 0 4px rgba(25, 95, 167, 0.12);
}

.searchable-dropdown {
  position: relative;
}

.dropdown-panel {
  position: absolute;
  top: calc(100% + 0.45rem);
  left: 0;
  right: 0;
  z-index: 3;
  display: grid;
  gap: 0.35rem;
  max-height: 240px;
  padding: 0.5rem;
  overflow-y: auto;
  border: 1px solid var(--color-border);
  border-radius: 1rem;
  background: rgba(255, 255, 255, 0.98);
  box-shadow: 0 18px 35px rgba(30, 37, 52, 0.12);
}

.dropdown-option,
.dropdown-state {
  width: 100%;
  padding: 0.72rem 0.82rem;
  border-radius: 0.85rem;
  font: inherit;
  text-align: left;
}

.dropdown-option {
  border: 1px solid rgba(30, 63, 107, 0.1);
  background: rgba(255, 255, 255, 0.92);
  color: var(--color-ink);
  cursor: pointer;
}

.dropdown-option:hover {
  transform: none;
  border-color: rgba(25, 95, 167, 0.28);
  background: rgba(240, 247, 255, 0.94);
}

.dropdown-state {
  color: var(--color-muted);
  background: rgba(247, 249, 252, 0.88);
}

.field-error {
  color: #9f2f29;
  font-size: 0.88rem;
  font-weight: 600;
}

.settings-card,
.roles-card {
  padding: 0.92rem;
  border: 1px solid rgba(30, 63, 107, 0.1);
  border-radius: 1rem;
  background: rgba(247, 249, 252, 0.68);
}

.toggle-row {
  align-items: center;
}

.toggle-copy {
  display: grid;
  gap: 0.18rem;
}

.toggle-row input {
  width: 1.05rem;
  height: 1.05rem;
  accent-color: #195fa7;
}

.role-option {
  display: flex;
  align-items: start;
  gap: 0.75rem;
  padding: 0.82rem 0.9rem;
  border: 1px solid rgba(30, 63, 107, 0.1);
  border-radius: 1rem;
  background: rgba(255, 255, 255, 0.92);
}

.role-option.is-selected {
  border-color: rgba(25, 95, 167, 0.28);
  background: rgba(240, 247, 255, 0.94);
}

.role-option input {
  width: 1rem;
  height: 1rem;
  margin-top: 0.2rem;
  accent-color: #195fa7;
}

.role-copy {
  display: grid;
  gap: 0.2rem;
}

.role-copy strong {
  color: var(--color-ink);
}

.roles-summary {
  color: var(--color-muted);
  font-size: 0.84rem;
  line-height: 1.5;
}

.modal-actions {
  flex-shrink: 0;
  justify-content: end;
  padding-top: 0.15rem;
}

button {
  padding: 0.78rem 1.05rem;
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

.ghost-button,
.icon-close-button {
  border: 1px solid var(--color-border);
  background: rgba(255, 255, 255, 0.92);
  color: var(--color-ink);
}

.icon-close-button {
  width: 2rem;
  min-width: 2rem;
  height: 2rem;
  padding: 0;
  border-radius: 0.75rem;
  font-size: 0.8rem;
}

@media (max-width: 760px) {
  .modal-backdrop {
    align-items: flex-end;
    padding: 0.75rem;
  }

  .modal-card {
    width: 100%;
    max-height: calc(100vh - 0.75rem);
    padding: 0.95rem;
    border-bottom-right-radius: 0;
    border-bottom-left-radius: 0;
  }

  .fields-grid {
    grid-template-columns: 1fr;
  }

  .toggle-row,
  .modal-actions {
    flex-direction: column;
    align-items: stretch;
  }

  .modal-actions button,
  .ghost-button {
    width: 100%;
  }
}
</style>
