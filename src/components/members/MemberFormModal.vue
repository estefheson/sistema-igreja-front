<script setup>
import { computed, reactive, watch } from 'vue'

import {
  MEMBER_DESCRIPTION_MAX_LENGTH,
  clearMemberCreateDraft,
  createEmptyMemberForm,
  formatPhoneInput,
  hasMemberFormContent,
  isValidCpf,
  limitDigits,
  loadMemberCreateDraft,
  normalizeDescription,
  sanitizePhone,
  saveMemberCreateDraft,
  serializeMemberDraft,
} from '@/utils/memberForm'

const props = defineProps({
  isOpen: {
    type: Boolean,
    default: false,
  },
  mode: {
    type: String,
    default: 'create',
  },
  member: {
    type: Object,
    default: null,
  },
  saving: {
    type: Boolean,
    default: false,
  },
  clearDraftSignal: {
    type: Number,
    default: 0,
  },
})

const emit = defineEmits(['close', 'save'])

const form = reactive(createEmptyMemberForm())
const errors = reactive({
  cpf: '',
})

const isEditMode = computed(() => props.mode === 'edit')
const title = computed(() => (isEditMode.value ? 'Editar membro' : 'Novo membro'))
const hasCreateFormData = computed(() => !isEditMode.value && hasMemberFormContent(form))
const descriptionLength = computed(() => form.description.length)

function normalizeDate(value) {
  if (!value) {
    return ''
  }

  return String(value).slice(0, 10)
}

function resetErrors() {
  errors.cpf = ''
}

function applyFormValues(values) {
  form.fullName = values.fullName || ''
  form.cpf = limitDigits(values.cpf, 11)
  form.birthDate = normalizeDate(values.birthDate)
  form.email = values.email || ''
  form.phone = formatPhoneInput(values.phone)
  form.membershipStartDate = normalizeDate(values.membershipStartDate)
  form.description = normalizeDescription(values.description)
  form.active = values.active ?? true
}

function resetForm() {
  const nextValues = isEditMode.value
    ? {
        fullName: props.member?.fullName || '',
        cpf: props.member?.cpf || '',
        birthDate: props.member?.birthDate || '',
        email: props.member?.email || '',
        phone: props.member?.phone || '',
        membershipStartDate: props.member?.membershipStartDate || '',
        description: props.member?.description || '',
        active: props.member?.active ?? true,
      }
    : loadMemberCreateDraft() || createEmptyMemberForm()

  applyFormValues(nextValues)
  resetErrors()
}

function validateCpf() {
  if (!form.cpf) {
    errors.cpf = 'Informe o CPF.'
    return false
  }

  if (form.cpf.length !== 11) {
    errors.cpf = 'CPF incompleto. Informe 11 digitos.'
    return false
  }

  if (!isValidCpf(form.cpf)) {
    errors.cpf = 'CPF invalido.'
    return false
  }

  errors.cpf = ''
  return true
}

function handleCpfInput(event) {
  form.cpf = limitDigits(event.target.value, 11)

  if (errors.cpf) {
    validateCpf()
  }
}

function handleCpfBlur() {
  validateCpf()
}

function handlePhoneInput(event) {
  form.phone = formatPhoneInput(event.target.value)
}

function handleDescriptionInput(event) {
  form.description = normalizeDescription(event.target.value)
}

function clearCreateForm() {
  applyFormValues(createEmptyMemberForm())
  resetErrors()
  clearMemberCreateDraft()
}

function validateForm() {
  return validateCpf()
}

function handleSubmit() {
  if (!validateForm()) {
    return
  }

  emit('save', {
    fullName: form.fullName.trim(),
    cpf: limitDigits(form.cpf, 11),
    birthDate: form.birthDate || null,
    email: form.email.trim(),
    phone: sanitizePhone(form.phone),
    membershipStartDate: form.membershipStartDate || null,
    description: form.description.trim(),
    active: form.active,
  })
}

watch(
  () => [props.isOpen, props.mode, props.member],
  () => {
    if (props.isOpen) {
      resetForm()
    }
  },
  { immediate: true },
)

watch(
  () => props.clearDraftSignal,
  () => {
    clearMemberCreateDraft()
  },
)

watch(
  form,
  () => {
    if (props.isOpen && !isEditMode.value) {
      const draft = serializeMemberDraft(form)

      if (hasMemberFormContent(draft)) {
        saveMemberCreateDraft(draft)
      } else {
        clearMemberCreateDraft()
      }
    }
  },
  { deep: true },
)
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
        <label class="field field-full">
          <span>Nome completo</span>
          <input v-model="form.fullName" type="text" placeholder="Digite o nome completo" required />
        </label>

        <label class="field">
          <span>CPF</span>
          <input
            :value="form.cpf"
            type="text"
            inputmode="numeric"
            maxlength="11"
            placeholder="Digite apenas os 11 digitos"
            required
            @blur="handleCpfBlur"
            @input="handleCpfInput"
          />
          <small v-if="errors.cpf" class="field-error">{{ errors.cpf }}</small>
        </label>

        <label class="field">
          <span>Data de nascimento</span>
          <input v-model="form.birthDate" type="date" />
        </label>

        <label class="field">
          <span>Email</span>
          <input v-model="form.email" type="email" placeholder="Digite o email" />
        </label>

        <label class="field">
          <span>Telefone</span>
          <input
            :value="form.phone"
            type="text"
            inputmode="numeric"
            maxlength="15"
            placeholder="(83) 99999-0000"
            @input="handlePhoneInput"
          />
        </label>

        <label class="field">
          <span>Inicio da membresia</span>
          <input v-model="form.membershipStartDate" type="date" />
        </label>

        <label class="field field-full">
          <span>Descricao</span>
          <textarea
            :value="form.description"
            rows="4"
            placeholder="Adicione observacoes ou descricao do membro"
            maxlength="1000"
            @input="handleDescriptionInput"
          />
          <small class="field-support description-support">
            {{ descriptionLength }}/{{ MEMBER_DESCRIPTION_MAX_LENGTH }} caracteres
          </small>
        </label>

        <label class="toggle-field field-full">
          <input v-model="form.active" type="checkbox" />
          <span>Membro ativo</span>
        </label>

        <footer class="modal-actions field-full">
          <button
            v-if="hasCreateFormData"
            type="button"
            class="ghost-button"
            @click="clearCreateForm"
          >
            Limpar
          </button>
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
.toggle-field span {
  color: var(--color-ink);
  font-size: 0.94rem;
  font-weight: 600;
}

.field-error,
.field-support {
  font-size: 0.82rem;
}

.field-error {
  color: #9f2f29;
  font-weight: 600;
}

.field-support {
  color: var(--color-muted);
}

.description-support {
  text-align: right;
  font-size: 0.78rem;
}

input,
textarea {
  width: 100%;
  padding: 0.9rem 1rem;
  border: 1px solid var(--color-border);
  border-radius: 0.95rem;
  background: rgba(255, 255, 255, 0.9);
  color: var(--color-ink);
  font: inherit;
}

input:focus,
textarea:focus {
  outline: none;
  border-color: var(--color-accent);
  box-shadow: 0 0 0 4px rgba(184, 103, 60, 0.12);
}

textarea {
  resize: vertical;
  min-height: 7.2rem;
}

.toggle-field {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  padding: 0.85rem 1rem;
  border: 1px solid rgba(30, 63, 107, 0.1);
  border-radius: 1rem;
  background: rgba(255, 255, 255, 0.72);
}

.toggle-field input {
  width: 1rem;
  height: 1rem;
  margin: 0;
  accent-color: var(--color-accent);
}

.modal-actions {
  position: sticky;
  bottom: 0;
  display: flex;
  justify-content: end;
  gap: 0.75rem;
  margin-top: 0.25rem;
  padding-top: 0.75rem;
  background: linear-gradient(180deg, rgba(255, 250, 244, 0), rgba(255, 250, 244, 0.98) 22%);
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
  background: rgba(255, 255, 255, 0.9);
  color: var(--color-ink);
}

.icon-close-button {
  width: 2.4rem;
  min-width: 2.4rem;
  height: 2.4rem;
  padding: 0;
  border: 1px solid var(--color-border);
  border-radius: 0.85rem;
  background: rgba(255, 255, 255, 0.9);
  color: var(--color-ink);
  font-size: 0.92rem;
  font-weight: 700;
}

@media (max-width: 640px) {
  .modal-card {
    padding: 1.25rem;
  }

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
