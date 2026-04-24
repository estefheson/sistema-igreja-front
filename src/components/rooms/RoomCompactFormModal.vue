<script setup>
import { computed, onBeforeUnmount, reactive, ref, watch } from 'vue'

import { HALF_HOUR_TIME_OPTIONS } from '@/utils/timeOptions'

const WEEKDAY_OPTIONS = [
  { key: 'MONDAY', label: 'Segunda' },
  { key: 'TUESDAY', label: 'Terça' },
  { key: 'WEDNESDAY', label: 'Quarta' },
  { key: 'THURSDAY', label: 'Quinta' },
  { key: 'FRIDAY', label: 'Sexta' },
  { key: 'SATURDAY', label: 'Sábado' },
  { key: 'SUNDAY', label: 'Domingo' },
]

let photoItemId = 0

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

function createExistingPhotoItem(photo, index) {
  const imageUrl =
    typeof photo === 'string'
      ? photo.trim()
      : String(photo?.url || photo?.imageUrl || photo?.src || '').trim()

  return {
    id: `existing-${index}-${photoItemId += 1}`,
    kind: 'existing',
    imageUrl,
    previewUrl: imageUrl,
    file: null,
    displayOrder: Number(photo?.displayOrder ?? index),
  }
}

function createFilePhotoItem(file) {
  return {
    id: `file-${photoItemId += 1}`,
    kind: 'file',
    imageUrl: '',
    previewUrl: URL.createObjectURL(file),
    file,
    displayOrder: null,
  }
}

const fileInput = ref(null)
const expandedDayKey = ref(null)

const form = reactive({
  name: '',
  description: '',
  capacity: '',
  usageRules: '',
  photos: [],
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

function revokePhotoPreview(item) {
  if (item?.kind === 'file' && item.previewUrl) {
    URL.revokeObjectURL(item.previewUrl)
  }
}

function clearPhotoItems() {
  form.photos.forEach(revokePhotoPreview)
  form.photos = []
}

function normalizePhotos(photos) {
  if (!Array.isArray(photos) || !photos.length) {
    return []
  }

  return [...photos]
    .sort((left, right) => {
      const leftOrder = Number(left?.displayOrder ?? 0)
      const rightOrder = Number(right?.displayOrder ?? 0)
      return leftOrder - rightOrder
    })
    .map(createExistingPhotoItem)
    .filter((item) => item.imageUrl)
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
  clearPhotoItems()

  form.name = props.room?.name || ''
  form.description = props.room?.description || ''
  form.capacity =
    props.room?.capacity === 0 || props.room?.capacity ? String(props.room.capacity) : ''
  form.usageRules = props.room?.usageRules || ''
  form.photos = normalizePhotos(props.room?.photos)
  form.reservationRules = normalizeReservationRules(props.room?.reservationRules)
  form.active = props.room?.active ?? true
  expandedDayKey.value = null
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
    errors.capacity = 'Informe um número maior ou igual a zero.'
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
    ruleErrors.startTime = 'Informe o horário inicial.'
    return false
  }

  if (!isHalfHourTime(rule.startTime)) {
    ruleErrors.startTime = 'Use apenas horários com minutos 00 ou 30.'
    return false
  }

  if (!rule.endTime) {
    ruleErrors.endTime = 'Informe o horário final.'
    return false
  }

  if (!isHalfHourTime(rule.endTime)) {
    ruleErrors.endTime = 'Use apenas horários com minutos 00 ou 30.'
    return false
  }

  if (rule.endTime <= rule.startTime) {
    ruleErrors.endTime = 'O horário final deve ser maior que o inicial.'
    return false
  }

  return true
}

function validateReservationRules() {
  return WEEKDAY_OPTIONS.map((day) => validateReservationRule(day.key)).every(Boolean)
}

function openFilePicker() {
  if (fileInput.value instanceof HTMLInputElement) {
    fileInput.value.click()
  }
}

function handlePhotoSelection(event) {
  const target = event.target

  if (!(target instanceof HTMLInputElement)) {
    return
  }

  const files = Array.from(target.files || [])

  if (!files.length) {
    return
  }

  files.forEach((file) => {
    if (!file.type.startsWith('image/')) {
      return
    }

    form.photos.push(createFilePhotoItem(file))
  })

  target.value = ''
}

function removePhotoItem(index) {
  const [removedItem] = form.photos.splice(index, 1)
  revokePhotoPreview(removedItem)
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

function toggleReservationRuleDetails(dayKey) {
  expandedDayKey.value = expandedDayKey.value === dayKey ? null : dayKey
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

function getReservationRuleSummary(dayKey) {
  const rule = form.reservationRules[dayKey]

  if (!rule.enabled || !rule.startTime || !rule.endTime) {
    return '—'
  }

  return `${rule.startTime} - ${rule.endTime}`
}

function formatAvailabilitySummary(dayKey) {
  const rule = form.reservationRules[dayKey]

  if (!rule.enabled || !rule.startTime || !rule.endTime) {
    return '—'
  }

  return `${rule.startTime} - ${rule.endTime}`
}

function buildPhotosPayload() {
  return form.photos
    .filter((item) => item.kind === 'existing' && item.imageUrl)
    .map((item, index) => ({
      imageUrl: item.imageUrl,
      displayOrder: index,
    }))
}

function buildPhotoFilesPayload() {
  return form.photos.filter((item) => item.kind === 'file' && item.file).map((item) => item.file)
}

function buildPhotoItemsPayload() {
  return form.photos.map((item, index) => ({
    kind: item.kind,
    imageUrl: item.kind === 'existing' ? item.imageUrl : '',
    file: item.kind === 'file' ? item.file : null,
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
    photoFiles: buildPhotoFilesPayload(),
    photoItems: buildPhotoItemsPayload(),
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

onBeforeUnmount(() => {
  clearPhotoItems()
})
</script>

<template>
  <div v-if="isOpen" class="modal-backdrop" @click.self="emit('close')">
    <section class="modal-card">
      <header class="modal-header">
        <h2>{{ title }}</h2>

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
          <small class="support-text">Informe um número maior ou igual a zero.</small>
          <small v-if="errors.capacity" class="field-error">{{ errors.capacity }}</small>
        </label>

        <label class="field field-full">
          <span>Descricao</span>
          <textarea
            v-model="form.description"
            rows="4"
            placeholder="Adicione uma descricao para o ambiente"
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
              <span>Fotos do ambiente</span>
              <small class="support-text">
                Selecione imagens para preview e upload real do ambiente.
              </small>
            </div>

            <button type="button" class="secondary-button" @click="openFilePicker">
              Adicionar foto
            </button>
            <input
              ref="fileInput"
              class="sr-only"
              type="file"
              accept="image/*"
              multiple
              @change="handlePhotoSelection"
            />
          </div>

          <div v-if="form.photos.length" class="photos-group">
            <div v-for="(photo, index) in form.photos" :key="photo.id" class="photo-row">
              <div class="photo-preview">
                <img :src="photo.previewUrl" :alt="`Foto ${index + 1}`" />
              </div>

              <div class="photo-copy">
                <strong>Foto {{ index + 1 }}</strong>
                <span>{{ photo.kind === 'file' ? photo.file.name : 'Imagem já cadastrada' }}</span>
              </div>

              <button
                type="button"
                class="ghost-button remove-photo-button"
                @click="removePhotoItem(index)"
              >
                Remover
              </button>
            </div>
          </div>

          <div v-else class="empty-photo-state">
            Nenhuma foto selecionada.
          </div>
        </fieldset>

        <fieldset class="fieldset field-full">
          <div class="section-header">
            <div>
              <span>Disponibilidade semanal</span>
              <small class="support-text">
                Configure os dias disponíveis com horários de 30 em 30 minutos.
              </small>
            </div>
          </div>

          <div class="availability-list">
            <article
              v-for="day in WEEKDAY_OPTIONS"
              :key="day.key"
              class="availability-item"
              :class="{ 'is-open': expandedDayKey === day.key }"
            >
              <button
                type="button"
                class="availability-summary"
                @click="toggleReservationRuleDetails(day.key)"
              >
                <span class="availability-day">{{ day.label }}</span>
                <span class="availability-value">{{ formatAvailabilitySummary(day.key) }}</span>
              </button>

              <div v-if="expandedDayKey === day.key" class="availability-details">
                <label class="toggle-field">
                  <input
                    v-model="form.reservationRules[day.key].enabled"
                    type="checkbox"
                    @change="toggleReservationDay(day.key)"
                  />
                  <span>Ativo</span>
                </label>

                <div class="availability-times">
                  <label class="field">
                    <span>Horário inicial</span>
                    <select
                      v-model="form.reservationRules[day.key].startTime"
                      :disabled="!form.reservationRules[day.key].enabled"
                      @change="handleReservationRuleStartTimeChange(day.key)"
                      @blur="validateReservationRule(day.key)"
                    >
                      <option value="">Selecione o horário inicial</option>
                      <option
                        v-for="time in reservationRuleStartTimes"
                        :key="`start-${day.key}-${time}`"
                        :value="time"
                      >
                        {{ time }}
                      </option>
                    </select>
                    <small v-if="errors.reservationRules[day.key].startTime" class="field-error">
                      {{ errors.reservationRules[day.key].startTime }}
                    </small>
                  </label>

                  <label class="field">
                    <span>Horário final</span>
                    <select
                      v-model="form.reservationRules[day.key].endTime"
                      :disabled="!form.reservationRules[day.key].enabled || !form.reservationRules[day.key].startTime"
                      @change="validateReservationRule(day.key)"
                      @blur="validateReservationRule(day.key)"
                    >
                      <option value="">Selecione o horário final</option>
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
              </div>
            </article>
          </div>
        </fieldset>

        <label class="toggle-field field-full toggle-section">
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
.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}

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
  width: min(100%, 980px);
  max-height: calc(100vh - 2rem);
  display: grid;
  grid-template-rows: auto minmax(0, 1fr);
  gap: 1.25rem;
  padding: 1.25rem;
  border: 1px solid var(--color-border);
  border-radius: 1.5rem;
  background: rgba(255, 250, 244, 0.98);
  box-shadow: 0 24px 60px rgba(30, 37, 52, 0.18);
  overflow: hidden;
}

.modal-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
}

h2 {
  margin: 0;
  color: var(--color-ink);
  font-size: 1.35rem;
}

.modal-form {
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
  box-shadow: 0 0 0 4px rgba(25, 95, 167, 0.12);
}

textarea {
  min-height: 7.2rem;
  resize: vertical;
}

.toggle-field {
  display: flex;
  align-items: center;
  gap: 0.75rem;
}

.toggle-field input {
  width: 1rem;
  height: 1rem;
  margin: 0;
  accent-color: var(--color-accent);
}

.toggle-section {
  padding: 0.9rem 1rem;
  border: 1px solid rgba(30, 63, 107, 0.1);
  border-radius: 1rem;
  background: rgba(255, 255, 255, 0.72);
}

.fieldset {
  margin: 0;
  padding: 1.15rem;
  border: 1px solid rgba(77, 58, 44, 0.1);
  border-radius: 1.2rem;
  background: rgba(255, 255, 255, 0.52);
}

.section-header {
  display: flex;
  align-items: start;
  justify-content: space-between;
  gap: 1rem;
  margin-bottom: 1rem;
}

.photos-group,
.availability-list {
  display: grid;
  gap: 0.85rem;
}

.photo-row {
  display: grid;
  gap: 0.85rem;
  grid-template-columns: 112px minmax(0, 1fr) auto;
  align-items: center;
  padding: 0.85rem;
  border: 1px solid rgba(30, 63, 107, 0.08);
  border-radius: 1rem;
  background: rgba(255, 255, 255, 0.86);
}

.photo-preview {
  height: 88px;
  overflow: hidden;
  border: 1px solid rgba(30, 63, 107, 0.08);
  border-radius: 0.9rem;
  background: rgba(247, 249, 252, 0.9);
}

.photo-preview img {
  width: 100%;
  height: 100%;
  display: block;
  object-fit: cover;
}

.photo-copy {
  display: grid;
  gap: 0.25rem;
}

.photo-copy strong {
  color: var(--color-ink);
}

.photo-copy span,
.empty-photo-state {
  color: var(--color-muted);
  font-size: 0.9rem;
}

.empty-photo-state {
  padding: 1rem;
  border: 1px dashed var(--color-border);
  border-radius: 1rem;
  text-align: center;
}

.availability-item {
  border: 1px solid rgba(30, 63, 107, 0.1);
  border-radius: 1rem;
  background: rgba(255, 255, 255, 0.86);
}

.availability-summary {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  padding: 0.95rem 1rem;
  border: none;
  border-radius: 1rem;
  background: transparent;
  color: var(--color-ink);
  text-align: left;
  cursor: pointer;
}

.availability-day {
  font-weight: 600;
}

.availability-value {
  color: var(--color-muted);
  font-size: 0.92rem;
}

.availability-details {
  display: grid;
  gap: 0.9rem;
  padding: 0 1rem 1rem;
}

.availability-times {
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
  padding-top: 0.75rem;
  background: linear-gradient(180deg, rgba(255, 250, 244, 0), rgba(255, 250, 244, 0.98) 22%);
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

.secondary-button,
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
  .modal-form,
  .availability-times {
    grid-template-columns: 1fr;
  }

  .photo-row {
    grid-template-columns: 1fr;
  }

  .section-header {
    flex-direction: column;
    align-items: stretch;
  }

  .modal-actions {
    flex-direction: column-reverse;
  }

  .modal-actions button,
  .secondary-button,
  .ghost-button {
    width: 100%;
  }
}
</style>
