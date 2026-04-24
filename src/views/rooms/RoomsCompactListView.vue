<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'

import RoomFormModal from '@/components/rooms/RoomCompactFormModal.vue'
import {
  createRoom,
  getRoomById,
  getRooms,
  updateRoom,
  updateRoomActive,
  uploadRoomPhoto,
} from '@/api/rooms'

const rooms = ref([])
const isLoading = ref(false)
const isSavingForm = ref(false)
const loadingDetailsId = ref(null)
const togglingRoomId = ref(null)
const feedback = ref(null)
const activeActionMenuId = ref(null)

const isFormModalOpen = ref(false)
const formMode = ref('create')
const selectedRoom = ref(null)

let feedbackTimer

function normalizeRoom(room) {
  return {
    ...room,
    active: Boolean(room?.active),
  }
}

function getErrorMessage(error, fallbackMessage) {
  return error?.response?.data?.message || error?.message || fallbackMessage
}

function setFeedback(type, text) {
  feedback.value = { type, text }

  window.clearTimeout(feedbackTimer)
  feedbackTimer = window.setTimeout(() => {
    feedback.value = null
  }, 4000)
}

function formatValue(value) {
  return value || '-'
}

function formatCapacity(value) {
  const normalized = Number(value)

  if (!Number.isFinite(normalized) || normalized < 0) {
    return 'Capacidade não definida'
  }

  return `${normalized} pessoa${normalized === 1 ? '' : 's'}`
}

const resultsLabel = computed(() => `Ambientes (${rooms.value.length})`)

async function fetchRooms() {
  isLoading.value = true
  activeActionMenuId.value = null

  try {
    const data = await getRooms()
    rooms.value = Array.isArray(data) ? data.map(normalizeRoom) : []
  } catch (error) {
    setFeedback('error', getErrorMessage(error, 'Não foi possível carregar os ambientes.'))
  } finally {
    isLoading.value = false
  }
}

function openCreateModal() {
  formMode.value = 'create'
  selectedRoom.value = null
  isFormModalOpen.value = true
}

async function openEditModal(room) {
  activeActionMenuId.value = null
  loadingDetailsId.value = room.id

  try {
    const data = await getRoomById(room.id)
    selectedRoom.value = normalizeRoom(data)
    formMode.value = 'edit'
    isFormModalOpen.value = true
  } catch (error) {
    setFeedback('error', getErrorMessage(error, 'Não foi possível carregar o ambiente.'))
  } finally {
    loadingDetailsId.value = null
  }
}

function closeFormModal() {
  isFormModalOpen.value = false
  selectedRoom.value = null
}

function buildExistingPhotosPayload(photoItems = []) {
  return photoItems
    .filter((item) => item?.kind === 'existing' && item?.imageUrl)
    .map((item, index) => ({
      imageUrl: item.imageUrl,
      displayOrder: Number.isFinite(item.displayOrder) ? item.displayOrder : index,
    }))
    .sort((left, right) => left.displayOrder - right.displayOrder)
}

async function uploadPendingRoomPhotos(roomId, photoItems = []) {
  const pendingUploads = photoItems.filter(
    (item) => item?.kind === 'file' && item.file instanceof File,
  )

  const uploadedPhotos = []

  for (const item of pendingUploads) {
    const uploadedPhoto = await uploadRoomPhoto(roomId, item.file, item.displayOrder)
    uploadedPhotos.push({
      imageUrl: uploadedPhoto?.imageUrl || '',
      displayOrder: Number.isFinite(item.displayOrder) ? item.displayOrder : uploadedPhotos.length,
    })
  }

  return uploadedPhotos.filter((item) => item.imageUrl)
}

function buildFinalPhotosPayload(photoItems = [], uploadedPhotos = []) {
  const uploadedPhotosByOrder = new Map(
    uploadedPhotos.map((item) => [item.displayOrder, item.imageUrl]),
  )

  return photoItems
    .map((item, index) => {
      const displayOrder = Number.isFinite(item?.displayOrder) ? item.displayOrder : index

      if (item?.kind === 'existing' && item?.imageUrl) {
        return {
          imageUrl: item.imageUrl,
          displayOrder,
        }
      }

      if (item?.kind === 'file') {
        const imageUrl = uploadedPhotosByOrder.get(displayOrder) || ''

        if (imageUrl) {
          return {
            imageUrl,
            displayOrder,
          }
        }
      }

      return null
    })
    .filter(Boolean)
    .sort((left, right) => left.displayOrder - right.displayOrder)
}

async function handleSaveRoom(payload) {
  isSavingForm.value = true

  try {
    const { photoItems = [], photos = [], photoFiles, ...roomPayload } = payload
    const existingPhotos = photoItems.length ? buildExistingPhotosPayload(photoItems) : photos
    const basePayload = {
      ...roomPayload,
      photos: existingPhotos,
    }

    void photoFiles

    if (formMode.value === 'create') {
      const createdRoom = await createRoom(basePayload)

      if (photoItems.length) {
        const uploadedPhotos = await uploadPendingRoomPhotos(createdRoom.id, photoItems)
        const finalPhotos = buildFinalPhotosPayload(photoItems, uploadedPhotos)

        if (finalPhotos.length) {
          await updateRoom(createdRoom.id, {
            ...roomPayload,
            photos: finalPhotos,
          })
        }
      }

      setFeedback('success', 'Ambiente criado com sucesso.')
    } else {
      await updateRoom(selectedRoom.value.id, basePayload)

      if (photoItems.length) {
        const uploadedPhotos = await uploadPendingRoomPhotos(selectedRoom.value.id, photoItems)

        if (uploadedPhotos.length) {
          const finalPhotos = buildFinalPhotosPayload(photoItems, uploadedPhotos)

          await updateRoom(selectedRoom.value.id, {
            ...roomPayload,
            photos: finalPhotos,
          })
        }
      }

      setFeedback('success', 'Ambiente atualizado com sucesso.')
    }

    closeFormModal()
    await fetchRooms()
  } catch (error) {
    setFeedback('error', getErrorMessage(error, 'Não foi possível salvar o ambiente.'))
  } finally {
    isSavingForm.value = false
  }
}

async function handleToggleActive(room) {
  activeActionMenuId.value = null
  togglingRoomId.value = room.id

  try {
    await updateRoomActive(room.id, { active: !room.active })
    setFeedback('success', `Ambiente ${room.active ? 'inativado' : 'ativado'} com sucesso.`)
    await fetchRooms()
  } catch (error) {
    setFeedback('error', getErrorMessage(error, 'Não foi possível atualizar o status do ambiente.'))
  } finally {
    togglingRoomId.value = null
  }
}

function toggleActionMenu(roomId) {
  activeActionMenuId.value = activeActionMenuId.value === roomId ? null : roomId
}

function closeActionMenuOnOutsideClick(event) {
  const target = event.target

  if (!(target instanceof Element)) {
    return
  }

  if (!target.closest('.mobile-actions')) {
    activeActionMenuId.value = null
  }
}

onMounted(() => {
  fetchRooms()
  window.addEventListener('click', closeActionMenuOnOutsideClick)
})

onBeforeUnmount(() => {
  window.clearTimeout(feedbackTimer)
  window.removeEventListener('click', closeActionMenuOnOutsideClick)
})
</script>

<template>
  <section class="rooms-page">
    <div class="page-actions">
      <button type="button" class="primary-button" @click="openCreateModal">Novo ambiente</button>
    </div>

    <p v-if="feedback" class="feedback-message" :class="feedback.type">
      {{ feedback.text }}
    </p>

    <section class="results-card">
      <div class="results-toolbar">
        <strong>{{ resultsLabel }}</strong>
      </div>

      <div v-if="isLoading" class="empty-state">
        <strong>Carregando ambientes...</strong>
        <p>Estamos buscando os dados atualizados da base.</p>
      </div>

      <div v-else-if="!rooms.length" class="empty-state">
        <strong>Nenhum ambiente encontrado</strong>
        <p>Cadastre um novo ambiente para começar a organizar as reservas.</p>
      </div>

      <template v-else>
        <div class="rooms-mobile-list">
          <article v-for="room in rooms" :key="room.id" class="room-card">
            <div class="room-card-header">
              <div class="room-card-main">
                <strong>{{ formatValue(room.name) }}</strong>
                <p>{{ formatCapacity(room.capacity) }}</p>
              </div>

              <div class="mobile-actions">
                <button
                  type="button"
                  class="icon-action-button"
                  :aria-expanded="activeActionMenuId === room.id ? 'true' : 'false'"
                  @click.stop="toggleActionMenu(room.id)"
                >&#8942;</button>

                <div v-if="activeActionMenuId === room.id" class="action-menu">
                  <button
                    type="button"
                    class="action-menu-item"
                    :disabled="loadingDetailsId === room.id"
                    @click="openEditModal(room)"
                  >
                    {{ loadingDetailsId === room.id ? 'Abrindo...' : 'Editar' }}
                  </button>

                  <button
                    type="button"
                    class="action-menu-item"
                    :disabled="togglingRoomId === room.id"
                    @click="handleToggleActive(room)"
                  >
                    {{
                      togglingRoomId === room.id
                        ? 'Salvando...'
                        : room.active
                          ? 'Inativar'
                          : 'Ativar'
                    }}
                  </button>
                </div>
              </div>
            </div>

            <div class="room-card-footer">
              <span class="status-badge" :class="room.active ? 'is-active' : 'is-inactive'">
                {{ room.active ? 'Ativo' : 'Inativo' }}
              </span>
            </div>
          </article>
        </div>

        <div class="rooms-desktop-table">
          <table>
            <thead>
              <tr>
                <th>Nome</th>
                <th>Capacidade</th>
                <th>Status</th>
                <th>Ações</th>
              </tr>
            </thead>

            <tbody>
              <tr v-for="room in rooms" :key="room.id">
                <td>{{ formatValue(room.name) }}</td>
                <td>{{ formatCapacity(room.capacity) }}</td>
                <td>
                  <span class="status-badge" :class="room.active ? 'is-active' : 'is-inactive'">
                    {{ room.active ? 'Ativo' : 'Inativo' }}
                  </span>
                </td>
                <td>
                  <div class="actions-cell">
                    <button
                      type="button"
                      class="secondary-button"
                      :disabled="loadingDetailsId === room.id"
                      @click="openEditModal(room)"
                    >
                      {{ loadingDetailsId === room.id ? 'Abrindo...' : 'Editar' }}
                    </button>

                    <button
                      type="button"
                      class="secondary-button"
                      :disabled="togglingRoomId === room.id"
                      @click="handleToggleActive(room)"
                    >
                      {{
                        togglingRoomId === room.id
                          ? 'Salvando...'
                          : room.active
                            ? 'Inativar'
                            : 'Ativar'
                      }}
                    </button>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </template>
    </section>

    <RoomFormModal
      :is-open="isFormModalOpen"
      :mode="formMode"
      :room="selectedRoom"
      :saving="isSavingForm"
      @close="closeFormModal"
      @save="handleSaveRoom"
    />
  </section>
</template>

<style scoped>
.rooms-page {
  display: grid;
  gap: 1rem;
}

.page-actions,
.results-toolbar,
.room-card-header,
.room-card-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
}

.page-actions {
  justify-content: end;
}

.feedback-message {
  margin: 0;
  padding: 0.95rem 1rem;
  border-radius: 1rem;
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

.results-card {
  display: grid;
  gap: 1rem;
  padding: 1.25rem;
  border: 1px solid var(--color-border);
  border-radius: 1.5rem;
  background: rgba(255, 255, 255, 0.94);
  box-shadow: 0 18px 38px rgba(24, 33, 52, 0.06);
}

.results-toolbar strong {
  color: var(--color-ink);
  font-size: 1.05rem;
}

.empty-state {
  display: grid;
  gap: 0.5rem;
  padding: 2rem 1rem;
  border: 1px dashed var(--color-border);
  border-radius: 1rem;
  text-align: center;
}

.empty-state strong {
  color: var(--color-ink);
}

.empty-state p {
  margin: 0;
  color: var(--color-muted);
  line-height: 1.6;
}

.rooms-mobile-list {
  display: grid;
  gap: 0.85rem;
}

.room-card {
  display: grid;
  gap: 0.75rem;
  padding: 0.95rem 1rem;
  border: 1px solid rgba(30, 63, 107, 0.1);
  border-radius: 1rem;
  background: rgba(255, 255, 255, 0.96);
}

.room-card-main {
  display: grid;
  gap: 0.35rem;
}

.room-card-main strong {
  color: var(--color-ink);
  font-size: 1rem;
  line-height: 1.3;
}

.room-card-main p {
  margin: 0;
  color: var(--color-muted);
  font-size: 0.92rem;
  line-height: 1.5;
}

.room-card-footer {
  justify-content: start;
}

.mobile-actions {
  position: relative;
  flex: 0 0 auto;
}

.icon-action-button {
  width: 2.35rem;
  min-width: 2.35rem;
  height: 2.35rem;
  padding: 0;
  border: 1px solid var(--color-border);
  border-radius: 0.85rem;
  background: rgba(255, 255, 255, 0.92);
  color: var(--color-ink);
  font-size: 1.05rem;
  line-height: 1;
}

.action-menu {
  position: absolute;
  top: calc(100% + 0.4rem);
  right: 0;
  z-index: 2;
  min-width: 11rem;
  display: grid;
  padding: 0.35rem;
  border: 1px solid var(--color-border);
  border-radius: 1rem;
  background: rgba(255, 255, 255, 0.98);
  box-shadow: 0 18px 38px rgba(24, 33, 52, 0.12);
}

.action-menu-item {
  padding: 0.8rem 0.9rem;
  border: none;
  border-radius: 0.8rem;
  background: transparent;
  color: var(--color-ink);
  font: inherit;
  text-align: left;
  cursor: pointer;
}

.action-menu-item:hover:not(:disabled) {
  background: rgba(25, 95, 167, 0.08);
}

.rooms-desktop-table {
  display: none;
}

table {
  width: 100%;
  border-collapse: collapse;
}

th,
td {
  padding: 1rem 0.75rem;
  border-bottom: 1px solid rgba(77, 58, 44, 0.1);
  text-align: left;
}

th {
  color: var(--color-muted);
  font-size: 0.84rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

td {
  color: var(--color-ink);
  vertical-align: top;
}

.status-badge {
  display: inline-flex;
  align-items: center;
  width: fit-content;
  padding: 0.28rem 0.62rem;
  border-radius: 999px;
  font-size: 0.78rem;
  font-weight: 700;
  line-height: 1;
}

.status-badge.is-active {
  background: rgba(31, 145, 102, 0.12);
  color: #176f4e;
}

.status-badge.is-inactive {
  background: rgba(181, 54, 44, 0.12);
  color: #9f2f29;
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
  transition:
    transform 0.2s ease,
    opacity 0.2s ease;
}

button:hover:not(:disabled) {
  transform: translateY(-1px);
}

button:disabled {
  opacity: 0.7;
  cursor: wait;
}

.primary-button {
  background: #195fa7;
}

.secondary-button {
  border: 1px solid var(--color-border);
  background: rgba(255, 255, 255, 0.92);
  color: var(--color-ink);
}

.actions-cell {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}

@media (max-width: 760px) {
  .page-actions {
    justify-content: stretch;
  }

  .page-actions > .primary-button {
    width: 100%;
  }

  .room-card-header {
    align-items: start;
  }
}

@media (min-width: 961px) {
  .rooms-mobile-list {
    display: none;
  }

  .rooms-desktop-table {
    display: block;
  }
}
</style>
