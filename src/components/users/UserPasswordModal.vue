<script setup>
import { computed, ref, watch } from 'vue'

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
  mode: {
    type: String,
    default: 'admin',
  },
  feedback: {
    type: Object,
    default: null,
  },
})

const emit = defineEmits(['close', 'save'])

const currentPassword = ref('')
const password = ref('')
const confirmPassword = ref('')
const validationMessage = ref('')

const isSelfMode = computed(() => props.mode === 'self')
const modalTitle = computed(() => (isSelfMode.value ? 'Alterar minha senha' : 'Trocar senha'))
const supportText = computed(() =>
  isSelfMode.value
    ? `Atualize a senha do usuario ${props.user?.username || 'autenticado'}.`
    : `Defina uma nova senha para ${props.user?.username || 'o usuario selecionado'}.`,
)
const submitLabel = computed(() =>
  props.saving ? 'Salvando...' : isSelfMode.value ? 'Salvar nova senha' : 'Salvar senha',
)
const displayedFeedback = computed(() => {
  if (validationMessage.value) {
    return {
      type: 'error',
      text: validationMessage.value,
    }
  }

  return props.feedback
})

function handleSubmit() {
  validationMessage.value = ''

  if (isSelfMode.value && password.value !== confirmPassword.value) {
    validationMessage.value = 'A confirmacao da nova senha nao confere.'
    return
  }

  emit(
    'save',
    isSelfMode.value
      ? {
          currentPassword: currentPassword.value,
          newPassword: password.value,
        }
      : {
          password: password.value,
        },
  )
}

watch(
  () => props.isOpen,
  (isOpen) => {
    if (isOpen) {
      currentPassword.value = ''
      password.value = ''
      confirmPassword.value = ''
      validationMessage.value = ''
    }
  },
)
</script>

<template>
  <div v-if="isOpen" class="modal-backdrop" @click.self="emit('close')">
    <section class="modal-card">
      <header class="modal-header">
        <div class="modal-title">
          <h2>{{ modalTitle }}</h2>
          <p>{{ supportText }}</p>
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
        <p v-if="displayedFeedback" class="feedback-message" :class="displayedFeedback.type">
          {{ displayedFeedback.text }}
        </p>

        <label v-if="isSelfMode" class="field">
          <span>Senha atual</span>
          <input
            v-model="currentPassword"
            type="password"
            placeholder="Digite sua senha atual"
            minlength="6"
            required
          />
        </label>

        <label class="field">
          <span>{{ isSelfMode ? 'Nova senha' : 'Senha' }}</span>
          <input
            v-model="password"
            type="password"
            :placeholder="isSelfMode ? 'Digite a nova senha' : 'Digite a nova senha do usuario'"
            minlength="6"
            required
          />
        </label>

        <label v-if="isSelfMode" class="field">
          <span>Confirmar nova senha</span>
          <input
            v-model="confirmPassword"
            type="password"
            placeholder="Repita a nova senha"
            minlength="6"
            required
          />
        </label>
      </form>

      <footer class="modal-actions">
        <button type="button" class="ghost-button" @click="emit('close')">Cancelar</button>
        <button type="button" :disabled="saving" @click="handleSubmit">
          {{ submitLabel }}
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
  width: min(100%, 520px);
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

.modal-title h2 {
  color: var(--color-ink);
}

.modal-title p {
  color: var(--color-muted);
  line-height: 1.6;
}

.modal-body,
.field {
  display: grid;
  gap: 1rem;
}

.modal-body {
  min-height: 0;
  overflow-y: auto;
  padding-right: 0.2rem;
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
  border-color: #195fa7;
  box-shadow: 0 0 0 4px rgba(25, 95, 167, 0.12);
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
