<script setup>
import { computed, reactive, ref, watch } from 'vue'

import { useAuthStore } from '@/stores/auth'

const props = defineProps({
  isOpen: {
    type: Boolean,
    default: false,
  },
})

const emit = defineEmits(['close'])

const authStore = useAuthStore()

const currentStep = ref('request')
const feedback = ref(null)
const isSubmitting = ref(false)
const form = reactive({
  email: '',
  code: '',
  newPassword: '',
  confirmPassword: '',
})

const canRequestCode = computed(() => Boolean(form.email.trim()) && !isSubmitting.value)
const canResetPassword = computed(
  () =>
    Boolean(form.email.trim()) &&
    Boolean(form.code.trim()) &&
    Boolean(form.newPassword) &&
    Boolean(form.confirmPassword) &&
    !isSubmitting.value,
)

function getErrorMessage(error, fallbackMessage) {
  return error?.response?.data?.message || error?.message || fallbackMessage
}

function setFeedback(type, text) {
  feedback.value = { type, text }
}

function resetState() {
  currentStep.value = 'request'
  feedback.value = null
  isSubmitting.value = false
  form.email = ''
  form.code = ''
  form.newPassword = ''
  form.confirmPassword = ''
}

function closeModal() {
  resetState()
  emit('close')
}

function goToResetStep() {
  feedback.value = null
  currentStep.value = 'reset'
}

async function handleRequestCode() {
  feedback.value = null
  isSubmitting.value = true

  try {
    const data = await authStore.forgotPassword({
      email: form.email.trim(),
    })

    currentStep.value = 'reset'
    setFeedback(
      'success',
      data?.message || 'Codigo enviado. Agora informe o codigo e defina sua nova senha.',
    )
  } catch (error) {
    setFeedback('error', getErrorMessage(error, 'Nao foi possivel solicitar a recuperacao de senha.'))
  } finally {
    isSubmitting.value = false
  }
}

async function handleResetPassword() {
  feedback.value = null

  if (form.newPassword !== form.confirmPassword) {
    setFeedback('error', 'A confirmacao da nova senha nao confere.')
    return
  }

  isSubmitting.value = true

  try {
    const data = await authStore.resetPassword({
      email: form.email.trim(),
      code: form.code.trim(),
      newPassword: form.newPassword,
    })

    form.code = ''
    form.newPassword = ''
    form.confirmPassword = ''
    setFeedback('success', data?.message || 'Senha redefinida com sucesso.')
  } catch (error) {
    setFeedback('error', getErrorMessage(error, 'Nao foi possivel redefinir a senha.'))
  } finally {
    isSubmitting.value = false
  }
}

watch(
  () => props.isOpen,
  (isOpen) => {
    if (isOpen) {
      resetState()
    }
  },
)
</script>

<template>
  <div v-if="isOpen" class="modal-backdrop" @click.self="closeModal">
    <section class="modal-card">
      <header class="modal-header">
        <div>
          <p class="eyebrow">Acesso</p>
          <h2>{{ currentStep === 'request' ? 'Esqueci minha senha' : 'Redefinir senha' }}</h2>
          <p class="support-text">
            {{
              currentStep === 'request'
                ? 'Informe seu e-mail para receber o codigo de recuperacao.'
                : 'Informe seu e-mail, o codigo recebido e a nova senha.'
            }}
          </p>
        </div>

        <button type="button" class="ghost-button" @click="closeModal">Fechar</button>
      </header>

      <form v-if="currentStep === 'request'" class="modal-form" @submit.prevent="handleRequestCode">
        <label class="field">
          <span>E-mail</span>
          <input
            v-model="form.email"
            type="email"
            name="email"
            autocomplete="email"
            placeholder="usuario@email.com"
            required
          />
        </label>

        <p v-if="feedback" class="feedback-message" :class="feedback.type">
          {{ feedback.text }}
        </p>

        <footer class="modal-actions">
          <button type="button" class="ghost-button" @click="closeModal">Cancelar</button>
          <button type="button" class="ghost-button" @click="goToResetStep">Ja tenho codigo</button>
          <button type="submit" :disabled="!canRequestCode">
            {{ isSubmitting ? 'Enviando...' : 'Solicitar codigo' }}
          </button>
        </footer>
      </form>

      <form v-else class="modal-form" @submit.prevent="handleResetPassword">
        <label class="field">
          <span>E-mail</span>
          <input
            v-model="form.email"
            type="email"
            name="email"
            autocomplete="email"
            placeholder="usuario@email.com"
            required
          />
        </label>

        <label class="field">
          <span>Codigo</span>
          <input
            v-model="form.code"
            type="text"
            name="code"
            autocomplete="one-time-code"
            placeholder="Digite o codigo recebido"
            required
          />
        </label>

        <label class="field">
          <span>Nova senha</span>
          <input
            v-model="form.newPassword"
            type="password"
            name="newPassword"
            autocomplete="new-password"
            placeholder="Digite a nova senha"
            minlength="6"
            required
          />
        </label>

        <label class="field">
          <span>Confirmar nova senha</span>
          <input
            v-model="form.confirmPassword"
            type="password"
            name="confirmPassword"
            autocomplete="new-password"
            placeholder="Confirme a nova senha"
            minlength="6"
            required
          />
        </label>

        <p v-if="feedback" class="feedback-message" :class="feedback.type">
          {{ feedback.text }}
        </p>

        <footer class="modal-actions">
          <button type="button" class="ghost-button" @click="currentStep = 'request'">Voltar</button>
          <button type="button" class="ghost-button" @click="closeModal">Cancelar</button>
          <button type="submit" :disabled="!canResetPassword">
            {{ isSubmitting ? 'Salvando...' : 'Redefinir senha' }}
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
  flex-wrap: wrap;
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
