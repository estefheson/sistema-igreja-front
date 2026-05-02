<script setup>
import { computed, reactive, watch } from 'vue'

import { generateHalfHourTimeOptions } from '@/utils/timeOptions'

const WEEKDAY_KEYS = ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY']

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
  ministriesForUsage: {
    type: Array,
    default: () => [],
  },
  ministriesForDemand: {
    type: Array,
    default: () => [],
  },
  reservationRules: {
    type: [Array, Object],
    default: null,
  },
})

const emit = defineEmits(['close', 'save'])

const form = reactive({
  startTime: '',
  endTime: '',
  usingMinistryId: '',
  scheduleDemandMinistryIds: [],
  description: '',
})

const errors = reactive({
  startTime: '',
  endTime: '',
  usingMinistryId: '',
})

function normalizeRuleEntry(rule) {
  return {
    enabled: Boolean(rule?.enabled ?? rule?.available ?? rule?.startTime ?? rule?.endTime ?? false),
    startTime: String(rule?.startTime || rule?.from || '').slice(0, 5),
    endTime: String(rule?.endTime || rule?.to || '').slice(0, 5),
  }
}

function normalizeReservationRules(value) {
  const normalizedRules = {}

  if (Array.isArray(value)) {
    value.forEach((rule) => {
      const dayKey = String(rule?.dayOfWeek || rule?.weekday || rule?.day || rule?.key || '')
        .trim()
        .toUpperCase()

      if (!dayKey) {
        return
      }

      normalizedRules[dayKey] = normalizeRuleEntry(rule)
    })

    return normalizedRules
  }

  if (value && typeof value === 'object') {
    Object.entries(value).forEach(([key, rule]) => {
      const dayKey = String(key).trim().toUpperCase()

      if (!dayKey) {
        return
      }

      normalizedRules[dayKey] = normalizeRuleEntry(rule)
    })
  }

  return normalizedRules
}

function getDayKeyFromDate(value) {
  if (!value) {
    return ''
  }

  const date = new Date(`${value}T00:00:00`)

  if (Number.isNaN(date.getTime())) {
    return ''
  }

  return WEEKDAY_KEYS[date.getDay()] || ''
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

const ministriesForUsage = computed(() =>
  props.ministriesForUsage.filter((ministry) => ministry?.active !== false),
)
const ministriesForDemand = computed(() =>
  props.ministriesForDemand.filter((ministry) => ministry?.active !== false),
)
const selectedDateLabel = computed(() => formatDate(props.selectedDate))
const normalizedReservationRules = computed(() => normalizeReservationRules(props.reservationRules))
const selectedDayKey = computed(() => getDayKeyFromDate(props.selectedDate))
const selectedDayRule = computed(() => normalizedReservationRules.value[selectedDayKey.value] || null)
const boundaryTimeOptions = computed(() =>
  generateHalfHourTimeOptions(selectedDayRule.value?.startTime, selectedDayRule.value?.endTime),
)
const startTimeOptions = computed(() => boundaryTimeOptions.value.slice(0, -1))
const endTimeOptions = computed(() => {
  if (!form.startTime) {
    return boundaryTimeOptions.value.slice(1)
  }

  return boundaryTimeOptions.value.filter((time) => time > form.startTime)
})
const isReservableDay = computed(
  () => Boolean(selectedDayRule.value?.enabled) && boundaryTimeOptions.value.length >= 2,
)
const availabilityTitle = computed(() =>
  isReservableDay.value ? 'Dia liberado para reserva' : 'Reserva indisponível',
)
const availabilityMessage = computed(() => {
  if (!props.selectedDate) {
    return 'Selecione uma data no calendário antes de continuar.'
  }

  if (!selectedDayRule.value || !selectedDayRule.value.enabled) {
    return 'Este ambiente não está disponível para novas reservas na data selecionada.'
  }

  if (boundaryTimeOptions.value.length < 2) {
    return 'Não há uma faixa de horário válida configurada para este dia.'
  }

  return 'Selecione um horário dentro da faixa permitida para concluir a reserva.'
})
const allowedRangeLabel = computed(() => {
  if (!isReservableDay.value) {
    return '—'
  }

  return `${selectedDayRule.value.startTime} - ${selectedDayRule.value.endTime}`
})
const canSubmit = computed(
  () => !props.saving && Boolean(props.selectedDate) && Boolean(props.roomId) && isReservableDay.value,
)

function resetErrors() {
  errors.startTime = ''
  errors.endTime = ''
  errors.usingMinistryId = ''
}

function resetTimeFields() {
  form.startTime = startTimeOptions.value[0] || ''
  form.endTime = form.startTime ? endTimeOptions.value[0] || '' : ''
}

function resetForm() {
  form.usingMinistryId = ''
  form.scheduleDemandMinistryIds = []
  form.description = ''
  resetErrors()
  resetTimeFields()
}

function validateStartTime() {
  if (!isReservableDay.value) {
    errors.startTime = ''
    return true
  }

  if (!form.startTime) {
    errors.startTime = 'Selecione o horário inicial.'
    return false
  }

  if (!startTimeOptions.value.includes(form.startTime)) {
    errors.startTime = 'Escolha um horário inicial dentro da faixa permitida.'
    return false
  }

  errors.startTime = ''
  return true
}

function validateEndTime() {
  if (!isReservableDay.value) {
    errors.endTime = ''
    return true
  }

  if (!form.endTime) {
    errors.endTime = 'Selecione o horário final.'
    return false
  }

  if (!endTimeOptions.value.includes(form.endTime)) {
    errors.endTime = 'Escolha um horário final dentro da faixa permitida.'
    return false
  }

  if (form.startTime && form.endTime <= form.startTime) {
    errors.endTime = 'O horário final deve ser maior que o inicial.'
    return false
  }

  errors.endTime = ''
  return true
}

function validateUsingMinistry() {
  if (!form.usingMinistryId) {
    errors.usingMinistryId = 'Selecione o ministério que vai utilizar o ambiente.'
    return false
  }

  errors.usingMinistryId = ''
  return true
}

function validateForm() {
  const validations = [validateStartTime(), validateEndTime(), validateUsingMinistry()]
  return validations.every(Boolean)
}

function handleStartTimeChange() {
  validateStartTime()

  if (!endTimeOptions.value.includes(form.endTime)) {
    form.endTime = endTimeOptions.value[0] || ''
  }

  validateEndTime()
}

function handleScheduleDemandToggle(ministryId) {
  const normalizedId = Number(ministryId)

  if (!Number.isFinite(normalizedId)) {
    return
  }

  if (form.scheduleDemandMinistryIds.includes(normalizedId)) {
    form.scheduleDemandMinistryIds = form.scheduleDemandMinistryIds.filter((id) => id !== normalizedId)
    return
  }

  form.scheduleDemandMinistryIds = [...form.scheduleDemandMinistryIds, normalizedId]
}

function handleSubmit() {
  if (!canSubmit.value || !validateForm()) {
    return
  }

  emit('save', {
    roomId: Number(props.roomId),
    reservationDate: props.selectedDate,
    startTime: form.startTime,
    endTime: form.endTime,
    usingMinistryId: Number(form.usingMinistryId),
    scheduleDemandMinistryIds: form.scheduleDemandMinistryIds.filter(Number.isFinite),
    description: form.description.trim(),
  })
}

watch(
  () => [props.isOpen, props.selectedDate, props.reservationRules],
  ([isOpen]) => {
    if (isOpen) {
      resetForm()
    }
  },
  { immediate: true },
)
</script>

<template>
  <div v-if="isOpen" class="modal-backdrop" @click.self="emit('close')">
    <section class="modal-card">
      <header class="modal-header">
        <div class="modal-title">
          <h2>Nova reserva</h2>
          <p v-if="roomName">{{ roomName }}</p>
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
            <span>Ambiente</span>
            <strong>{{ roomName || 'Ambiente não informado' }}</strong>
          </article>

          <article class="summary-item">
            <span>Data selecionada</span>
            <strong>{{ selectedDateLabel }}</strong>
          </article>

          <article class="summary-item">
            <span>Faixa permitida</span>
            <strong>{{ allowedRangeLabel }}</strong>
          </article>
        </section>

        <div class="availability-card" :class="{ 'is-blocked': !isReservableDay }">
          <strong>{{ availabilityTitle }}</strong>
          <p>{{ availabilityMessage }}</p>
        </div>

        <form class="modal-form" @submit.prevent="handleSubmit">
          <label class="field">
            <span>Ambiente</span>
            <input :value="roomName || 'Ambiente não informado'" type="text" readonly />
          </label>

          <label class="field">
            <span>Data selecionada</span>
            <input :value="selectedDateLabel" type="text" readonly />
          </label>

          <label class="field">
            <span>Horário inicial</span>
            <select
              v-model="form.startTime"
              :disabled="!isReservableDay"
              @change="handleStartTimeChange"
              @blur="validateStartTime"
            >
              <option value="">Selecione o horário inicial</option>
              <option v-for="time in startTimeOptions" :key="`start-${time}`" :value="time">
                {{ time }}
              </option>
            </select>
            <small class="support-text">Os horários seguem intervalos de 30 minutos.</small>
            <small v-if="errors.startTime" class="field-error">{{ errors.startTime }}</small>
          </label>

          <label class="field">
            <span>Horário final</span>
            <select
              v-model="form.endTime"
              :disabled="!isReservableDay || !form.startTime"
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
            <span>Ministério que vai utilizar</span>
            <select v-model="form.usingMinistryId" @change="validateUsingMinistry">
              <option value="">Selecione um ministério</option>
              <option
                v-for="ministry in ministriesForUsage"
                :key="`using-${ministry.id}`"
                :value="String(ministry.id)"
              >
                {{ ministry.name }}
              </option>
            </select>
            <small v-if="errors.usingMinistryId" class="field-error">
              {{ errors.usingMinistryId }}
            </small>
          </label>

          <fieldset class="ministries-group field-full">
            <legend>Ministérios que geram demanda</legend>

            <p v-if="!ministriesForDemand.length" class="support-text">
              Nenhum ministério ativo disponível para vincular.
            </p>

            <div v-else class="checkbox-list">
              <label
                v-for="ministry in ministriesForDemand"
                :key="`schedule-${ministry.id}`"
                class="checkbox-field"
              >
                <input
                  :checked="form.scheduleDemandMinistryIds.includes(ministry.id)"
                  type="checkbox"
                  @change="handleScheduleDemandToggle(ministry.id)"
                />
                <span>{{ ministry.name }}</span>
              </label>
            </div>
          </fieldset>

          <label class="field field-full">
            <span>Observação</span>
            <textarea
              v-model="form.description"
              rows="4"
              placeholder="Adicione detalhes opcionais para a reserva"
            />
          </label>

          <footer class="modal-actions field-full">
            <button type="button" class="ghost-button" @click="emit('close')">Cancelar</button>
            <button type="submit" :disabled="!canSubmit">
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
  display: grid;
  place-items: center;
  padding: 1rem;
  background: rgba(19, 24, 35, 0.45);
  backdrop-filter: blur(6px);
}

.modal-card {
  width: min(100%, 760px);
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
  gap: 0.85rem;
  grid-template-columns: repeat(3, minmax(0, 1fr));
}

.summary-item,
.availability-card,
.ministries-group {
  border: 1px solid rgba(77, 58, 44, 0.1);
  border-radius: 1rem;
  background: rgba(255, 255, 255, 0.88);
}

.summary-item {
  display: grid;
  gap: 0.3rem;
  padding: 0.95rem 1rem;
}

.summary-item span {
  color: var(--color-muted);
  font-size: 0.82rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

.summary-item strong,
.availability-card strong {
  color: var(--color-ink);
  font-size: 0.98rem;
}

.availability-card {
  display: grid;
  gap: 0.4rem;
  padding: 1rem;
}

.availability-card p {
  margin: 0;
  color: var(--color-muted);
  line-height: 1.6;
}

.availability-card.is-blocked {
  border-color: rgba(181, 54, 44, 0.18);
  background: rgba(255, 240, 238, 0.72);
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

.field span,
legend,
.checkbox-field span {
  color: var(--color-ink);
  font-size: 0.94rem;
  font-weight: 600;
}

.support-text,
.field-error {
  font-size: 0.82rem;
}

.support-text {
  margin: 0;
  color: var(--color-muted);
  line-height: 1.5;
}

.field-error {
  color: #9f2f29;
  font-weight: 600;
}

input,
textarea,
select {
  width: 100%;
  padding: 0.88rem 1rem;
  border: 1px solid var(--color-border);
  border-radius: 0.95rem;
  background: rgba(255, 255, 255, 0.9);
  color: var(--color-ink);
  font: inherit;
}

input[readonly] {
  color: var(--color-muted);
  background: rgba(244, 246, 249, 0.92);
}

input:focus,
textarea:focus,
select:focus {
  outline: none;
  border-color: var(--color-accent);
  box-shadow: 0 0 0 4px rgba(25, 95, 167, 0.12);
}

textarea {
  resize: vertical;
  min-height: 7rem;
}

.ministries-group {
  margin: 0;
  padding: 1rem;
}

.checkbox-list {
  display: grid;
  gap: 0.7rem;
  margin-top: 0.85rem;
}

.checkbox-field {
  display: flex;
  align-items: center;
  gap: 0.75rem;
}

.checkbox-field input {
  width: 1rem;
  height: 1rem;
  margin: 0;
  padding: 0;
  accent-color: var(--color-accent);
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
  background: #195fa7;
  color: #f8fbff;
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

.icon-close-button {
  width: 2.4rem;
  min-width: 2.4rem;
  height: 2.4rem;
  padding: 0;
  border-radius: 0.85rem;
  font-size: 0.92rem;
  font-weight: 700;
}

@media (max-width: 760px) {
  .summary-card,
  .modal-form {
    grid-template-columns: 1fr;
  }

  .modal-actions {
    flex-direction: column-reverse;
  }

  .modal-actions button,
  .ghost-button {
    width: 100%;
  }
}
</style>
