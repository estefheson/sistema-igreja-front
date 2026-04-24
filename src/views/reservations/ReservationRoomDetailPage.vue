<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { RouterLink, useRoute } from 'vue-router'

import { getRoomById } from '@/api/rooms'

const route = useRoute()

const room = ref(null)
const isLoading = ref(false)
const feedback = ref(null)
const isImageBroken = ref(false)

let feedbackTimer

function normalizeId(value) {
  const normalizedId = Number(value)

  return Number.isFinite(normalizedId) && normalizedId > 0 ? normalizedId : null
}

function normalizeCapacity(roomData) {
  const capacityValue =
    roomData?.capacity ??
    roomData?.maxCapacity ??
    roomData?.maximumCapacity ??
    roomData?.roomCapacity ??
    roomData?.limitCapacity ??
    null

  if (capacityValue === null || capacityValue === undefined || capacityValue === '') {
    return null
  }

  const normalizedCapacity = Number(capacityValue)

  return Number.isFinite(normalizedCapacity) && normalizedCapacity > 0 ? normalizedCapacity : null
}

function pickFirstTextValue(values) {
  const match = values
    .map((value) => String(value || '').trim())
    .find((value) => value.length > 0)

  return match || ''
}

function normalizeRoom(roomData) {
  return {
    ...roomData,
    id: normalizeId(roomData?.id),
    name: pickFirstTextValue([roomData?.name, roomData?.title]) || 'Ambiente sem nome',
    description: pickFirstTextValue([roomData?.description, roomData?.details, roomData?.summary]),
    usageRules: pickFirstTextValue([
      roomData?.usageRules,
      roomData?.rules,
      roomData?.guidelines,
      roomData?.observations,
      roomData?.notes,
    ]),
    settings: pickFirstTextValue([
      roomData?.settings,
      roomData?.configuration,
      roomData?.configurations,
      roomData?.structureDetails,
      roomData?.resources,
    ]),
    capacity: normalizeCapacity(roomData),
    imageUrl: pickFirstTextValue([roomData?.imageUrl, roomData?.photoUrl, roomData?.image]),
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

function formatCapacity(value) {
  return value ? `${value} pessoas` : 'Capacidade nao informada'
}

function getRoomInitials(roomData) {
  const words = String(roomData?.name || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)

  if (!words.length) {
    return 'AS'
  }

  return words.map((word) => word[0]?.toUpperCase() || '').join('')
}

function splitTextIntoItems(value) {
  const normalizedValue = String(value || '').trim()

  if (!normalizedValue) {
    return []
  }

  return normalizedValue
    .split(/\r?\n|;/)
    .map((item) => item.replace(/^[\-\u2022]\s*/, '').trim())
    .filter(Boolean)
}

const usageRuleItems = computed(() => splitTextIntoItems(room.value?.usageRules))
const settingItems = computed(() => {
  const items = splitTextIntoItems(room.value?.settings)

  if (room.value?.capacity) {
    return [`Capacidade: ${formatCapacity(room.value.capacity)}`, ...items]
  }

  return items
})

async function fetchRoom() {
  const roomId = normalizeId(route.params.id)

  feedback.value = null
  isImageBroken.value = false

  if (!roomId) {
    room.value = null
    setFeedback('error', 'Ambiente invalido para exibicao.')
    return
  }

  isLoading.value = true

  try {
    const data = await getRoomById(roomId)
    room.value = normalizeRoom(data)
  } catch (error) {
    room.value = null
    setFeedback('error', getErrorMessage(error, 'Nao foi possivel carregar o ambiente.'))
  } finally {
    isLoading.value = false
  }
}

watch(
  () => route.params.id,
  () => {
    fetchRoom()
  },
)

onMounted(() => {
  fetchRoom()
})

onBeforeUnmount(() => {
  window.clearTimeout(feedbackTimer)
})
</script>

<template>
  <section class="reservation-room-detail-page">
    <header class="page-header">
      <div>
        <p class="eyebrow">Reserva por ambiente</p>
        <h1>Detalhe do ambiente</h1>
        <p class="description">
          Confira informacoes, regras e configuracoes antes de avancar para a disponibilidade.
        </p>
      </div>

      <RouterLink :to="{ name: 'reservation-rooms' }" class="back-link">
        Voltar para ambientes
      </RouterLink>
    </header>

    <p v-if="feedback" class="feedback-message" :class="feedback.type">
      {{ feedback.text }}
    </p>

    <section v-if="isLoading" class="detail-card state-card">
      Carregando detalhes do ambiente...
    </section>

    <template v-else-if="room">
      <section class="detail-card hero-card">
        <div v-if="room.imageUrl && !isImageBroken" class="room-image-frame">
          <img
            :src="room.imageUrl"
            :alt="`Imagem do ambiente ${room.name}`"
            class="room-image"
            @error="isImageBroken = true"
          />
        </div>

        <div v-else class="room-image-placeholder">
          <span>{{ getRoomInitials(room) }}</span>
        </div>

        <div class="hero-copy">
          <p class="section-kicker">Ambiente selecionado</p>
          <h2>{{ room.name }}</h2>
          <p class="hero-description">{{ room.description || 'Sem informacao' }}</p>

          <div class="hero-meta">
            <span class="meta-chip">{{ formatCapacity(room.capacity) }}</span>
            <span class="meta-chip">Ambiente #{{ room.id }}</span>
          </div>

          <RouterLink
            :to="{ name: 'reservation-room-calendar', params: { id: room.id } }"
            class="primary-link"
          >
            Verificar disponibilidade
          </RouterLink>
        </div>
      </section>

      <section class="detail-grid">
        <article class="detail-card content-card">
          <div class="card-header">
            <p class="section-kicker">Observacoes e regras de uso</p>
            <strong>Orientacoes do ambiente</strong>
          </div>

          <ul v-if="usageRuleItems.length" class="info-list">
            <li v-for="item in usageRuleItems" :key="item">{{ item }}</li>
          </ul>

          <p v-else class="empty-copy">Sem informacao</p>
        </article>

        <article class="detail-card content-card">
          <div class="card-header">
            <p class="section-kicker">Configuracoes</p>
            <strong>Estrutura e detalhes</strong>
          </div>

          <ul v-if="settingItems.length" class="info-list">
            <li v-for="item in settingItems" :key="item">{{ item }}</li>
          </ul>

          <p v-else class="empty-copy">Sem informacao</p>
        </article>
      </section>
    </template>

    <section v-else class="detail-card state-card">
      Nao foi possivel exibir este ambiente no momento.
    </section>
  </section>
</template>

<style scoped>
.reservation-room-detail-page {
  display: grid;
  gap: 1.5rem;
}

.page-header,
.card-header {
  display: flex;
  align-items: end;
  justify-content: space-between;
  gap: 1rem;
}

.eyebrow,
.section-kicker {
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
  font-size: clamp(2rem, 4vw, 2.75rem);
}

h2 {
  font-size: clamp(2rem, 4vw, 3rem);
  line-height: 0.98;
}

.description,
.hero-description,
.empty-copy,
.info-list li {
  margin: 0;
  color: var(--color-muted);
  line-height: 1.7;
}

.back-link,
.primary-link {
  width: fit-content;
  padding: 0.9rem 1.2rem;
  border-radius: 999px;
  font-weight: 700;
  text-decoration: none;
}

.back-link {
  border: 1px solid var(--color-border);
  background: rgba(240, 232, 220, 0.65);
  color: var(--color-ink);
}

.primary-link {
  border: none;
  background: linear-gradient(135deg, #b8673c, #cf8c46);
  color: #fffaf3;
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

.detail-card {
  border: 1px solid var(--color-border);
  border-radius: 1.5rem;
  background: rgba(255, 255, 255, 0.94);
  box-shadow: 0 20px 45px rgba(24, 33, 52, 0.08);
}

.state-card {
  padding: 2.75rem 1.25rem;
  color: var(--color-muted);
  text-align: center;
}

.hero-card {
  display: grid;
  gap: 1.4rem;
  grid-template-columns: minmax(280px, 1fr) minmax(0, 1fr);
  overflow: hidden;
  padding: 1.2rem;
}

.room-image-frame,
.room-image-placeholder {
  min-height: 340px;
  border-radius: 1.1rem;
  overflow: hidden;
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
    linear-gradient(135deg, rgba(184, 103, 60, 0.18), rgba(207, 140, 70, 0.3)),
    linear-gradient(180deg, rgba(255, 250, 244, 0.92), rgba(240, 232, 220, 0.96));
}

.room-image-placeholder span {
  padding: 0.9rem 1rem;
  border: 1px solid rgba(255, 255, 255, 0.42);
  border-radius: 1rem;
  background: rgba(255, 255, 255, 0.14);
  color: #fffaf3;
  font-size: 1.5rem;
  font-weight: 800;
  letter-spacing: 0.08em;
}

.hero-copy {
  display: grid;
  align-content: center;
  gap: 1rem;
  padding: 0.4rem 0.4rem 0.4rem 0;
}

.hero-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 0.65rem;
}

.meta-chip {
  width: fit-content;
  padding: 0.48rem 0.78rem;
  border-radius: 999px;
  background: rgba(184, 103, 60, 0.12);
  color: var(--color-accent);
  font-size: 0.85rem;
  font-weight: 700;
}

.detail-grid {
  display: grid;
  gap: 1.25rem;
  grid-template-columns: repeat(2, minmax(0, 1fr));
}

.content-card {
  display: grid;
  gap: 1rem;
  padding: 1.5rem;
}

.card-header strong {
  color: var(--color-ink);
  font-size: 1.05rem;
}

.info-list {
  display: grid;
  gap: 0.75rem;
  margin: 0;
  padding-left: 1.1rem;
}

.empty-copy {
  padding: 0.1rem 0;
}

@media (max-width: 900px) {
  .hero-card,
  .detail-grid {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 760px) {
  .page-header,
  .card-header {
    flex-direction: column;
    align-items: stretch;
  }

  .room-image-frame,
  .room-image-placeholder {
    min-height: 260px;
  }

  .hero-copy {
    padding-right: 0;
  }
}
</style>
