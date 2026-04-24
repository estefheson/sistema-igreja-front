<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { RouterLink, useRoute } from 'vue-router'

import { getRoomById } from '@/api/rooms'
import {
  getRoomInitials,
  getRoomPrimaryImageUrl,
  normalizeRoomCapacity,
  pickFirstTextValue,
} from '@/utils/roomPresentation'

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
    capacity: normalizeRoomCapacity(roomData),
    imageUrl: getRoomPrimaryImageUrl(roomData),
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

function getRoomStatusLabel(roomData) {
  return roomData?.active === false ? 'Indisponível' : 'Disponível para reserva'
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
        <h1>Ambiente</h1>
        <p>Confira os dados principais antes de seguir para a disponibilidade.</p>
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
          <span>{{ getRoomInitials(room.name) }}</span>
        </div>

        <div class="hero-copy">
          <span class="section-label">Ambiente selecionado</span>
          <h2>{{ room.name }}</h2>
          <p class="hero-description">{{ room.description || 'Sem descrição cadastrada.' }}</p>

          <div class="hero-meta">
            <span class="meta-chip is-status">{{ getRoomStatusLabel(room) }}</span>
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
            <strong>Regras de uso</strong>
          </div>

          <ul v-if="usageRuleItems.length" class="info-list">
            <li v-for="item in usageRuleItems" :key="item">{{ item }}</li>
          </ul>

          <p v-else class="empty-copy">Sem regras informadas para este ambiente.</p>
        </article>

        <article class="detail-card content-card">
          <div class="card-header">
            <strong>Estrutura e detalhes</strong>
          </div>

          <ul v-if="settingItems.length" class="info-list">
            <li v-for="item in settingItems" :key="item">{{ item }}</li>
          </ul>

          <p v-else class="empty-copy">Sem detalhes adicionais cadastrados.</p>
        </article>

        <article class="detail-card content-card highlight-card">
          <div class="card-header">
            <strong>Resumo rápido</strong>
          </div>

          <div class="summary-list">
            <div class="summary-row">
              <span>Capacidade</span>
              <strong>{{ formatCapacity(room.capacity) }}</strong>
            </div>
            <div class="summary-row">
              <span>Status</span>
              <strong>{{ getRoomStatusLabel(room) }}</strong>
            </div>
            <div class="summary-row">
              <span>Regras cadastradas</span>
              <strong>{{ usageRuleItems.length || 0 }}</strong>
            </div>
            <div class="summary-row">
              <span>Configurações</span>
              <strong>{{ settingItems.length || 0 }}</strong>
            </div>
          </div>
        </article>
      </section>
    </template>

    <section v-else class="detail-card state-card">
      Não foi possível exibir este ambiente no momento.
    </section>
  </section>
</template>

<style scoped>
.reservation-room-detail-page {
  display: grid;
  gap: 1rem;
}

.page-header,
.card-header {
  display: flex;
  align-items: end;
  justify-content: space-between;
  gap: 1rem;
}

.page-header h1,
.hero-copy h2 {
  margin: 0;
  color: var(--color-ink);
}

.page-header p,
.hero-description,
.empty-copy,
.info-list li {
  margin: 0.45rem 0 0;
  color: var(--color-muted);
  line-height: 1.6;
}

.section-label {
  color: var(--color-muted);
  font-size: 0.82rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

.back-link,
.primary-link {
  width: fit-content;
  padding: 0.82rem 1.15rem;
  border-radius: 999px;
  font-weight: 700;
  text-decoration: none;
}

.back-link {
  border: 1px solid var(--color-border);
  background: rgba(255, 255, 255, 0.92);
  color: var(--color-ink);
}

.primary-link {
  background: #195fa7;
  color: #f8fbff;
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
  box-shadow: 0 18px 38px rgba(24, 33, 52, 0.06);
}

.state-card {
  padding: 2rem 1rem;
  color: var(--color-muted);
  text-align: center;
}

.hero-card {
  display: grid;
  gap: 1rem;
  grid-template-columns: minmax(280px, 1fr) minmax(0, 1fr);
  overflow: hidden;
  padding: 1rem;
}

.room-image-frame,
.room-image-placeholder {
  min-height: 320px;
  border-radius: 1rem;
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
    linear-gradient(135deg, rgba(25, 95, 167, 0.14), rgba(25, 95, 167, 0.24)),
    linear-gradient(180deg, rgba(247, 249, 252, 0.96), rgba(233, 238, 245, 0.98));
}

.room-image-placeholder span {
  padding: 0.85rem 1rem;
  border: 1px solid rgba(255, 255, 255, 0.42);
  border-radius: 1rem;
  background: rgba(255, 255, 255, 0.16);
  color: #f8fbff;
  font-size: 1.45rem;
  font-weight: 800;
  letter-spacing: 0.08em;
}

.hero-copy {
  display: grid;
  align-content: center;
  gap: 0.9rem;
  padding: 0.2rem 0.2rem 0.2rem 0;
}

.hero-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 0.65rem;
}

.meta-chip {
  width: fit-content;
  padding: 0.42rem 0.7rem;
  border-radius: 999px;
  background: rgba(25, 95, 167, 0.12);
  color: #195fa7;
  font-size: 0.82rem;
  font-weight: 700;
}

.meta-chip.is-status {
  background: rgba(31, 145, 102, 0.12);
  color: #176f4e;
}

.detail-grid {
  display: grid;
  gap: 1rem;
  grid-template-columns: repeat(2, minmax(0, 1fr));
}

.content-card {
  display: grid;
  gap: 0.85rem;
  padding: 1.25rem;
}

.highlight-card {
  align-content: start;
}

.card-header strong {
  color: var(--color-ink);
  font-size: 1rem;
}

.info-list {
  display: grid;
  gap: 0.7rem;
  margin: 0;
  padding-left: 1.1rem;
}

.empty-copy {
  padding: 0.1rem 0;
}

.summary-list {
  display: grid;
  gap: 0.75rem;
}

.summary-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  padding-bottom: 0.75rem;
  border-bottom: 1px solid rgba(77, 58, 44, 0.08);
}

.summary-row:last-child {
  padding-bottom: 0;
  border-bottom: none;
}

.summary-row span {
  color: var(--color-muted);
}

.summary-row strong {
  color: var(--color-ink);
  text-align: right;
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

  .back-link,
  .primary-link {
    width: 100%;
    text-align: center;
  }

  .room-image-frame,
  .room-image-placeholder {
    min-height: 240px;
  }
}
</style>
