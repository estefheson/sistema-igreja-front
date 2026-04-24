<script setup>
import { computed, reactive, watch } from 'vue'

import { HALF_HOUR_TIME_OPTIONS } from '@/utils/timeOptions'

const WEEKDAY_OPTIONS = [
  { key: 'MONDAY', label: 'Segunda' },
  { key: 'TUESDAY', label: 'Terca' },
  { key: 'WEDNESDAY', label: 'Quarta' },
  { key: 'THURSDAY', label: 'Quinta' },
  { key: 'FRIDAY', label: 'Sexta' },
  { key: 'SATURDAY', label: 'Sabado' },
  { key: 'SUNDAY', label: 'Domingo' },
]

const props = defineProps({
  isOpen: {
    type: Boolean,
    default: false,
  },
  mode: {
    type: String,
    default: 'create',
  },
  room: {
    type: Object,
    default: null,
  },
  saving: {
    type: Boolean,
    default: false,
  },
})

const emit = defineEmits(['close', 'save'])

function createEmptyReservationRules() {
  return WEEKDAY_OPTIONS.reduce((rules, day) => {
    rules[day.key] = {
      enabled: false,
      startTime: '',
      endTime: '',
    }

    return rules
  }, {})
}

function createRuleErrors() {
  return WEEKDAY_OPTIONS.reduce((rules, day) => {
    rules[day.key] = {
      startTime: '',
      endTime: '',
    }

    return rules
  }, {})
}

const form = reactive({
  name: '',
  description: '',
  capacity: '',
  usageRules: '',
  photos: [''],
  reservationRules: createEmptyReservationRules(),
  active: true,
})

const errors = reactive({
  name: '',
  capacity: '',
  reservationRules: createRuleErrors(),
})

const isEditMode = computed(() => props.mode === 'edit')
const title = computed(() => (isEditMode.value ? 'Editar ambiente' : 'Novo ambiente'))
const reservationRuleStartTimes = HALF_HOUR_TIME_OPTIONS.slice(0, -1)

function normalizePhoto(photo) {
  if (typeof photo === 'string') {
    return photo.trim()
  }

  return String(photo?.url || photo?.imageUrl || photo?.src || '').trim()
}

function normalizePhotos(photos) {
  if (!Array.isArray(photos) || !photos.length) {
    return ['']
  }

  const normalizedPhotos = [...photos]
    .sort((left, right) => {
      const leftOrder = Number(left?.displayOrder ?? 0)
      const rightOrder = Number(right?.displayOrder ?? 0)

      return leftOrder - rightOrder
    })
    .map(normalizePhoto)

  return normalizedPhotos.length ? normalizedPhotos : ['']
}

function normalizeReservationRules(value) {
  const normalizedRules = createEmptyReservationRules()

  if (Array.isArray(value)) {
    value.forEach((rule) => {
      const dayKey = String(rule?.dayOfWeek || rule?.weekday || rule?.day || rule?.key || '')
        .trim()
        .toUpperCase()

      if (!normalizedRules[dayKey]) {
        return
      }

      normalizedRules[dayKey] = {
        enabled: Boolean(
          rule?.enabled ?? rule?.available ?? rule?.startTime ?? rule?.endTime ?? false,
        ),
        startTime: String(rule?.startTime || rule?.from || ''),
        endTime: String(rule?.endTime || rule?.to || ''),
      }
    })

    return normalizedRules
  }

  if (value && typeof value === 'object') {
    Object.entries(value).forEach(([key, rule]) => {
      const dayKey = String(key).trim().toUpperCase()

      if (!normalizedRules[dayKey]) {
        return
      }

      normalizedRules[dayKey] = {
        enabled: Boolean(
          rule?.enabled ?? rule?.available ?? rule?.startTime ?? rule?.endTime ?? false,
        ),
        startTime: String(rule?.startTime || rule?.from || ''),
        endTime: String(rule?.endTime || rule?.to || ''),
      }
    })
  }

  return normalizedRules
}

function resetErrors() {
  errors.name = ''
  errors.capacity = ''

  WEEKDAY_OPTIONS.forEach((day) => {
    errors.reservationRules[day.key].startTime = ''
    errors.reservationRules[day.key].endTime = ''
  })
}

function resetForm() {
  form.name = props.room?.name || ''
  form.description = props.room?.description || ''
  form.capacity =
    props.room?.capacity === 0 || props.room?.capacity ? String(props.room.capacity) : ''
  form.usageRules = props.room?.usageRules || ''
  form.photos = normalizePhotos(props.room?.photos)
  form.reservationRules = normalizeReservationRules(props.room?.reservationRules)
  form.active = props.room?.active ?? true
  resetErrors()
}

function validateName() {
  if (!form.name.trim()) {
    errors.name = 'Informe o nome do ambiente.'
    return false
  }

  errors.name = ''
  return true
}

function validateCapacity() {
  if (!String(form.capacity).trim()) {
    errors.capacity = ''
    return true
  }

  const normalizedCapacity = Number(form.capacity)

  if (!Number.isFinite(normalizedCapacity) || normalizedCapacity < 0) {
    errors.capacity = 'Informe um numero maior ou igual a zero.'
    return false
  }

  errors.capacity = ''
  return true
}

function isHalfHourTime(value) {
  if (!value) {
    return false
  }

  return /^(?:[01]\d|2[0-3]):(?:00|30)$/.test(String(value))
}

function validateReservationRule(dayKey) {
  const rule = form.reservationRules[dayKey]
  const ruleErrors = errors.reservationRules[dayKey]

  ruleErrors.startTime = ''
  ruleErrors.endTime = ''

  if (!rule.enabled) {
    return true
  }

  if (!rule.startTime) {
    ruleErrors.startTime = 'Informe o horario inicial.'
    return false
  }

  if (!isHalfHourTime(rule.startTime)) {
    ruleErrors.startTime = 'Use apenas horarios com minutos 00 ou 30.'
    return false
  }

  if (!rule.endTime) {
    ruleErrors.endTime = 'Informe o horario final.'
    return false
  }

  if (!isHalfHourTime(rule.endTime)) {
    ruleErrors.endTime = 'Use apenas horarios com minutos 00 ou 30.'
    return false
  }

  if (rule.endTime <= rule.startTime) {
    ruleErrors.endTime = 'O horario final deve ser maior que o inicial.'
    return false
  }

  return true
}

function validateReservationRules() {
  return WEEKDAY_OPTIONS.map((day) => validateReservationRule(day.key)).every(Boolean)
}

function addPhotoField() {
  form.photos.push('')
}

function removePhotoField(index) {
  if (form.photos.length === 1) {
    form.photos[0] = ''
    return
  }

  form.photos.splice(index, 1)
}

function toggleReservationDay(dayKey) {
  const rule = form.reservationRules[dayKey]

  if (!rule.enabled) {
    rule.startTime = ''
    rule.endTime = ''
    errors.reservationRules[dayKey].startTime = ''
    errors.reservationRules[dayKey].endTime = ''
  }
}

function getReservationRuleEndTimeOptions(dayKey) {
  const startTime = form.reservationRules[dayKey]?.startTime

  if (!startTime) {
    return HALF_HOUR_TIME_OPTIONS.slice(1)
  }

  return HALF_HOUR_TIME_OPTIONS.filter((time) => time > startTime)
}

function handleReservationRuleStartTimeChange(dayKey) {
  const rule = form.reservationRules[dayKey]
  const endTimeOptions = getReservationRuleEndTimeOptions(dayKey)

  if (!endTimeOptions.includes(rule.endTime)) {
    rule.endTime = endTimeOptions[0] || ''
  }

  validateReservationRule(dayKey)
}

function buildPhotosPayload() {
  return form.photos
    .map(normalizePhoto)
    .filter(Boolean)
    .map((imageUrl, index) => ({
      imageUrl,
      displayOrder: index,
    }))
}

function buildReservationRulesPayload() {
  return WEEKDAY_OPTIONS.map((day) => {
    const rule = form.reservationRules[day.key]

    return {
      dayOfWeek: day.key,
      enabled: Boolean(rule.enabled),
      startTime: rule.enabled && rule.startTime ? rule.startTime : null,
      endTime: rule.enabled && rule.endTime ? rule.endTime : null,
    }
  })
}

function handleSubmit() {
  const isValid = [validateName(), validateCapacity(), validateReservationRules()].every(Boolean)

  if (!isValid) {
    return
  }

  emit('save', {
    name: form.name.trim(),
    description: form.description.trim(),
    capacity: String(form.capacity).trim() ? Number(form.capacity) : null,
    usageRules: form.usageRules.trim(),
    photos: buildPhotosPayload(),
    reservationRules: buildReservationRulesPayload(),
    active: form.active,
  })
}

watch(
  () => [props.isOpen, props.mode, props.room],
  () => {
    if (props.isOpen) {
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
        <div>
          <p class="eyebrow">Rooms</p>
          <h2>{{ title }}</h2>
        </div>

        <button type="button" class="ghost-button" @click="emit('close')">Fechar</button>
      </header>

      <form class="modal-form" @submit.prevent="handleSubmit">
        <label class="field">
          <span>Nome</span>
          <input
            v-model="form.name"
            type="text"
            placeholder="Digite o nome do ambiente"
            required
            @blur="validateName"
          />
          <small v-if="errors.name" class="field-error">{{ errors.name }}</small>
        </label>

        <label class="field">
          <span>Limite de pessoas</span>
          <input
            v-model="form.capacity"
            type="number"
            min="0"
            step="1"
            placeholder="Ex.: 120"
            @blur="validateCapacity"
          />
          <small class="support-text">Informe um numero maior ou igual a zero.</small>
          <small v-if="errors.capacity" class="field-error">{{ errors.capacity }}</small>
        </label>

        <label class="field field-full">
          <span>Descrição</span>
          <textarea
            v-model="form.description"
            rows="4"
            placeholder="Adicione uma descrição para o ambiente"
          />
        </label>

        <label class="field field-full">
          <span>Regras de uso</span>
          <textarea
            v-model="form.usageRules"
            rows="5"
            placeholder="Ex.: nao consumir alimentos, manter cadeiras organizadas, desligar equipamentos ao final"
          />
        </label>

        <fieldset class="fieldset field-full">
          <div class="section-header">
            <div>
              <span>Fotos</span>
              <small class="support-text">Cadastre URLs de imagem para exibir no ambiente.</small>
            </div>

            <button type="button" class="secondary-button" @click="addPhotoField">Adicionar foto</button>
          </div>

          <div class="photos-group">
            <div v-for="(photo, index) in form.photos" :key="`photo-${index}`" class="photo-row">
              <div class="photo-preview">
                <img v-if="normalizePhoto(photo)" :src="normalizePhoto(photo)" :alt="`Foto ${index + 1}`" />
                <span v-else>Sem preview</span>
              </div>

              <label class="field photo-field">
                <span>URL da foto {{ index + 1 }}</span>
                <input
                  v-model="form.photos[index]"
                  type="url"
                  placeholder="https://exemplo.com/imagem.jpg"
                />
              </label>

              <button
                type="button"
                class="ghost-button remove-photo-button"
                @click="removePhotoField(index)"
              >
                Remover
              </button>
            </div>
          </div>
        </fieldset>

        <fieldset class="fieldset field-full">
          <div class="section-header">
            <div>
              <span>Regras semanais de reserva</span>
              <small class="support-text">
                Configure os dias disponiveis e use horarios com minutos 00 ou 30.
              </small>
            </div>
          </div>

          <div class="reservation-rules-group">
            <article
              v-for="day in WEEKDAY_OPTIONS"
              :key="day.key"
              class="reservation-rule-card"
              :class="{ 'is-disabled': !form.reservationRules[day.key].enabled }"
            >
              <label class="toggle-field">
                <input
                  v-model="form.reservationRules[day.key].enabled"
                  type="checkbox"
                  @change="toggleReservationDay(day.key)"
                />
                <span>{{ day.label }}</span>
              </label>

              <div class="reservation-rule-times">
                <label class="field">
                  <span>Horario inicial</span>
                  <select
                    v-model="form.reservationRules[day.key].startTime"
                    :disabled="!form.reservationRules[day.key].enabled"
                    @change="handleReservationRuleStartTimeChange(day.key)"
                    @blur="validateReservationRule(day.key)"
                  >
                    <option value="">Selecione o horario inicial</option>
                    <option v-for="time in reservationRuleStartTimes" :key="`start-${day.key}-${time}`" :value="time">
                      {{ time }}
                    </option>
                  </select>
                  <small v-if="errors.reservationRules[day.key].startTime" class="field-error">
                    {{ errors.reservationRules[day.key].startTime }}
                  </small>
                </label>

                <label class="field">
                  <span>Horario final</span>
                  <select
                    v-model="form.reservationRules[day.key].endTime"
                    :disabled="!form.reservationRules[day.key].enabled || !form.reservationRules[day.key].startTime"
                    @change="validateReservationRule(day.key)"
                    @blur="validateReservationRule(day.key)"
                  >
                    <option value="">Selecione o horario final</option>
                    <option
                      v-for="time in getReservationRuleEndTimeOptions(day.key)"
                      :key="`end-${day.key}-${time}`"
                      :value="time"
                    >
                      {{ time }}
                    </option>
                  </select>
                  <small v-if="errors.reservationRules[day.key].endTime" class="field-error">
                    {{ errors.reservationRules[day.key].endTime }}
                  </small>
                </label>
              </div>
            </article>
          </div>
        </fieldset>

        <label class="toggle-field field-full">
          <input v-model="form.active" type="checkbox" />
          <span>Ambiente ativo</span>
        </label>

        <footer class="modal-actions field-full">
          <button type="button" class="ghost-button" @click="emit('close')">Cancelar</button>
          <button type="submit" :disabled="saving">
            {{ saving ? 'Salvando...' : 'Salvar' }}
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
  width: min(100%, 960px);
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

h2 {
  margin: 0;
  color: var(--color-ink);
  font-size: 1.55rem;
}

.modal-form {
  flex: 1;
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
.toggle-field span,
.section-header span {
  color: var(--color-ink);
  font-size: 0.94rem;
  font-weight: 600;
}

.support-text {
  color: var(--color-muted);
  font-size: 0.82rem;
  line-height: 1.5;
}

.field-error {
  color: #9f2f29;
  font-size: 0.82rem;
  font-weight: 600;
}

input,
textarea,
select,
fieldset,
button {
  font: inherit;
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

.toggle-field {
  display: flex;
  align-items: center;
  gap: 0.75rem;
}

.toggle-field input {
  width: auto;
  padding: 0;
  flex: 0 0 auto;
}

.fieldset {
  margin: 0;
  padding: 1.2rem;
  border: 1px solid rgba(77, 58, 44, 0.1);
  border-radius: 1.2rem;
  background: rgba(255, 255, 255, 0.5);
}

.section-header {
  display: flex;
  align-items: start;
  justify-content: space-between;
  gap: 1rem;
  margin-bottom: 1rem;
}

.photos-group,
.reservation-rules-group {
  display: grid;
  gap: 1rem;
}

.photo-row {
  display: grid;
  gap: 1rem;
  grid-template-columns: 180px minmax(0, 1fr) auto;
  align-items: center;
}

.photo-preview {
  height: 112px;
  display: grid;
  place-items: center;
  overflow: hidden;
  border: 1px dashed rgba(77, 58, 44, 0.18);
  border-radius: 1rem;
  background: linear-gradient(135deg, rgba(255, 247, 239, 0.9), rgba(248, 241, 230, 0.96));
  color: var(--color-muted);
  font-size: 0.9rem;
  font-weight: 600;
}

.photo-preview img {
  width: 100%;
  height: 100%;
  display: block;
  object-fit: cover;
}

.photo-field {
  align-self: stretch;
}

.remove-photo-button {
  align-self: center;
}

.reservation-rule-card {
  display: grid;
  gap: 0.9rem;
  padding: 1rem;
  border: 1px solid rgba(77, 58, 44, 0.1);
  border-radius: 1rem;
  background: rgba(255, 255, 255, 0.72);
}

.reservation-rule-card.is-disabled {
  opacity: 0.78;
}

.reservation-rule-times {
  display: grid;
  gap: 1rem;
  grid-template-columns: repeat(2, minmax(0, 1fr));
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

.secondary-button,
.ghost-button {
  border: 1px solid var(--color-border);
  background: transparent;
  color: var(--color-ink);
}

button.secondary-button,
button.ghost-button {
  width: fit-content;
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

  .modal-form,
  .photo-row,
  .reservation-rule-times {
    grid-template-columns: 1fr;
  }

  .section-header {
    flex-direction: column;
    align-items: stretch;
  }

  .modal-actions {
    flex-direction: column-reverse;
  }

  button,
  .ghost-button,
  .secondary-button {
    width: 100%;
  }
}
</style>
