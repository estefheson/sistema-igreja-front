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
  return room.shortDescription || 'Sem informação'
}

function getRoomInitials(room) {
  const words = String(room?.name || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)

  if (!words.length) {
    return 'AS'
  }

  return words.map((word) => word[0]?.toUpperCase() || '').join('')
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
    <header class="hero-card">
      <div class="hero-copy">
        <p class="eyebrow">Reserva por ambiente</p>
        <h1>Escolha o espaço ideal para sua próxima reserva</h1>
        <p class="description">
          Busque ambientes disponíveis na igreja e siga para a próxima etapa da solicitação.
        </p>
      </div>

      <label class="search-field">
        <span>Buscar ambiente</span>
        <input
          v-model="search"
          type="text"
          placeholder="Pesquisar por nome ou descrição"
          autocomplete="off"
        />
      </label>
    </header>

    <p v-if="feedback" class="feedback-message" :class="feedback.type">
      {{ feedback.text }}
    </p>

    <section class="results-header">
      <div>
        <strong>Ambientes para reserva</strong>
        <p>Selecione um ambiente para continuar a jornada de reserva.</p>
      </div>

      <span>{{ filteredRooms.length }} ambiente(s)</span>
    </section>

    <section v-if="isLoading" class="state-card">
      Carregando ambientes para reserva...
    </section>

    <section v-else-if="!filteredRooms.length" class="state-card">
      Nenhum ambiente encontrado com os filtros atuais.
    </section>

    <section v-else class="rooms-grid">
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
          <span>{{ getRoomInitials(room) }}</span>
        </div>

        <div class="room-content">
          <div class="room-heading">
            <h2>{{ room.name }}</h2>
            <span class="capacity-badge">{{ formatCapacity(room) }}</span>
          </div>

          <p class="room-description">{{ getRoomDescription(room) }}</p>

          <div class="card-footer">
            <span>Ver detalhes do ambiente</span>
            <strong>Abrir</strong>
          </div>
        </div>
      </RouterLink>
    </section>
  </section>
</template>

<style scoped>
.reservation-rooms-page {
  display: grid;
  gap: 1.5rem;
}

.hero-card,
.results-header,
.state-card {
  border: 1px solid var(--color-border);
  border-radius: 1.5rem;
  background: rgba(255, 255, 255, 0.92);
  box-shadow: 0 20px 45px rgba(24, 33, 52, 0.08);
}

.hero-card {
  display: grid;
  gap: 1.5rem;
  grid-template-columns: minmax(0, 1.5fr) minmax(280px, 420px);
  padding: 1.75rem;
  background:
    radial-gradient(circle at top left, rgba(255, 219, 187, 0.55), transparent 36%),
    linear-gradient(135deg, rgba(255, 250, 244, 0.96), rgba(250, 241, 230, 0.98));
}

.hero-copy {
  display: grid;
  gap: 0.9rem;
}

.eyebrow {
  margin: 0;
  color: var(--color-accent);
  font-size: 0.78rem;
  font-weight: 700;
  letter-spacing: 0.14em;
  text-transform: uppercase;
}

h1,
h2 {
  margin: 0;
  color: var(--color-ink);
}

h1 {
  max-width: 14ch;
  font-size: clamp(2.2rem, 5vw, 3.5rem);
  line-height: 0.98;
}

.description,
.results-header p,
.room-description {
  margin: 0;
  color: var(--color-muted);
  line-height: 1.7;
}

.search-field {
  display: grid;
  align-self: end;
  gap: 0.55rem;
  padding: 1.1rem;
  border: 1px solid rgba(77, 58, 44, 0.08);
  border-radius: 1.25rem;
  background: rgba(255, 255, 255, 0.82);
}

.search-field span {
  color: var(--color-ink);
  font-size: 0.94rem;
  font-weight: 700;
}

input {
  width: 100%;
  padding: 1rem 1.05rem;
  border: 1px solid var(--color-border);
  border-radius: 0.95rem;
  background: #fff;
  color: var(--color-ink);
  font: inherit;
}

input:focus {
  outline: none;
  border-color: var(--color-accent);
  box-shadow: 0 0 0 4px rgba(184, 103, 60, 0.12);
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
  align-items: end;
  justify-content: space-between;
  gap: 1rem;
  padding: 1.35rem 1.5rem;
}

.results-header strong {
  color: var(--color-ink);
  font-size: 1.15rem;
}

.results-header span {
  color: var(--color-muted);
  font-weight: 600;
}

.state-card {
  padding: 2.75rem 1.25rem;
  color: var(--color-muted);
  text-align: center;
}

.rooms-grid {
  display: grid;
  gap: 1.25rem;
  grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
}

.room-card {
  display: grid;
  overflow: hidden;
  border: 1px solid var(--color-border);
  border-radius: 1.5rem;
  background: rgba(255, 255, 255, 0.95);
  box-shadow: 0 18px 40px rgba(24, 33, 52, 0.08);
  color: inherit;
  text-decoration: none;
  transition:
    transform 0.2s ease,
    box-shadow 0.2s ease,
    border-color 0.2s ease;
}

.room-card:hover {
  transform: translateY(-4px);
  border-color: rgba(184, 103, 60, 0.28);
  box-shadow: 0 26px 50px rgba(24, 33, 52, 0.12);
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
    linear-gradient(135deg, rgba(184, 103, 60, 0.18), rgba(207, 140, 70, 0.32)),
    linear-gradient(180deg, rgba(255, 250, 244, 0.9), rgba(240, 232, 220, 0.94));
}

.room-image-placeholder span {
  padding: 0.85rem 1rem;
  border: 1px solid rgba(255, 255, 255, 0.42);
  border-radius: 1rem;
  background: rgba(255, 255, 255, 0.16);
  color: #fffaf3;
  font-size: 1.4rem;
  font-weight: 800;
  letter-spacing: 0.08em;
}

.room-content {
  display: grid;
  gap: 0.9rem;
  padding: 1.1rem;
}

.room-heading {
  display: grid;
  gap: 0.7rem;
}

.room-heading h2 {
  font-size: 1.35rem;
}

.capacity-badge {
  width: fit-content;
  padding: 0.45rem 0.75rem;
  border-radius: 999px;
  background: rgba(184, 103, 60, 0.12);
  color: var(--color-accent);
  font-size: 0.84rem;
  font-weight: 700;
}

.card-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  padding-top: 0.9rem;
  border-top: 1px solid rgba(77, 58, 44, 0.08);
  color: var(--color-muted);
}

.card-footer strong {
  color: var(--color-ink);
  font-size: 0.95rem;
}

@media (max-width: 860px) {
  .hero-card {
    grid-template-columns: 1fr;
  }

  h1 {
    max-width: none;
  }
}

@media (max-width: 640px) {
  .results-header {
    flex-direction: column;
    align-items: stretch;
  }
}
</style>
