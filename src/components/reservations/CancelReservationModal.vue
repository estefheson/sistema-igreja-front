<script setup>
import { computed, reactive, watch } from 'vue'

const props = defineProps({
  isOpen: {
    type: Boolean,
    default: false,
  },
  reservation: {
    type: Object,
    default: null,
  },
  saving: {
    type: Boolean,
    default: false,
  },
})

const emit = defineEmits(['close', 'confirm'])

const form = reactive({
  reason: '',
})

const errors = reactive({
  reason: '',
})

const summaryLabel = computed(() => {
  if (!props.reservation) {
    return '-'
  }

  return props.reservation.dateTimeLabel || props.reservation.roomName || '-'
})

function resetForm() {
  form.reason = ''
  errors.reason = ''
}

function validateReason() {
  if (!form.reason.trim()) {
    errors.reason = 'Informe o motivo do cancelamento.'
    return false
  }

  errors.reason = ''
  return true
}

function handleSubmit() {
  if (!validateReason()) {
    return
  }

  emit('confirm', form.reason.trim())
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
  <div v-if="isOpen && reservation" class="modal-backdrop" @click.self="emit('close')">
    <section class="modal-card">
      <header class="modal-header">
        <div class="modal-title">
          <h2>Cancelar reserva</h2>
          <p>{{ reservation.roomName || 'Ambiente não informado' }}</p>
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
          <span class="summary-label">Resumo da reserva</span>
          <strong>{{ summaryLabel }}</strong>
        </section>

        <label class="field">
          <span>Motivo do cancelamento</span>
          <textarea
            v-model="form.reason"
            rows="5"
            placeholder="Explique o motivo do cancelamento"
            @blur="validateReason"
          />
          <small class="support-text">Esse motivo será enviado junto com o cancelamento.</small>
          <small v-if="errors.reason" class="field-error">{{ errors.reason }}</small>
        </label>

        <footer class="modal-actions">
          <button type="button" class="ghost-button" @click="emit('close')">Voltar</button>
          <button type="button" class="danger-button" :disabled="saving" @click="handleSubmit">
            {{ saving ? 'Cancelando...' : 'Confirmar cancelamento' }}
          </button>
        </footer>
      </div>
    </section>
  </div>
</template>

<style scoped>
.modal-backdrop {
  position: fixed;
  inset: 0;
  z-index: 45;
  display: grid;
  place-items: center;
  padding: 1rem;
  background: rgba(19, 24, 35, 0.45);
  backdrop-filter: blur(6px);
}

.modal-card {
  width: min(100%, 620px);
  max-height: calc(100vh - 2rem);
  display: grid;
  grid-template-rows: auto minmax(0, 1fr);
  gap: 1rem;
  padding: 1.25rem;
  border: 1px solid var(--color-border);
  border-radius: 1.5rem;
  background: rgba(255, 255, 255, 0.98);
  box-shadow: 0 24px 60px rgba(30, 37, 52, 0.18);
  overflow: hidden;
}

.modal-header {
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

.summary-card {
  display: grid;
  gap: 0.3rem;
  padding: 1rem;
  border: 1px solid rgba(77, 58, 44, 0.1);
  border-radius: 1rem;
  background: rgba(255, 255, 255, 0.9);
}

.summary-label {
  color: var(--color-muted);
  font-size: 0.82rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

.summary-card strong {
  color: var(--color-ink);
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

.support-text,
.field-error {
  font-size: 0.82rem;
}

.support-text {
  color: var(--color-muted);
}

.field-error {
  color: #9f2f29;
  font-weight: 600;
}

textarea {
  width: 100%;
  min-height: 8rem;
  padding: 0.9rem 1rem;
  border: 1px solid var(--color-border);
  border-radius: 0.95rem;
  background: rgba(255, 255, 255, 0.9);
  color: var(--color-ink);
  font: inherit;
  resize: vertical;
}

textarea:focus {
  outline: none;
  border-color: var(--color-accent);
  box-shadow: 0 0 0 4px rgba(25, 95, 167, 0.12);
}

.modal-actions {
  position: sticky;
  bottom: 0;
  display: flex;
  justify-content: end;
  gap: 0.75rem;
  padding-top: 0.75rem;
  background: linear-gradient(180deg, rgba(255, 255, 255, 0), rgba(255, 255, 255, 0.98) 22%);
}

button {
  padding: 0.82rem 1.15rem;
  border: none;
  border-radius: 999px;
  font: inherit;
  font-weight: 700;
  cursor: pointer;
}

button:disabled {
  opacity: 0.7;
  cursor: not-allowed;
}

.ghost-button,
.icon-close-button {
  border: 1px solid var(--color-border);
  background: rgba(255, 255, 255, 0.92);
  color: var(--color-ink);
}

.danger-button {
  background: #b5362c;
  color: #fff7f6;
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
  .modal-actions {
    flex-direction: column-reverse;
  }

  .modal-actions button,
  .ghost-button,
  .danger-button {
    width: 100%;
  }
}
</style>
