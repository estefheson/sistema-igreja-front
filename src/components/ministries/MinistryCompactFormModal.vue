<script setup>
import { computed, reactive, watch } from 'vue'

const props = defineProps({
  isOpen: {
    type: Boolean,
    default: false,
  },
  mode: {
    type: String,
    default: 'create',
  },
  ministry: {
    type: Object,
    default: null,
  },
  saving: {
    type: Boolean,
    default: false,
  },
})

const emit = defineEmits(['close', 'save'])

const form = reactive({
  name: '',
  description: '',
  active: true,
})

const errors = reactive({
  name: '',
})

const isEditMode = computed(() => props.mode === 'edit')
const title = computed(() => (isEditMode.value ? 'Editar ministerio' : 'Novo ministerio'))

function resetErrors() {
  errors.name = ''
}

function resetForm() {
  form.name = props.ministry?.name || ''
  form.description = props.ministry?.description || ''
  form.active = props.ministry?.active ?? true
  resetErrors()
}

function validateName() {
  if (!form.name.trim()) {
    errors.name = 'Informe o nome do ministerio.'
    return false
  }

  errors.name = ''
  return true
}

function handleSubmit() {
  if (!validateName()) {
    return
  }

  emit('save', {
    name: form.name.trim(),
    description: form.description.trim(),
    active: form.active,
  })
}

watch(
  () => [props.isOpen, props.mode, props.ministry],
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
          <span>Nome</span>
          <input
            v-model="form.name"
            type="text"
            placeholder="Digite o nome do ministerio"
            required
          />
          <small v-if="errors.name" class="field-error">{{ errors.name }}</small>
        </label>

        <label class="field field-full">
          <span>Descricao</span>
          <textarea
            v-model="form.description"
            rows="4"
            placeholder="Adicione uma descricao para o ministerio"
          />
        </label>

        <label class="toggle-field field-full">
          <input v-model="form.active" type="checkbox" />
          <span>Ministerio ativo</span>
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
  display: grid;
  place-items: center;
  padding: 1rem;
  background: rgba(19, 24, 35, 0.45);
  backdrop-filter: blur(6px);
}

.modal-card {
  width: min(100%, 680px);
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

.field-error {
  color: #9f2f29;
  font-size: 0.82rem;
  font-weight: 600;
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

  .modal-actions button,
  .ghost-button {
    width: 100%;
  }
}
</style>
