<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { RouterLink } from 'vue-router'

import { getRooms } from '@/api/rooms'
import {
  getRoomInitials,
  getRoomPrimaryImageUrl,
  normalizeRoomCapacity,
} from '@/utils/roomPresentation'

const search = ref('')
const rooms = ref([])
const isLoading = ref(false)
const feedback = ref(null)
const brokenImageIds = ref(new Set())

let feedbackTimer

function normalizeId(value) {
  const normalizedId = Number(value)
  return Number.isFinite(normalizedId) && normalizedId > 0 ? normalizedId : null
}

function truncateText(value, maxLength = 120) {
  const normalizedValue = String(value || '').trim()

  if (!normalizedValue) {
    return ''
  }

  if (normalizedValue.length <= maxLength) {
    return normalizedValue
  }

  return `${normalizedValue.slice(0, maxLength).trimEnd()}...`
}

function normalizeRoom(room) {
  const description = String(room?.description || room?.details || room?.summary || '').trim()
  const name = String(room?.name || room?.title || '').trim()

  return {
    ...room,
    id: normalizeId(room?.id),
    name: name || 'Ambiente sem nome',
    description,
    shortDescription: truncateText(description),
    capacity: normalizeRoomCapacity(room),
    imageUrl: getRoomPrimaryImageUrl(room),
    active: room?.active ?? true,
  }
}

function extractRooms(data) {
  if (Array.isArray(data)) {
    return data
  }

  if (Array.isArray(data?.content)) {
    return data.content
  }

  return []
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

function formatCapacity(room) {
  return room.capacity ? `${room.capacity} pessoas` : 'Capacidade não informada'
}

function getRoomDescription(room) {
  return room.shortDescription || 'Sem informação adicional.'
}

function getRoomStatusLabel(room) {
  return room.active === false ? 'Indisponível' : 'Disponível para reserva'
}

function hasImage(room) {
  return Boolean(room.imageUrl) && !brokenImageIds.value.has(room.id)
}

function handleImageError(roomId) {
  brokenImageIds.value = new Set([...brokenImageIds.value, roomId])
}

const filteredRooms = computed(() => {
  const normalizedQuery = search.value.trim().toLowerCase()
  const availableRooms = rooms.value.filter((room) => room.active !== false)

  if (!normalizedQuery) {
    return availableRooms
  }

  return availableRooms.filter((room) => {
    const searchableText = `${room.name} ${room.description}`.toLowerCase()
    return searchableText.includes(normalizedQuery)
  })
})

const resultsLabel = computed(() => `Ambientes (${filteredRooms.value.length})`)

async function fetchRooms() {
  isLoading.value = true

  try {
    const data = await getRooms()
    rooms.value = extractRooms(data).map(normalizeRoom).filter((room) => room.id)
  } catch (error) {
    rooms.value = []
    setFeedback('error', getErrorMessage(error, 'Não foi possível carregar os ambientes.'))
  } finally {
    isLoading.value = false
  }
}

onMounted(() => {
  fetchRooms()
})

onBeforeUnmount(() => {
  window.clearTimeout(feedbackTimer)
})
</script>

<template>
  <section class="reservation-rooms-page">
    <header class="page-header">
      <div>
        <h1>Reservar ambientes</h1>
        <p>Escolha um ambiente e siga para a disponibilidade.</p>
      </div>
    </header>

    <p v-if="feedback" class="feedback-message" :class="feedback.type">
      {{ feedback.text }}
    </p>

    <section class="search-card">
      <label class="search-field">
        <span>Buscar ambiente</span>
        <input
          v-model="search"
          type="text"
          placeholder="Buscar por nome ou descrição"
          autocomplete="off"
        />
      </label>
    </section>

    <section class="results-card">
      <div class="results-header">
        <strong>{{ resultsLabel }}</strong>
      </div>

      <div v-if="isLoading" class="state-card">
        Carregando ambientes para reserva...
      </div>

      <div v-else-if="!filteredRooms.length" class="state-card">
        Nenhum ambiente encontrado com os filtros atuais.
      </div>

      <div v-else class="rooms-grid">
        <RouterLink
          v-for="room in filteredRooms"
          :key="room.id"
          :to="{ name: 'reservation-room-details', params: { id: room.id } }"
          class="room-card"
        >
          <div v-if="hasImage(room)" class="room-image-frame">
            <img
              :src="room.imageUrl"
              :alt="`Imagem do ambiente ${room.name}`"
              class="room-image"
              @error="handleImageError(room.id)"
            />
          </div>

          <div v-else class="room-image-placeholder">
            <span>{{ getRoomInitials(room.name) }}</span>
          </div>

          <div class="room-content">
            <div class="room-heading">
              <h2>{{ room.name }}</h2>
              <div class="room-meta">
                <span class="status-badge">{{ getRoomStatusLabel(room) }}</span>
                <span class="capacity-badge">{{ formatCapacity(room) }}</span>
              </div>
            </div>

            <p class="room-description">{{ getRoomDescription(room) }}</p>

            <div class="card-footer">
              <span>Ver detalhes do ambiente</span>
              <strong>Ver disponibilidade</strong>
            </div>
          </div>
        </RouterLink>
      </div>
    </section>
  </section>
</template>

<style scoped>
.reservation-rooms-page {
  display: grid;
  gap: 1rem;
}

.page-header h1,
.room-heading h2 {
  margin: 0;
  color: var(--color-ink);
}

.page-header p,
.room-description {
  margin: 0.45rem 0 0;
  color: var(--color-muted);
  line-height: 1.6;
}

.search-card,
.results-card,
.state-card {
  border: 1px solid var(--color-border);
  border-radius: 1.5rem;
  background: rgba(255, 255, 255, 0.94);
  box-shadow: 0 18px 38px rgba(24, 33, 52, 0.06);
}

.search-card,
.results-card {
  padding: 1.25rem;
}

.search-field {
  display: grid;
  gap: 0.45rem;
}

.search-field span {
  color: var(--color-ink);
  font-size: 0.94rem;
  font-weight: 600;
}

input {
  width: 100%;
  padding: 0.9rem 1rem;
  border: 1px solid var(--color-border);
  border-radius: 0.95rem;
  background: rgba(255, 255, 255, 0.92);
  color: var(--color-ink);
  font: inherit;
}

input:focus {
  outline: none;
  border-color: var(--color-accent);
  box-shadow: 0 0 0 4px rgba(25, 95, 167, 0.12);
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

.results-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  margin-bottom: 1rem;
}

.results-header strong {
  color: var(--color-ink);
  font-size: 1.05rem;
}

.state-card {
  padding: 2rem 1rem;
  color: var(--color-muted);
  text-align: center;
}

.rooms-grid {
  display: grid;
  gap: 1rem;
  grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
}

.room-card {
  display: grid;
  overflow: hidden;
  border: 1px solid rgba(30, 63, 107, 0.1);
  border-radius: 1.2rem;
  background: rgba(255, 255, 255, 0.98);
  color: inherit;
  text-decoration: none;
  transition:
    transform 0.2s ease,
    border-color 0.2s ease,
    box-shadow 0.2s ease;
}

.room-card:hover {
  transform: translateY(-2px);
  border-color: rgba(25, 95, 167, 0.2);
  box-shadow: 0 18px 30px rgba(24, 33, 52, 0.08);
}

.room-image-frame,
.room-image-placeholder {
  aspect-ratio: 16 / 10;
}

.room-image {
  width: 100%;
  height: 100%;
  display: block;
  object-fit: cover;
}

.room-image-placeholder {
  display: grid;
  place-items: center;
  background:
    linear-gradient(135deg, rgba(25, 95, 167, 0.14), rgba(25, 95, 167, 0.24)),
    linear-gradient(180deg, rgba(247, 249, 252, 0.96), rgba(233, 238, 245, 0.98));
}

.room-image-placeholder span {
  padding: 0.8rem 1rem;
  border: 1px solid rgba(255, 255, 255, 0.42);
  border-radius: 1rem;
  background: rgba(255, 255, 255, 0.16);
  color: #f8fbff;
  font-size: 1.35rem;
  font-weight: 800;
  letter-spacing: 0.08em;
}

.room-content {
  display: grid;
  gap: 0.85rem;
  padding: 1rem;
}

.room-heading {
  display: grid;
  gap: 0.55rem;
}

.room-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.status-badge,
.capacity-badge {
  width: fit-content;
  padding: 0.35rem 0.62rem;
  border-radius: 999px;
  font-size: 0.8rem;
  font-weight: 700;
}

.status-badge {
  background: rgba(31, 145, 102, 0.12);
  color: #176f4e;
}

.capacity-badge {
  background: rgba(25, 95, 167, 0.12);
  color: #195fa7;
}

.card-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  padding-top: 0.85rem;
  border-top: 1px solid rgba(77, 58, 44, 0.08);
  color: var(--color-muted);
  font-size: 0.92rem;
}

.card-footer strong {
  color: var(--color-ink);
  font-size: 0.92rem;
}
</style>
