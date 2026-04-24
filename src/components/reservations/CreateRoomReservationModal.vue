<script setup>
import { computed, reactive, watch } from 'vue'

import { HALF_HOUR_TIME_OPTIONS } from '@/utils/timeOptions'

const props = defineProps({
  isOpen: {
    type: Boolean,
    default: false,
  },
  saving: {
    type: Boolean,
    default: false,
  },
  roomId: {
    type: Number,
    default: null,
  },
  roomName: {
    type: String,
    default: '',
  },
  selectedDate: {
    type: String,
    default: '',
  },
  ministries: {
    type: Array,
    default: () => [],
  },
})

const emit = defineEmits(['close', 'save'])

const form = reactive({
  startTime: '',
  endTime: '',
  usingMinistryId: '',
  scheduleDemandMinistryId: '',
  description: '',
})

const errors = reactive({
  startTime: '',
  endTime: '',
  usingMinistryId: '',
  scheduleDemandMinistryId: '',
})

const availableMinistries = computed(() =>
  props.ministries.filter((ministry) => ministry?.active !== false),
)
const startTimeOptions = computed(() => HALF_HOUR_TIME_OPTIONS.slice(0, -1))
const endTimeOptions = computed(() => {
  if (!form.startTime) {
    return HALF_HOUR_TIME_OPTIONS.slice(1)
  }

  return HALF_HOUR_TIME_OPTIONS.filter((time) => time > form.startTime)
})

function resetErrors() {
  errors.startTime = ''
  errors.endTime = ''
  errors.usingMinistryId = ''
  errors.scheduleDemandMinistryId = ''
}

function resetForm() {
  form.startTime = ''
  form.endTime = ''
  form.usingMinistryId = ''
  form.scheduleDemandMinistryId = ''
  form.description = ''
  resetErrors()
}

function validateStartTime() {
  if (!form.startTime) {
    errors.startTime = 'Informe o horario inicial.'
    return false
  }

  if (!startTimeOptions.value.includes(form.startTime)) {
    errors.startTime = 'Selecione um horario inicial com minutos 00 ou 30.'
    return false
  }

  errors.startTime = ''
  return true
}

function validateEndTime() {
  if (!form.endTime) {
    errors.endTime = 'Informe o horario final.'
    return false
  }

  if (!endTimeOptions.value.includes(form.endTime)) {
    errors.endTime = 'Selecione um horario final com minutos 00 ou 30.'
    return false
  }

  if (form.startTime && form.endTime <= form.startTime) {
    errors.endTime = 'O horario final deve ser maior que o inicial.'
    return false
  }

  errors.endTime = ''
  return true
}

function validateUsingMinistry() {
  if (!form.usingMinistryId) {
    errors.usingMinistryId = 'Selecione o ministerio que utilizará o ambiente.'
    return false
  }

  errors.usingMinistryId = ''
  return true
}

function validateScheduleDemandMinistry() {
  if (!form.scheduleDemandMinistryId) {
    errors.scheduleDemandMinistryId = 'Selecione o ministerio que gerará a demanda.'
    return false
  }

  errors.scheduleDemandMinistryId = ''
  return true
}

function validateForm() {
  const validations = [
    validateStartTime(),
    validateEndTime(),
    validateUsingMinistry(),
    validateScheduleDemandMinistry(),
  ]

  return validations.every(Boolean)
}

function handleStartTimeChange() {
  validateStartTime()

  if (!endTimeOptions.value.includes(form.endTime)) {
    form.endTime = endTimeOptions.value[0] || ''
  }

  validateEndTime()
}

function handleSubmit() {
  if (!validateForm() || !props.roomId || !props.selectedDate) {
    return
  }

  emit('save', {
    roomId: Number(props.roomId),
    date: props.selectedDate,
    startTime: form.startTime,
    endTime: form.endTime,
    usingMinistryId: Number(form.usingMinistryId),
    scheduleDemandMinistryId: Number(form.scheduleDemandMinistryId),
    description: form.description.trim(),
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
          <p class="eyebrow">Reserva de ambiente</p>
          <h2>Nova reserva</h2>
        </div>

        <button type="button" class="ghost-button" @click="emit('close')">Fechar</button>
      </header>

      <div class="modal-body">
        <div class="summary-grid">
          <article class="summary-item">
            <span>Ambiente</span>
            <strong>{{ roomName || 'Ambiente nao informado' }}</strong>
          </article>

          <article class="summary-item">
            <span>Data selecionada</span>
            <strong>{{ selectedDate || '-' }}</strong>
          </article>
        </div>

        <form class="modal-form" @submit.prevent="handleSubmit">
          <label class="field">
            <span>Horario inicial</span>
            <select v-model="form.startTime" @change="handleStartTimeChange" @blur="validateStartTime">
              <option value="">Selecione o horario inicial</option>
              <option v-for="time in startTimeOptions" :key="`start-${time}`" :value="time">
                {{ time }}
              </option>
            </select>
            <small v-if="errors.startTime" class="field-error">{{ errors.startTime }}</small>
          </label>

          <label class="field">
            <span>Horario final</span>
            <select
              v-model="form.endTime"
              :disabled="!form.startTime"
              @change="validateEndTime"
              @blur="validateEndTime"
            >
              <option value="">Selecione o horario final</option>
              <option v-for="time in endTimeOptions" :key="`end-${time}`" :value="time">
                {{ time }}
              </option>
            </select>
            <small v-if="errors.endTime" class="field-error">{{ errors.endTime }}</small>
          </label>

          <label class="field">
            <span>Ministerio que vai utilizar</span>
            <select v-model="form.usingMinistryId" @change="validateUsingMinistry">
              <option value="">Selecione um ministerio</option>
              <option
                v-for="ministry in availableMinistries"
                :key="`using-${ministry.id}`"
                :value="ministry.id"
              >
                {{ ministry.name }}
              </option>
            </select>
            <small v-if="errors.usingMinistryId" class="field-error">
              {{ errors.usingMinistryId }}
            </small>
          </label>

          <label class="field">
            <span>Ministerio que gera demanda</span>
            <select
              v-model="form.scheduleDemandMinistryId"
              @change="validateScheduleDemandMinistry"
            >
              <option value="">Selecione um ministerio</option>
              <option
                v-for="ministry in availableMinistries"
                :key="`schedule-${ministry.id}`"
                :value="ministry.id"
              >
                {{ ministry.name }}
              </option>
            </select>
            <small v-if="errors.scheduleDemandMinistryId" class="field-error">
              {{ errors.scheduleDemandMinistryId }}
            </small>
          </label>

          <label class="field field-full">
            <span>Observacao</span>
            <textarea
              v-model="form.description"
              rows="4"
              placeholder="Adicione detalhes opcionais para a reserva"
            />
          </label>

          <footer class="modal-actions field-full">
            <button type="button" class="ghost-button" @click="emit('close')">Cancelar</button>
            <button type="submit" :disabled="saving || !selectedDate || !roomId">
              {{ saving ? 'Salvando...' : 'Salvar reserva' }}
            </button>
          </footer>
        </form>
      </div>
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

.modal-body {
  flex: 1;
  min-height: 0;
  display: grid;
  gap: 1.25rem;
  overflow-y: auto;
  padding-right: 0.15rem;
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

h2 {
  margin: 0;
  color: var(--color-ink);
  font-size: 1.55rem;
}

.summary-grid {
  display: grid;
  gap: 0.85rem;
  grid-template-columns: repeat(2, minmax(0, 1fr));
}

.summary-item {
  display: grid;
  gap: 0.35rem;
  padding: 1rem;
  border: 1px solid rgba(77, 58, 44, 0.1);
  border-radius: 1rem;
  background: rgba(255, 255, 255, 0.72);
}

.summary-item span {
  color: var(--color-muted);
  font-size: 0.82rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

.summary-item strong {
  color: var(--color-ink);
  font-size: 1rem;
}

.modal-form {
  display: grid;
  gap: 1rem;
  grid-template-columns: repeat(2, minmax(0, 1fr));
}

.field {
  display: grid;
  gap: 0.45rem;
}

.field-full {
  grid-column: 1 / -1;
}

.field span {
  color: var(--color-ink);
  font-size: 0.94rem;
  font-weight: 600;
}

.field-error {
  color: #9f2f29;
  font-size: 0.82rem;
  font-weight: 600;
}

input,
textarea,
select {
  width: 100%;
  padding: 0.9rem 1rem;
  border: 1px solid var(--color-border);
  border-radius: 0.95rem;
  background: rgba(255, 255, 255, 0.9);
  color: var(--color-ink);
  font: inherit;
}

input:focus,
textarea:focus,
select:focus {
  outline: none;
  border-color: var(--color-accent);
  box-shadow: 0 0 0 4px rgba(184, 103, 60, 0.12);
}

textarea {
  resize: vertical;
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

  .summary-grid,
  .modal-form {
    grid-template-columns: 1fr;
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
