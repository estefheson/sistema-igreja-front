<script setup>
import { onMounted, ref } from 'vue'

import RoomFormModal from '@/components/rooms/RoomFormModal.vue'
import { createRoom, getRoomById, getRooms, updateRoom, updateRoomActive } from '@/api/rooms'

const rooms = ref([])
const isLoading = ref(false)
const isSavingForm = ref(false)
const loadingDetailsId = ref(null)
const togglingRoomId = ref(null)
const feedback = ref(null)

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

async function fetchRooms() {
  isLoading.value = true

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

async function handleSaveRoom(payload) {
  isSavingForm.value = true

  try {
    if (formMode.value === 'create') {
      await createRoom(payload)
      setFeedback('success', 'Ambiente criado com sucesso.')
    } else {
      await updateRoom(selectedRoom.value.id, payload)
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

onMounted(() => {
  fetchRooms()
})
</script>

<template>
  <section class="rooms-page">
    <header class="page-header">
      <div>
        <p class="eyebrow">Modulo real</p>
        <h1>Ambientes</h1>
        <p class="description">
          Gerencie o cadastro de ambientes integrado ao backend Spring Boot com a mesma base do projeto.
        </p>
      </div>

      <button type="button" @click="openCreateModal">Novo ambiente</button>
    </header>

    <p v-if="feedback" class="feedback-message" :class="feedback.type">
      {{ feedback.text }}
    </p>

    <section class="table-card">
      <div class="table-toolbar">
        <strong>Lista de ambientes</strong>
        <span>{{ rooms.length }} registro(s)</span>
      </div>

      <div v-if="isLoading" class="table-state">Carregando ambientes...</div>

      <div v-else-if="!rooms.length" class="table-state">
        Nenhum ambiente encontrado para exibir.
      </div>

      <div v-else class="table-wrapper">
        <table>
          <thead>
            <tr>
              <th>ID</th>
              <th>Nome</th>
              <th>Descricao</th>
              <th>Active</th>
              <th>Acoes</th>
            </tr>
          </thead>

          <tbody>
            <tr v-for="room in rooms" :key="room.id">
              <td>{{ room.id }}</td>
              <td>{{ formatValue(room.name) }}</td>
              <td>{{ formatValue(room.description) }}</td>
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
  gap: 1.5rem;
}

.page-header {
  display: flex;
  align-items: end;
  justify-content: space-between;
  gap: 1rem;
}

.eyebrow {
  margin: 0 0 0.5rem;
  color: var(--color-accent);
  font-size: 0.78rem;
  font-weight: 700;
  letter-spacing: 0.14em;
  text-transform: uppercase;
}

h1 {
  margin: 0;
  color: var(--color-ink);
  font-size: clamp(2rem, 4vw, 2.75rem);
}

.description {
  max-width: 48rem;
  margin: 0.75rem 0 0;
  color: var(--color-muted);
  line-height: 1.7;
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

.table-card {
  display: grid;
  gap: 1rem;
  padding: 1.5rem;
  border: 1px solid var(--color-border);
  border-radius: 1.5rem;
  background: rgba(255, 255, 255, 0.92);
  box-shadow: 0 20px 45px rgba(24, 33, 52, 0.08);
}

.table-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  color: var(--color-muted);
}

.table-toolbar strong {
  color: var(--color-ink);
  font-size: 1.05rem;
}

.table-state {
  padding: 2.5rem 1rem;
  border: 1px dashed var(--color-border);
  border-radius: 1rem;
  color: var(--color-muted);
  text-align: center;
}

.table-wrapper {
  overflow-x: auto;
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
  padding: 0.4rem 0.75rem;
  border-radius: 999px;
  font-size: 0.88rem;
  font-weight: 700;
}

.status-badge.is-active {
  background: rgba(31, 145, 102, 0.12);
  color: #176f4e;
}

.status-badge.is-inactive {
  background: rgba(181, 54, 44, 0.12);
  color: #9f2f29;
}

.actions-cell {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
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

.secondary-button {
  border: 1px solid var(--color-border);
  background: rgba(240, 232, 220, 0.65);
  color: var(--color-ink);
}

@media (max-width: 760px) {
  .page-header,
  .table-toolbar {
    flex-direction: column;
    align-items: stretch;
  }

  .page-header > button {
    width: 100%;
  }

  th,
  td {
    min-width: 120px;
  }
}
</style>
