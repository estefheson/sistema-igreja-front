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
  feedback: {
    type: Object,
    default: null,
  },
})

const emit = defineEmits(['close', 'save'])

const form = ref({
  currentPassword: '',
  newPassword: '',
  confirmPassword: '',
})
const validationMessage = ref('')

const displayedFeedback = computed(() => {
  if (validationMessage.value) {
    return {
      type: 'error',
      text: validationMessage.value,
    }
  }

  return props.feedback
})

function resetForm() {
  form.value = {
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  }
  validationMessage.value = ''
}

function handleSubmit() {
  validationMessage.value = ''

  if (form.value.newPassword !== form.value.confirmPassword) {
    validationMessage.value = 'A confirmação da nova senha não confere.'
    return
  }

  emit('save', {
    currentPassword: form.value.currentPassword,
    newPassword: form.value.newPassword,
  })
}

watch(
  () => props.isOpen,
  (isOpen) => {
    if (isOpen) {
      resetForm()
    }
  },
)
</script>

<template>
  <div v-if="isOpen" class="modal-backdrop" @click.self="emit('close')">
    <section class="modal-card">
      <header class="modal-header">
        <div>
          <p class="eyebrow">Segurança</p>
          <h2>Alterar minha senha</h2>
          <p class="support-text">
            Atualize a senha de <strong>{{ user?.username || 'seu usuário autenticado' }}</strong>.
          </p>
        </div>

        <button type="button" class="ghost-button" @click="emit('close')">Fechar</button>
      </header>

      <form class="modal-form" @submit.prevent="handleSubmit">
        <label class="field">
          <span>Senha atual</span>
          <input
            v-model="form.currentPassword"
            type="password"
            placeholder="Digite sua senha atual"
            autocomplete="current-password"
            minlength="6"
            required
          />
        </label>

        <label class="field">
          <span>Nova senha</span>
          <input
            v-model="form.newPassword"
            type="password"
            placeholder="Digite a nova senha"
            autocomplete="new-password"
            minlength="6"
            required
          />
        </label>

        <label class="field">
          <span>Confirmar nova senha</span>
          <input
            v-model="form.confirmPassword"
            type="password"
            placeholder="Confirme a nova senha"
            autocomplete="new-password"
            minlength="6"
            required
          />
        </label>

        <p v-if="displayedFeedback" class="feedback-message" :class="displayedFeedback.type">
          {{ displayedFeedback.text }}
        </p>

        <footer class="modal-actions">
          <button type="button" class="ghost-button" @click="emit('close')">Cancelar</button>
          <button type="submit" :disabled="saving">
            {{ saving ? 'Salvando...' : 'Salvar nova senha' }}
          </button>
        </footer>
      </form>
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
  width: min(100%, 460px);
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
.feedback-message {
  margin: 0;
}

h2 {
  color: var(--color-ink);
}

.support-text {
  margin-top: 0.6rem;
  color: var(--color-muted);
  line-height: 1.6;
}

.modal-form {
  flex: 1;
  min-height: 0;
  display: grid;
  gap: 1rem;
  overflow-y: auto;
  padding-right: 0.15rem;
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
  box-shadow: 0 0 0 4px rgba(184, 103, 60, 0.12);
}

.feedback-message {
  padding: 0.9rem 1rem;
  border-radius: 0.95rem;
  font-size: 0.94rem;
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

.modal-actions {
  position: sticky;
  bottom: 0;
  display: flex;
  justify-content: end;
  gap: 0.75rem;
  margin-top: auto;
  padding-top: 0.75rem;
  background: linear-gradient(180deg, rgba(255, 250, 244, 0), rgba(255, 250, 244, 0.98) 24%);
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

.ghost-button {
  border: 1px solid var(--color-border);
  background: transparent;
  color: var(--color-ink);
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

  .modal-actions {
    flex-direction: column-reverse;
  }

  button,
  .ghost-button {
    width: 100%;
  }
}
</style>
