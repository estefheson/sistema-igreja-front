<script setup>
import { computed, ref, watch } from 'vue'

import { buildNavigationGroups } from '@/constants/menuPermissions'

const props = defineProps({
  isOpen: {
    type: Boolean,
    default: false,
  },
  user: {
    type: Object,
    default: null,
  },
  saving: {
    type: Boolean,
    default: false,
  },
  menuPermissions: {
    type: Array,
    default: () => [],
  },
})

const emit = defineEmits(['close', 'save'])

const selectedMenuKeys = ref([])

const hasMemberRole = computed(() =>
  Array.isArray(props.user?.roles)
    ? props.user.roles.some((role) => String(role).trim().toUpperCase() === 'ROLE_MEMBER')
    : false,
)

const permissionGroups = computed(() =>
  buildNavigationGroups(() => true).map((group) => ({
    ...group,
    items: group.items.map((item) => ({
      ...item,
      disabled: item.key === 'SERVICE_SCALES' && hasMemberRole.value,
    })),
  })),
)

const selectedCount = computed(() => selectedMenuKeys.value.length)

function syncPermissions() {
  const nextPermissions = Array.isArray(props.menuPermissions) ? [...props.menuPermissions] : []

  if (hasMemberRole.value && !nextPermissions.includes('SERVICE_SCALES')) {
    nextPermissions.push('SERVICE_SCALES')
  }

  selectedMenuKeys.value = [...new Set(nextPermissions)]
}

function isChecked(menuKey) {
  return selectedMenuKeys.value.includes(menuKey)
}

function toggleMenuPermission(menuKey, disabled = false) {
  if (disabled) {
    return
  }

  if (selectedMenuKeys.value.includes(menuKey)) {
    selectedMenuKeys.value = selectedMenuKeys.value.filter((key) => key !== menuKey)
    return
  }

  selectedMenuKeys.value = [...selectedMenuKeys.value, menuKey]
}

function handleSubmit() {
  emit('save', {
    menuKeys: [...new Set(selectedMenuKeys.value)],
  })
}

watch(
  () => [props.isOpen, props.menuPermissions, props.user],
  ([isOpen]) => {
    if (isOpen) {
      syncPermissions()
    }
  },
  { immediate: true },
)
</script>

<template>
  <div v-if="isOpen && user" class="modal-backdrop" @click.self="emit('close')">
    <section class="modal-card">
      <header class="modal-header">
        <div class="modal-title">
          <h2>Permissoes</h2>
          <p>Defina quais menus este usuario pode visualizar na navegacao.</p>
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
        <section class="summary-card">
          <article class="summary-item">
            <span>Usuario</span>
            <strong>{{ user.username || 'Nao informado' }}</strong>
          </article>

          <article class="summary-item">
            <span>Membro vinculado</span>
            <strong>{{ user.memberName || 'Membro nao vinculado' }}</strong>
          </article>

          <article class="summary-item">
            <span>Menus selecionados</span>
            <strong>{{ selectedCount }}</strong>
          </article>
        </section>

        <p v-if="hasMemberRole" class="support-banner">
          Escalas de servico fica liberado automaticamente para usuarios com perfil Membro.
        </p>

        <section
          v-for="group in permissionGroups"
          :key="group.title"
          class="permissions-group"
        >
          <div class="group-header">
            <strong>{{ group.title }}</strong>
          </div>

          <div class="permission-list">
            <label
              v-for="item in group.items"
              :key="item.key"
              class="permission-option"
              :class="{ 'is-disabled': item.disabled, 'is-selected': isChecked(item.key) }"
            >
              <input
                :checked="isChecked(item.key)"
                :disabled="item.disabled"
                type="checkbox"
                @change="toggleMenuPermission(item.key, item.disabled)"
              />

              <div class="permission-copy">
                <span>{{ item.label }}</span>
                <small>{{ item.description }}</small>
              </div>
            </label>
          </div>
        </section>
      </div>

      <footer class="modal-actions">
        <button type="button" class="ghost-button" @click="emit('close')">Cancelar</button>
        <button type="button" :disabled="saving" @click="handleSubmit">
          {{ saving ? 'Salvando...' : 'Salvar permissoes' }}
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
  background: rgba(19, 24, 35, 0.45);
  backdrop-filter: blur(6px);
}

.modal-card {
  width: min(100%, 760px);
  max-height: calc(100vh - 2rem);
  display: grid;
  grid-template-rows: auto minmax(0, 1fr) auto;
  gap: 1rem;
  padding: 1.25rem;
  overflow: hidden;
  border: 1px solid var(--color-border);
  border-radius: 1.5rem;
  background: rgba(255, 255, 255, 0.98);
  box-shadow: 0 24px 60px rgba(30, 37, 52, 0.18);
}

.modal-header,
.modal-actions {
  display: flex;
  align-items: start;
  justify-content: space-between;
  gap: 1rem;
}

.modal-title {
  display: grid;
  gap: 0.3rem;
}

.modal-title h2,
.modal-title p {
  margin: 0;
}

.modal-title h2,
.summary-item strong,
.group-header strong {
  color: var(--color-ink);
}

.modal-title p,
.support-banner,
.permission-copy small {
  color: var(--color-muted);
  line-height: 1.6;
}

.modal-body,
.summary-card,
.permission-list,
.permissions-group {
  display: grid;
  gap: 0.85rem;
}

.modal-body {
  min-height: 0;
  overflow-y: auto;
  padding-right: 0.15rem;
}

.summary-card {
  grid-template-columns: repeat(3, minmax(0, 1fr));
}

.summary-item,
.permission-option,
.support-banner {
  border: 1px solid rgba(30, 63, 107, 0.1);
  border-radius: 1rem;
  background: rgba(255, 255, 255, 0.92);
}

.summary-item {
  display: grid;
  gap: 0.3rem;
  padding: 0.95rem 1rem;
}

.summary-item span,
.permission-copy span {
  color: var(--color-ink);
  font-size: 0.94rem;
  font-weight: 600;
}

.support-banner {
  margin: 0;
  padding: 0.95rem 1rem;
  background: rgba(240, 247, 255, 0.82);
}

.permission-option {
  display: flex;
  align-items: start;
  gap: 0.75rem;
  padding: 0.9rem 1rem;
}

.permission-option.is-selected {
  border-color: rgba(25, 95, 167, 0.28);
  background: rgba(240, 247, 255, 0.94);
}

.permission-option input {
  width: 1rem;
  height: 1rem;
  margin-top: 0.2rem;
  accent-color: #195fa7;
}

.permission-option.is-disabled {
  opacity: 0.82;
}

.permission-copy {
  display: grid;
  gap: 0.2rem;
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

.ghost-button,
.icon-close-button {
  border: 1px solid var(--color-border);
  background: rgba(255, 255, 255, 0.92);
  color: var(--color-ink);
}

.icon-close-button {
  width: 2.4rem;
  min-width: 2.4rem;
  height: 2.4rem;
  padding: 0;
  border-radius: 0.85rem;
  font-size: 0.92rem;
}

@media (max-width: 760px) {
  .modal-backdrop {
    align-items: flex-end;
    padding: 0.75rem;
  }

  .modal-card {
    width: 100%;
    max-height: calc(100vh - 0.75rem);
    border-bottom-right-radius: 0;
    border-bottom-left-radius: 0;
  }

  .summary-card {
    grid-template-columns: 1fr;
  }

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
