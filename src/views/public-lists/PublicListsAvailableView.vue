<script setup>
import { onMounted, ref } from 'vue'

import { getPublicListById, getPublicLists } from '@/api/publicLists'

const publicLists = ref([])
const progressByListId = ref({})
const isLoading = ref(false)
const feedback = ref('')

function normalizeId(value) {
  const normalizedId = Number(value)
  return Number.isFinite(normalizedId) && normalizedId > 0 ? normalizedId : null
}

function formatDateTime(value) {
  if (!value) {
    return ''
  }

  const date = new Date(value)

  if (Number.isNaN(date.getTime())) {
    return ''
  }

  return new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date)
}

function formatPeriod(startsAt, endsAt) {
  const formattedStart = formatDateTime(startsAt)
  const formattedEnd = formatDateTime(endsAt)

  if (formattedStart && formattedEnd) {
    return `${formattedStart} ate ${formattedEnd}`
  }

  return formattedEnd || formattedStart || 'Periodo nao informado'
}

function getErrorMessage(error, fallbackMessage) {
  return error?.response?.data?.message || error?.message || fallbackMessage
}

function normalizePublicList(list) {
  return {
    id: normalizeId(list?.id),
    name: String(list?.name || '').trim() || 'Lista sem nome',
    description: String(list?.description || '').trim(),
    startsAt: list?.startsAt || '',
    endsAt: list?.endsAt || '',
    periodLabel: formatPeriod(list?.startsAt, list?.endsAt),
  }
}

function buildProgress(items) {
  const totals = Array.isArray(items)
    ? items.reduce(
        (accumulator, item) => {
          const totalQuantity = Number(item?.totalQuantity) || 0
          const reservedQuantity = Number(item?.reservedQuantity) || 0
          const availableQuantity = Number(item?.availableQuantity) || 0

          return {
            totalQuantity: accumulator.totalQuantity + totalQuantity,
            reservedQuantity: accumulator.reservedQuantity + reservedQuantity,
            availableQuantity: accumulator.availableQuantity + availableQuantity,
          }
        },
        { totalQuantity: 0, reservedQuantity: 0, availableQuantity: 0 },
      )
    : { totalQuantity: 0, reservedQuantity: 0, availableQuantity: 0 }

  const progressPercent =
    totals.totalQuantity > 0
      ? Math.min(Math.round((totals.reservedQuantity / totals.totalQuantity) * 100), 100)
      : 0

  return {
    ...totals,
    progressPercent,
    progressLabel:
      totals.totalQuantity > 0
        ? `${totals.reservedQuantity} de ${totals.totalQuantity} item(ns) ja confirmados`
        : 'Itens ainda nao informados',
  }
}

async function loadProgress(listIds) {
  const results = await Promise.allSettled(listIds.map((id) => getPublicListById(id)))
  const nextProgressByListId = {}

  results.forEach((result, index) => {
    const listId = listIds[index]

    if (result.status !== 'fulfilled') {
      return
    }

    nextProgressByListId[listId] = buildProgress(result.value?.items)
  })

  progressByListId.value = nextProgressByListId
}

async function fetchPublicLists() {
  isLoading.value = true
  feedback.value = ''

  try {
    const data = await getPublicLists()
    const normalizedLists = Array.isArray(data) ? data.map(normalizePublicList) : []

    publicLists.value = normalizedLists
    progressByListId.value = {}

    if (normalizedLists.length) {
      await loadProgress(normalizedLists.map((list) => list.id).filter(Boolean))
    }
  } catch (error) {
    publicLists.value = []
    progressByListId.value = {}
    feedback.value = getErrorMessage(
      error,
      'Nao foi possivel carregar as listas publicas disponiveis no momento.',
    )
  } finally {
    isLoading.value = false
  }
}

onMounted(() => {
  fetchPublicLists()
})
</script>

<template>
  <main class="public-lists-page">
    <section class="hero-card">
      <div class="hero-copy">
        <p class="eyebrow">Portal publico</p>
        <h1>Listas disponiveis</h1>
        <p>
          Escolha uma lista aberta para participar com tranquilidade. A confirmacao e simples,
          direta e pensada para funcionar bem no celular.
        </p>
      </div>

      <RouterLink to="/login" class="ghost-link">Voltar ao login</RouterLink>
    </section>

    <p v-if="feedback" class="feedback-message" role="alert">
      {{ feedback }}
    </p>

    <section v-if="isLoading" class="state-card">
      <strong>Carregando listas disponiveis...</strong>
      <p>Estamos preparando as listas abertas para participacao publica.</p>
    </section>

    <section v-else-if="!publicLists.length" class="state-card">
      <strong>Nenhuma lista disponivel no momento</strong>
      <p>Quando houver uma nova lista aberta, ela aparecera aqui automaticamente.</p>
    </section>

    <section v-else class="lists-grid">
      <RouterLink
        v-for="list in publicLists"
        :key="list.id"
        :to="{ name: 'public-lists-detail', params: { id: String(list.id) } }"
        class="list-card"
      >
        <div class="list-card-top">
          <span class="status-chip">Disponivel</span>
          <span class="period-chip">{{ list.periodLabel }}</span>
        </div>

        <div class="list-card-copy">
          <strong>{{ list.name }}</strong>
          <p>{{ list.description || 'Uma lista aberta para participacao da igreja.' }}</p>
        </div>

        <template v-if="progressByListId[list.id]">
          <div class="progress-block">
            <div class="progress-meta">
              <span>Progresso preenchido</span>
              <strong>{{ progressByListId[list.id].progressPercent }}%</strong>
            </div>

            <div class="progress-track" aria-hidden="true">
              <span
                class="progress-bar"
                :style="{ width: `${progressByListId[list.id].progressPercent}%` }"
              ></span>
            </div>

            <p>{{ progressByListId[list.id].progressLabel }}</p>
          </div>
        </template>

        <span class="cta-link">Abrir lista</span>
      </RouterLink>
    </section>
  </main>
</template>

<style scoped>
.public-lists-page {
  min-height: 100vh;
  display: grid;
  gap: 1rem;
  padding: 1rem;
  background:
    radial-gradient(circle at top left, rgba(222, 235, 247, 0.74), transparent 25%),
    linear-gradient(180deg, #fcfdfd 0%, #f4f7fb 100%);
}

.hero-card,
.list-card,
.state-card {
  border: 1px solid rgba(30, 63, 107, 0.1);
  border-radius: 1.5rem;
  background: rgba(255, 255, 255, 0.94);
  box-shadow: 0 18px 38px rgba(24, 33, 52, 0.06);
}

.hero-card {
  display: grid;
  gap: 1rem;
  padding: 1.25rem;
}

.hero-copy {
  display: grid;
  gap: 0.6rem;
}

.eyebrow {
  margin: 0;
  color: #195fa7;
  font-size: 0.75rem;
  font-weight: 700;
  letter-spacing: 0.14em;
  text-transform: uppercase;
}

h1 {
  margin: 0;
  color: var(--color-ink);
  font-size: clamp(1.9rem, 7vw, 2.8rem);
  line-height: 1.04;
}

.hero-copy p:last-child,
.list-card-copy p,
.state-card p,
.progress-block p {
  margin: 0;
  color: var(--color-muted);
  line-height: 1.65;
}

.ghost-link {
  width: fit-content;
  color: #195fa7;
  font-weight: 600;
  text-decoration: none;
}

.lists-grid {
  display: grid;
  gap: 1rem;
}

.list-card {
  display: grid;
  gap: 1rem;
  padding: 1.15rem;
  color: inherit;
  text-decoration: none;
  transition:
    transform 0.2s ease,
    border-color 0.2s ease,
    box-shadow 0.2s ease;
}

.list-card:hover {
  transform: translateY(-1px);
  border-color: rgba(25, 95, 167, 0.2);
  box-shadow: 0 22px 44px rgba(24, 33, 52, 0.08);
}

.list-card-top,
.progress-meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
}

.status-chip,
.period-chip,
.cta-link {
  width: fit-content;
  padding: 0.38rem 0.68rem;
  border-radius: 999px;
  font-size: 0.8rem;
  font-weight: 700;
}

.status-chip {
  background: rgba(31, 145, 102, 0.12);
  color: #176f4e;
}

.period-chip {
  background: rgba(25, 95, 167, 0.08);
  color: #195fa7;
}

.list-card-copy {
  display: grid;
  gap: 0.45rem;
}

.list-card-copy strong {
  color: var(--color-ink);
  font-size: 1.08rem;
  line-height: 1.3;
}

.progress-block {
  display: grid;
  gap: 0.55rem;
}

.progress-meta span {
  color: var(--color-muted);
  font-size: 0.84rem;
  font-weight: 600;
}

.progress-meta strong {
  color: var(--color-ink);
  font-size: 0.9rem;
}

.progress-track {
  width: 100%;
  height: 0.65rem;
  overflow: hidden;
  border-radius: 999px;
  background: rgba(25, 95, 167, 0.08);
}

.progress-bar {
  display: block;
  height: 100%;
  border-radius: inherit;
  background: linear-gradient(90deg, #195fa7 0%, #3f8bd5 100%);
}

.cta-link {
  padding-left: 0;
  color: #195fa7;
}

.feedback-message {
  margin: 0;
  padding: 0.95rem 1rem;
  border: 1px solid rgba(181, 54, 44, 0.16);
  border-radius: 1rem;
  background: rgba(181, 54, 44, 0.08);
  color: #97362f;
  line-height: 1.6;
}

.state-card {
  display: grid;
  gap: 0.5rem;
  padding: 2rem 1.25rem;
  text-align: center;
}

.state-card strong {
  color: var(--color-ink);
}

@media (min-width: 768px) {
  .public-lists-page {
    padding: 2rem;
  }

  .hero-card {
    grid-template-columns: minmax(0, 1fr) auto;
    align-items: end;
  }

  .lists-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (min-width: 1100px) {
  .lists-grid {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}
</style>
