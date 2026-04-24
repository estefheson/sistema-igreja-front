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
  return value ? `${value} pessoas` : 'Capacidade não informada'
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
    setFeedback('error', 'Ambiente inválido para exibição.')
    return
  }

  isLoading.value = true

  try {
    const data = await getRoomById(roomId)
    room.value = normalizeRoom(data)
  } catch (error) {
    room.value = null
    setFeedback('error', getErrorMessage(error, 'Não foi possível carregar o ambiente.'))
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
          Esta rota já está pronta para a próxima etapa da experiência de reserva.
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

    <section v-else-if="room" class="detail-card">
      <div class="detail-hero">
        <div>
          <span class="detail-label">Ambiente selecionado</span>
          <h2>{{ room.name }}</h2>
          <p>{{ room.description || 'Sem informação' }}</p>
        </div>

        <span class="capacity-badge">{{ formatCapacity(room.capacity) }}</span>
      </div>

      <div class="detail-grid">
        <article class="detail-item">
          <span class="detail-label">ID</span>
          <p>{{ room.id }}</p>
        </article>

        <article class="detail-item">
          <span class="detail-label">Capacidade</span>
          <p>{{ formatCapacity(room.capacity) }}</p>
        </article>

        <article class="detail-item detail-item-wide">
          <span class="detail-label">Próxima etapa</span>
          <p>
            Aqui entraremos depois com disponibilidade, calendário e fluxo completo de solicitação.
          </p>
        </article>
      </div>
    </section>

    <section v-else class="detail-card state-card">
      Não foi possível exibir este ambiente no momento.
    </section>
  </section>
</template>

<style scoped>
.reservation-room-detail-page {
  display: grid;
  gap: 1.5rem;
}

.page-header,
.detail-hero {
  display: flex;
  align-items: end;
  justify-content: space-between;
  gap: 1rem;
}

.eyebrow,
.detail-label {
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
  font-size: clamp(1.8rem, 3.6vw, 2.4rem);
}

.description,
.detail-hero p,
.detail-item p {
  margin: 0.75rem 0 0;
  color: var(--color-muted);
  line-height: 1.7;
}

.back-link {
  padding: 0.85rem 1.2rem;
  border: 1px solid var(--color-border);
  border-radius: 999px;
  background: rgba(240, 232, 220, 0.65);
  color: var(--color-ink);
  font-weight: 700;
  text-decoration: none;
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
  display: grid;
  gap: 1.25rem;
  padding: 1.5rem;
  border: 1px solid var(--color-border);
  border-radius: 1.5rem;
  background: rgba(255, 255, 255, 0.92);
  box-shadow: 0 20px 45px rgba(24, 33, 52, 0.08);
}

.state-card {
  color: var(--color-muted);
  text-align: center;
}

.capacity-badge {
  width: fit-content;
  padding: 0.5rem 0.8rem;
  border-radius: 999px;
  background: rgba(184, 103, 60, 0.12);
  color: var(--color-accent);
  font-size: 0.88rem;
  font-weight: 700;
}

.detail-grid {
  display: grid;
  gap: 1rem;
  grid-template-columns: repeat(2, minmax(0, 1fr));
}

.detail-item {
  display: grid;
  gap: 0.45rem;
  padding: 1rem;
  border: 1px solid rgba(77, 58, 44, 0.1);
  border-radius: 1rem;
}

.detail-item p {
  margin-top: 0;
  color: var(--color-ink);
}

.detail-item-wide {
  grid-column: 1 / -1;
}

@media (max-width: 760px) {
  .page-header,
  .detail-hero {
    flex-direction: column;
    align-items: stretch;
  }

  .detail-grid {
    grid-template-columns: 1fr;
  }
}
</style>
