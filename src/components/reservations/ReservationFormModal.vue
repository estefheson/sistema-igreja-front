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
  rooms: {
    type: Array,
    default: () => [],
  },
  ministries: {
    type: Array,
    default: () => [],
  },
})

const emit = defineEmits(['close', 'save'])

const form = reactive({
  roomId: '',
  reservationDate: '',
  startTime: '',
  endTime: '',
  description: '',
  ministryIds: [],
})

const errors = reactive({
  roomId: '',
  reservationDate: '',
  startTime: '',
  endTime: '',
})

const availableRooms = computed(() => props.rooms.filter((room) => room.active !== false))
const availableMinistries = computed(() =>
  props.ministries.filter((ministry) => ministry.active !== false),
)
const startTimeOptions = computed(() => HALF_HOUR_TIME_OPTIONS.slice(0, -1))
const endTimeOptions = computed(() => {
  if (!form.startTime) {
    return HALF_HOUR_TIME_OPTIONS.slice(1)
  }

  return HALF_HOUR_TIME_OPTIONS.filter((time) => time > form.startTime)
})

function resetErrors() {
  errors.roomId = ''
  errors.reservationDate = ''
  errors.startTime = ''
  errors.endTime = ''
}

function resetForm() {
  form.roomId = ''
  form.reservationDate = ''
  form.startTime = ''
  form.endTime = ''
  form.description = ''
  form.ministryIds = []
  resetErrors()
}

function validateRoom() {
  if (!form.roomId) {
    errors.roomId = 'Selecione um ambiente.'
    return false
  }

  errors.roomId = ''
  return true
}

function validateReservationDate() {
  if (!form.reservationDate) {
    errors.reservationDate = 'Informe a data da reserva.'
    return false
  }

  errors.reservationDate = ''
  return true
}

function validateStartTime() {
  if (!form.startTime) {
    errors.startTime = 'Informe o horário inicial.'
    return false
  }

  if (!startTimeOptions.value.includes(form.startTime)) {
    errors.startTime = 'Selecione um horário inicial com minutos 00 ou 30.'
    return false
  }

  errors.startTime = ''
  return true
}

function validateEndTime() {
  if (!form.endTime) {
    errors.endTime = 'Informe o horário final.'
    return false
  }

  if (!endTimeOptions.value.includes(form.endTime)) {
    errors.endTime = 'Selecione um horário final com minutos 00 ou 30.'
    return false
  }

  if (form.startTime && form.endTime <= form.startTime) {
    errors.endTime = 'O horário final deve ser maior que o inicial.'
    return false
  }

  errors.endTime = ''
  return true
}

function validateForm() {
  const validations = [
    validateRoom(),
    validateReservationDate(),
    validateStartTime(),
    validateEndTime(),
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
  if (!validateForm()) {
    return
  }

  emit('save', {
    roomId: Number(form.roomId),
    reservationDate: form.reservationDate,
    startTime: form.startTime,
    endTime: form.endTime,
    description: form.description.trim(),
    ministryIds: form.ministryIds.map(Number),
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
        <div class="modal-title">
          <h2>Nova reserva</h2>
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

      <form class="modal-form" @submit.prevent="handleSubmit">
        <label class="field">
          <span>Ambiente</span>
          <select v-model="form.roomId" @change="validateRoom">
            <option value="">Selecione um ambiente</option>
            <option v-for="room in availableRooms" :key="room.id" :value="room.id">
              {{ room.name }}
            </option>
          </select>
          <small v-if="errors.roomId" class="field-error">{{ errors.roomId }}</small>
        </label>

        <label class="field">
          <span>Data</span>
          <input
            v-model="form.reservationDate"
            type="date"
            required
            @blur="validateReservationDate"
          />
          <small v-if="errors.reservationDate" class="field-error">
            {{ errors.reservationDate }}
          </small>
        </label>

        <label class="field">
          <span>Horário inicial</span>
          <select v-model="form.startTime" @change="handleStartTimeChange" @blur="validateStartTime">
            <option value="">Selecione o horário inicial</option>
            <option v-for="time in startTimeOptions" :key="`start-${time}`" :value="time">
              {{ time }}
            </option>
          </select>
          <small class="support-text">Apenas horários com minutos 00 ou 30.</small>
          <small v-if="errors.startTime" class="field-error">{{ errors.startTime }}</small>
        </label>

        <label class="field">
          <span>Horário final</span>
          <select
            v-model="form.endTime"
            :disabled="!form.startTime"
            @change="validateEndTime"
            @blur="validateEndTime"
          >
            <option value="">Selecione o horário final</option>
            <option v-for="time in endTimeOptions" :key="`end-${time}`" :value="time">
              {{ time }}
            </option>
          </select>
          <small class="support-text">O horário final deve ser maior que o inicial.</small>
          <small v-if="errors.endTime" class="field-error">{{ errors.endTime }}</small>
        </label>

        <label class="field field-full">
          <span>Descrição</span>
          <textarea
            v-model="form.description"
            rows="4"
            placeholder="Adicione detalhes para a reserva"
          />
        </label>

        <fieldset class="ministries-group field-full">
          <legend>Ministérios</legend>

          <p v-if="!availableMinistries.length" class="support-text">
            Nenhum ministério ativo disponível para vincular.
          </p>

          <label
            v-for="ministry in availableMinistries"
            :key="ministry.id"
            class="checkbox-field"
          >
            <input v-model="form.ministryIds" type="checkbox" :value="ministry.id" />
            <span>{{ ministry.name }}</span>
          </label>
        </fieldset>

        <footer class="modal-actions field-full">
          <button type="button" class="ghost-button" @click="emit('close')">Cancelar</button>
          <button type="submit" :disabled="saving">
            {{ saving ? 'Salvando...' : 'Salvar reserva' }}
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
  display: grid;
  place-items: center;
  padding: 1rem;
  background: rgba(19, 24, 35, 0.45);
  backdrop-filter: blur(6px);
}

.modal-card {
  width: min(100%, 820px);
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

h2 {
  margin: 0;
  color: var(--color-ink);
  font-size: 1.35rem;
}

.modal-form {
  min-height: 0;
  display: grid;
  gap: 1rem;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  overflow-y: auto;
  padding-right: 0.15rem;
}

.field {
  display: grid;
  gap: 0.45rem;
}

.field-full {
  grid-column: 1 / -1;
}

.field span,
legend,
.checkbox-field span {
  color: var(--color-ink);
  font-size: 0.94rem;
  font-weight: 600;
}

.field-error,
.support-text {
  font-size: 0.82rem;
}

.field-error {
  color: #9f2f29;
  font-weight: 600;
}

.support-text {
  margin: 0;
  color: var(--color-muted);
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
  box-shadow: 0 0 0 4px rgba(25, 95, 167, 0.12);
}

textarea {
  min-height: 7rem;
  resize: vertical;
}

.ministries-group {
  display: grid;
  gap: 0.75rem;
  padding: 1rem;
  margin: 0;
  border: 1px solid var(--color-border);
  border-radius: 1rem;
}

.checkbox-field {
  display: flex;
  align-items: center;
  gap: 0.75rem;
}

.checkbox-field input {
  width: auto;
  padding: 0;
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
  padding: 0.85rem 1.2rem;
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

.ghost-button {
  border: 1px solid var(--color-border);
  background: rgba(255, 255, 255, 0.92);
  color: var(--color-ink);
}

.icon-close-button {
  width: 2.4rem;
  min-width: 2.4rem;
  height: 2.4rem;
  padding: 0;
  border: 1px solid var(--color-border);
  border-radius: 0.85rem;
  background: rgba(255, 255, 255, 0.92);
  color: var(--color-ink);
  font-size: 0.92rem;
}

@media (max-width: 640px) {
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
