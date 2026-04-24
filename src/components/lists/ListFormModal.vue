<script setup>
import { computed, nextTick, onBeforeUnmount, reactive, ref, watch } from 'vue'

import ListFloatingFeedback from '@/components/lists/ListFloatingFeedback.vue'

const props = defineProps({
  isOpen: {
    type: Boolean,
    default: false,
  },
  mode: {
    type: String,
    default: 'create',
  },
  list: {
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

const emit = defineEmits(['close', 'save', 'dismiss-feedback'])

const formRef = ref(null)
const formError = ref('')
const localFeedback = ref(null)
const items = ref([])
const form = reactive({
  name: '',
  description: '',
  startsAt: '',
  endsAt: '',
  active: true,
})

const isEditMode = computed(() => props.mode === 'edit')
const modalTitle = computed(() => (isEditMode.value ? 'Editar lista' : 'Nova lista'))
const saveLabel = computed(() => (props.saving ? 'Salvando...' : 'Salvar'))
const activeFeedback = computed(() => (props.feedback?.text ? props.feedback : localFeedback.value))

let itemDraftId = 0
let previousBodyOverflow = ''
let localFeedbackTimer

function normalizeId(value) {
  const normalizedId = Number(value)
  return Number.isFinite(normalizedId) && normalizedId > 0 ? normalizedId : null
}

function nextItemLocalId() {
  itemDraftId += 1
  return `list-item-${itemDraftId}`
}

function formatDateTimeLocal(value) {
  return value ? String(value).slice(0, 16) : ''
}

function createEditableItem(item = {}) {
  const persistedImageUrl = String(item?.imageUrl || '').trim()

  return {
    localId: item?.id ? `existing-${item.id}` : nextItemLocalId(),
    id: normalizeId(item?.id),
    name: String(item?.name || '').trim(),
    description: String(item?.description || '').trim(),
    totalQuantity: Number(item?.totalQuantity) || 1,
    imageUrl: persistedImageUrl,
    previewUrl: persistedImageUrl,
    file: null,
    previewIsObjectUrl: false,
  }
}

function revokeItemPreview(item) {
  if (item?.previewIsObjectUrl && item.previewUrl) {
    URL.revokeObjectURL(item.previewUrl)
  }
}

function cleanupItemPreviews() {
  items.value.forEach((item) => revokeItemPreview(item))
}

function clearLocalFeedback() {
  window.clearTimeout(localFeedbackTimer)
  localFeedback.value = null
}

function clearFormError() {
  formError.value = ''
  clearLocalFeedback()
}

function setLocalFeedback(type, text, timeout = 4600) {
  localFeedback.value = { type, text }
  window.clearTimeout(localFeedbackTimer)

  if (timeout > 0) {
    localFeedbackTimer = window.setTimeout(() => {
      localFeedback.value = null
    }, timeout)
  }
}

function setFormError(message) {
  formError.value = message
  setLocalFeedback('error', message)
}

function resetForm() {
  cleanupItemPreviews()

  form.name = props.list?.name || ''
  form.description = props.list?.description || ''
  form.startsAt = formatDateTimeLocal(props.list?.startsAt)
  form.endsAt = formatDateTimeLocal(props.list?.endsAt)
  form.active = props.list?.active ?? true
  items.value = Array.isArray(props.list?.items)
    ? props.list.items.map((item) => createEditableItem(item))
    : []
  clearFormError()
}

function lockBodyScroll() {
  if (typeof document === 'undefined') {
    return
  }

  previousBodyOverflow = document.body.style.overflow
  document.body.style.overflow = 'hidden'
}

function unlockBodyScroll() {
  if (typeof document === 'undefined') {
    return
  }

  document.body.style.overflow = previousBodyOverflow
}

function addItem() {
  clearFormError()
  items.value = [...items.value, createEditableItem()]
}

function removeItem(localId) {
  clearFormError()
  const item = items.value.find((entry) => entry.localId === localId)
  revokeItemPreview(item)
  items.value = items.value.filter((entry) => entry.localId !== localId)
}

function updateItem(localId, patch) {
  clearFormError()
  items.value = items.value.map((item) =>
    item.localId === localId
      ? {
          ...item,
          ...patch,
        }
      : item,
  )
}

function hasMeaningfulItemData(item) {
  return Boolean(
    String(item?.name || '').trim() ||
    String(item?.description || '').trim() ||
    Number(item?.totalQuantity) ||
    item?.previewUrl ||
    item?.file,
  )
}

function handleItemImageChange(event, localId) {
  const target = event.target
  const [file] = Array.from(target?.files || [])

  if (!(file instanceof File)) {
    return
  }

  if (!file.type.startsWith('image/')) {
    setFormError('Selecione um arquivo de imagem valido para o item.')
    target.value = ''
    return
  }

  const currentItem = items.value.find((item) => item.localId === localId)
  revokeItemPreview(currentItem)

  updateItem(localId, {
    file,
    previewUrl: URL.createObjectURL(file),
    previewIsObjectUrl: true,
  })

  clearFormError()
  target.value = ''
}

function clearItemImage(localId) {
  clearFormError()
  const currentItem = items.value.find((item) => item.localId === localId)
  revokeItemPreview(currentItem)

  updateItem(localId, {
    file: null,
    imageUrl: '',
    previewUrl: '',
    previewIsObjectUrl: false,
  })
}

async function focusField(selector) {
  await nextTick()

  const field = formRef.value?.querySelector(selector)

  if (!(field instanceof HTMLElement)) {
    return
  }

  field.scrollIntoView({
    behavior: 'smooth',
    block: 'center',
  })

  if (typeof field.focus === 'function') {
    field.focus()
  }
}

async function validateBaseForm() {
  if (!form.name.trim()) {
    setFormError('Informe o nome da lista.')
    await focusField('[name="list-name"]')
    return false
  }

  if (!form.startsAt || !form.endsAt) {
    setFormError('Preencha o periodo da lista.')
    await focusField(form.startsAt ? '[name="list-ends-at"]' : '[name="list-starts-at"]')
    return false
  }

  const startsAt = new Date(form.startsAt)
  const endsAt = new Date(form.endsAt)

  if (
    !Number.isNaN(startsAt.getTime()) &&
    !Number.isNaN(endsAt.getTime()) &&
    endsAt.getTime() < startsAt.getTime()
  ) {
    setFormError('O fim do periodo precisa ser posterior ao inicio da lista.')
    await focusField('[name="list-ends-at"]')
    return false
  }

  return true
}

async function normalizeItemsForSubmit() {
  const meaningfulItems = items.value.filter(hasMeaningfulItemData)

  for (const item of meaningfulItems) {
    if (!item.name.trim()) {
      setFormError('Todo item da lista precisa ter um nome.')
      await focusField(`[data-item-name-input="${item.localId}"]`)
      return null
    }

    const totalQuantity = Number(item.totalQuantity)

    if (!Number.isFinite(totalQuantity) || totalQuantity < 1) {
      setFormError('A quantidade disponivel do item deve ser maior ou igual a 1.')
      await focusField(`[data-item-quantity-input="${item.localId}"]`)
      return null
    }
  }

  return meaningfulItems.map((item) => ({
    id: item.id,
    name: item.name.trim(),
    description: item.description.trim(),
    totalQuantity: Number(item.totalQuantity),
    imageUrl: item.imageUrl,
    file: item.file,
  }))
}

function handleDismissFeedback() {
  if (props.feedback?.text) {
    emit('dismiss-feedback')
    return
  }

  clearFormError()
}

async function handleSubmit() {
  clearFormError()

  if (!(await validateBaseForm())) {
    return
  }

  if (formRef.value instanceof HTMLFormElement && !formRef.value.reportValidity()) {
    return
  }

  const normalizedItems = await normalizeItemsForSubmit()

  if (!normalizedItems) {
    return
  }

  emit('save', {
    name: form.name.trim(),
    description: form.description.trim(),
    startsAt: form.startsAt,
    endsAt: form.endsAt,
    active: form.active,
    items: normalizedItems,
  })
}

watch(
  () => [props.isOpen, props.mode, props.list],
  () => {
    if (props.isOpen) {
      resetForm()
    }
  },
  { immediate: true },
)

watch(
  () => props.isOpen,
  (isOpen) => {
    if (isOpen) {
      lockBodyScroll()
      return
    }

    unlockBodyScroll()
    clearFormError()
  },
  { immediate: true },
)

onBeforeUnmount(() => {
  cleanupItemPreviews()
  unlockBodyScroll()
  clearLocalFeedback()
})
</script>

<template>
  <div v-if="isOpen" class="modal-backdrop" @click.self="emit('close')">
    <section class="modal-card">
      <header class="modal-header">
        <div class="modal-title">
          <h2>{{ modalTitle }}</h2>
          <p>Cadastre os dados principais da lista e organize os itens disponiveis.</p>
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

      <ListFloatingFeedback
        :feedback="activeFeedback"
        layer="modal"
        @close="handleDismissFeedback"
      />

      <form ref="formRef" class="modal-body" @submit.prevent="handleSubmit">
        <p v-if="formError" class="feedback-message error">
          {{ formError }}
        </p>

        <section class="form-section">
          <div class="section-header">
            <strong>Dados da lista</strong>
          </div>

          <div class="fields-grid">
            <label class="field field-full">
              <span>Nome da lista</span>
              <input
                v-model="form.name"
                name="list-name"
                type="text"
                placeholder="Digite o nome da lista"
                required
                @input="clearFormError"
              />
            </label>

            <label class="field field-full">
              <span>Descricao</span>
              <textarea
                v-model="form.description"
                name="list-description"
                rows="3"
                placeholder="Descreva o objetivo da lista"
                @input="clearFormError"
              ></textarea>
            </label>

            <label class="field">
              <span>Inicio da disponibilidade</span>
              <input
                v-model="form.startsAt"
                name="list-starts-at"
                type="datetime-local"
                required
                @input="clearFormError"
              />
            </label>

            <label class="field">
              <span>Fim da disponibilidade</span>
              <input
                v-model="form.endsAt"
                name="list-ends-at"
                type="datetime-local"
                required
                @input="clearFormError"
              />
            </label>
          </div>

          <label class="toggle-row">
            <div class="toggle-copy">
              <strong>Lista ativa</strong>
              <p>Controle se a lista pode ser usada normalmente na rotina administrativa.</p>
            </div>

            <input v-model="form.active" type="checkbox" />
          </label>
        </section>

        <section class="form-section">
          <div class="section-header section-header-inline">
            <div>
              <strong>Itens da lista</strong>
              <p>Adicione, edite ou remova os itens que farao parte desta lista.</p>
            </div>

            <button type="button" class="secondary-button" @click="addItem">Adicionar item</button>
          </div>

          <div v-if="!items.length" class="empty-items-state">
            <strong>Nenhum item cadastrado</strong>
            <p>Adicione itens para montar a lista antes de salvar.</p>
          </div>

          <div v-else class="items-list">
            <article v-for="(item, index) in items" :key="item.localId" class="item-card">
              <div class="item-card-header">
                <div class="item-card-copy">
                  <strong>Item {{ index + 1 }}</strong>
                  <p>Nome, quantidade, descricao e imagem opcional.</p>
                </div>

                <button type="button" class="item-remove-button" @click="removeItem(item.localId)">
                  Remover
                </button>
              </div>

              <div class="item-card-layout">
                <div class="item-media-column">
                  <div class="item-image-frame">
                    <img
                      v-if="item.previewUrl"
                      :src="item.previewUrl"
                      :alt="`Imagem do item ${item.name || 'sem nome'}`"
                    />
                    <div v-else class="item-image-placeholder">
                      <span>Imagem</span>
                    </div>
                  </div>

                  <div class="item-image-actions">
                    <label class="upload-trigger">
                      <input
                        type="file"
                        accept="image/*"
                        @change="handleItemImageChange($event, item.localId)"
                      />
                      <span>{{ item.previewUrl ? 'Trocar imagem' : 'Enviar imagem' }}</span>
                    </label>

                    <button
                      v-if="item.previewUrl"
                      type="button"
                      class="secondary-button compact-button"
                      @click="clearItemImage(item.localId)"
                    >
                      Remover imagem
                    </button>
                  </div>
                </div>

                <div class="fields-grid item-fields-grid">
                  <label class="field">
                    <span>Nome</span>
                    <input
                      :value="item.name"
                      :data-item-name-input="item.localId"
                      type="text"
                      placeholder="Nome do item"
                      @input="updateItem(item.localId, { name: $event.target.value })"
                    />
                  </label>

                  <label class="field">
                    <span>Quantidade disponivel</span>
                    <input
                      :value="item.totalQuantity"
                      :data-item-quantity-input="item.localId"
                      type="number"
                      min="1"
                      step="1"
                      placeholder="0"
                      @input="updateItem(item.localId, { totalQuantity: $event.target.value })"
                    />
                  </label>

                  <label class="field field-full">
                    <span>Descricao</span>
                    <textarea
                      :value="item.description"
                      rows="2"
                      placeholder="Descricao basica do item"
                      @input="updateItem(item.localId, { description: $event.target.value })"
                    ></textarea>
                  </label>
                </div>
              </div>
            </article>
          </div>
        </section>
      </form>

      <footer class="modal-actions">
        <button type="button" class="ghost-button" @click="emit('close')">Cancelar</button>
        <button type="button" :disabled="saving" @click="handleSubmit">
          {{ saveLabel }}
        </button>
      </footer>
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
  overflow: hidden;
  background: rgba(19, 24, 35, 0.45);
  backdrop-filter: blur(6px);
}

.modal-card {
  position: relative;
  width: min(100%, 920px);
  max-height: calc(100vh - 2rem);
  display: flex;
  flex-direction: column;
  gap: 0.72rem;
  padding: 0.95rem;
  overflow: hidden;
  border: 1px solid var(--color-border);
  border-radius: 1.5rem;
  background: rgba(255, 255, 255, 0.98);
  box-shadow: 0 24px 60px rgba(30, 37, 52, 0.18);
}

.modal-header,
.modal-actions,
.item-card-header {
  display: flex;
  align-items: start;
  justify-content: space-between;
  gap: 0.8rem;
}

.modal-title,
.form-section,
.section-header,
.modal-body,
.fields-grid,
.field,
.items-list,
.item-card-copy,
.item-media-column {
  display: grid;
  gap: 0.72rem;
}

.modal-title {
  gap: 0.2rem;
}

.modal-title h2,
.modal-title p,
.section-header p,
.item-card-copy p {
  margin: 0;
}

.modal-title h2,
.section-header strong,
.toggle-copy strong,
.item-card-copy strong {
  color: var(--color-ink);
}

.modal-title p,
.section-header p,
.toggle-copy p,
.field-hint,
.empty-items-state p,
.item-card-copy p {
  color: var(--color-muted);
  line-height: 1.6;
}

.modal-body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding-right: 0.15rem;
  overscroll-behavior: contain;
}

.form-section {
  padding: 0.85rem;
  border: 1px solid rgba(30, 63, 107, 0.1);
  border-radius: 0.95rem;
  background: rgba(247, 249, 252, 0.68);
}

.section-header-inline {
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: start;
}

.fields-grid {
  grid-template-columns: repeat(2, minmax(0, 1fr));
}

.item-fields-grid {
  align-content: start;
}

.field-full {
  grid-column: 1 / -1;
}

.field {
  gap: 0.36rem;
}

.field span {
  color: var(--color-ink);
  font-size: 0.9rem;
  font-weight: 600;
}

input[type='text'],
input[type='number'],
input[type='datetime-local'],
textarea {
  width: 100%;
  padding: 0.72rem 0.85rem;
  border: 1px solid var(--color-border);
  border-radius: 0.88rem;
  background: rgba(255, 255, 255, 0.9);
  color: var(--color-ink);
  font: inherit;
  resize: vertical;
}

input[type='text']:focus,
input[type='number']:focus,
input[type='datetime-local']:focus,
textarea:focus {
  outline: none;
  border-color: #195fa7;
  box-shadow: 0 0 0 4px rgba(25, 95, 167, 0.12);
}

textarea {
  min-height: 5.2rem;
}

.toggle-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
}

.toggle-copy {
  display: grid;
  gap: 0.18rem;
}

.toggle-copy p,
.empty-items-state strong {
  margin: 0;
}

.toggle-row input {
  width: 1.05rem;
  height: 1.05rem;
  accent-color: #195fa7;
}

.empty-items-state {
  display: grid;
  gap: 0.45rem;
  padding: 1rem 0.95rem;
  border: 1px dashed rgba(30, 63, 107, 0.16);
  border-radius: 1rem;
  text-align: center;
}

.empty-items-state strong {
  color: var(--color-ink);
}

.item-card {
  display: grid;
  gap: 0.72rem;
  padding: 0.8rem 0.85rem;
  border: 1px solid rgba(30, 63, 107, 0.1);
  border-radius: 0.95rem;
  background: rgba(255, 255, 255, 0.92);
}

.item-card-header {
  align-items: flex-start;
}

.item-card-copy p {
  font-size: 0.84rem;
}

.item-card-layout {
  display: grid;
  grid-template-columns: minmax(90px, 108px) minmax(0, 1fr);
  gap: 0.8rem;
  align-items: start;
}

.item-image-frame {
  width: 100%;
  overflow: hidden;
  border-radius: 0.9rem;
  background: rgba(240, 247, 255, 0.94);
  border: 1px solid rgba(30, 63, 107, 0.08);
}

.item-image-frame img,
.item-image-placeholder {
  width: 100%;
  aspect-ratio: 1 / 1;
}

.item-image-frame img {
  display: block;
  object-fit: cover;
}

.item-image-placeholder {
  display: grid;
  place-items: center;
}

.item-image-placeholder span {
  color: var(--color-muted);
  font-size: 0.84rem;
  font-weight: 700;
  letter-spacing: 0.05em;
  text-transform: uppercase;
}

.item-image-actions {
  display: grid;
  gap: 0.45rem;
}

.upload-trigger {
  position: relative;
  overflow: hidden;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 2.45rem;
  padding: 0.65rem 0.8rem;
  border: 1px solid rgba(30, 63, 107, 0.12);
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.92);
  color: var(--color-ink);
  font-size: 0.86rem;
  font-weight: 700;
  cursor: pointer;
  text-align: center;
}

.upload-trigger input {
  position: absolute;
  inset: 0;
  opacity: 0;
  cursor: pointer;
}

.feedback-message {
  margin: 0;
  padding: 0.8rem 0.9rem;
  border-radius: 0.9rem;
  font-size: 0.92rem;
  font-weight: 600;
}

.feedback-message.error {
  background: rgba(181, 54, 44, 0.12);
  color: #9f2f29;
}

.modal-actions {
  flex-shrink: 0;
  align-items: center;
  justify-content: end;
  padding-top: 0.75rem;
  border-top: 1px solid rgba(30, 63, 107, 0.08);
  background: rgba(255, 255, 255, 0.96);
}

button {
  padding: 0.74rem 1rem;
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
.icon-close-button,
.item-remove-button {
  border: 1px solid rgba(30, 63, 107, 0.12);
  background: rgba(255, 255, 255, 0.92);
  color: var(--color-ink);
}

.item-remove-button {
  padding: 0.56rem 0.82rem;
  font-size: 0.84rem;
}

.compact-button {
  width: 100%;
  padding: 0.65rem 0.8rem;
  font-size: 0.84rem;
}

.icon-close-button {
  width: 2rem;
  min-width: 2rem;
  height: 2rem;
  padding: 0;
  border-radius: 0.75rem;
  font-size: 0.8rem;
}

@media (max-width: 760px) {
  .modal-backdrop {
    align-items: flex-end;
    padding: 0.75rem;
  }

  .modal-card {
    width: 100%;
    max-height: calc(100vh - 0.75rem);
    padding: 0.9rem;
    border-bottom-right-radius: 0;
    border-bottom-left-radius: 0;
  }

  .fields-grid,
  .section-header-inline {
    grid-template-columns: 1fr;
  }

  .toggle-row,
  .modal-actions,
  .item-card-header {
    flex-direction: column;
    align-items: stretch;
  }

  .item-card-layout {
    grid-template-columns: 1fr;
    gap: 0.72rem;
  }

  .item-media-column {
    grid-template-columns: 88px minmax(0, 1fr);
    align-items: start;
  }

  .item-image-frame {
    max-width: 88px;
  }

  .modal-actions button,
  .ghost-button,
  .secondary-button,
  .item-remove-button,
  .upload-trigger,
  .compact-button {
    width: 100%;
  }
}

@media (max-width: 520px) {
  .item-media-column {
    grid-template-columns: 1fr;
  }

  .item-image-frame {
    max-width: 100%;
  }
}
</style>
