<script setup>
import { computed, onMounted, ref } from 'vue'
import { RouterLink } from 'vue-router'

import DashboardDonutSummaryChart from '@/components/dashboard/DashboardDonutSummaryChart.vue'
import { getMembers } from '@/api/members'
import { getMinistries, getMinistryMembers } from '@/api/ministries'
import { useAuthStore } from '@/stores/auth'

const authStore = useAuthStore()
const members = ref([])
const ministries = ref([])
const membersInMinistriesCount = ref(0)
const isLoading = ref(false)
const feedback = ref('')

function extractCollection(data) {
  if (Array.isArray(data)) {
    return data
  }

  if (Array.isArray(data?.content)) {
    return data.content
  }

  return []
}

function normalizeNumericId(value) {
  const normalized = Number(value)
  return Number.isFinite(normalized) && normalized > 0 ? normalized : null
}

function getErrorMessage(error, fallbackMessage) {
  return error?.response?.data?.message || error?.message || fallbackMessage
}

const activeMembers = computed(() =>
  members.value.filter((member) => member?.active !== false),
)

const canAccessMembers = computed(() => authStore.canAccessMenu('MEMBERS'))
const canAccessMinistries = computed(() => authStore.canAccessMenu('MINISTRIES'))
const canAccessScheduleNeeds = computed(() => authStore.canAccessMenu('SCHEDULE_NEEDS'))
const canAccessReservations = computed(() => authStore.canAccessMenu('RESERVATIONS'))

const membersWithoutMinistryCount = computed(() =>
  Math.max(activeMembers.value.length - membersInMinistriesCount.value, 0),
)

const metricCards = computed(() =>
  [
    canAccessMembers.value
      ? {
          label: 'Membros ativos',
          value: activeMembers.value.length,
          description: 'Pessoas com cadastro ativo na base administrativa.',
          to: '/members',
        }
      : null,
    canAccessMembers.value && canAccessMinistries.value
      ? {
          label: 'Em ministerios',
          value: membersInMinistriesCount.value,
          description: 'Membros atualmente vinculados a pelo menos um ministerio.',
          to: '/ministries',
        }
      : null,
    canAccessMinistries.value
      ? {
          label: 'Ministerios',
          value: ministries.value.length,
          description: 'Total de ministerios cadastrados e disponiveis para gestao.',
          to: '/ministries',
        }
      : null,
    canAccessMembers.value && canAccessMinistries.value
      ? {
          label: 'Sem ministerio',
          value: membersWithoutMinistryCount.value,
          description: 'Pessoas ativas ainda sem vinculo ministerial registrado.',
          to: '/members',
        }
      : null,
  ].filter(Boolean),
)

const donutSegments = computed(() => [
  {
    label: 'Com ministerio',
    value: membersInMinistriesCount.value,
    color: '#195fa7',
  },
  {
    label: 'Sem ministerio',
    value: membersWithoutMinistryCount.value,
    color: '#8fb8dc',
  },
])

const quickActions = computed(() =>
  [
    canAccessMembers.value
      ? {
          title: 'Novo membro',
          description: 'Cadastrar uma nova pessoa na base da igreja.',
          to: '/members',
        }
      : null,
    canAccessMinistries.value
      ? {
          title: 'Novo ministerio',
          description: 'Organizar uma nova frente ministerial.',
          to: '/ministries',
        }
      : null,
    canAccessScheduleNeeds.value
      ? {
          title: 'Criar necessidade de escala',
          description: 'Abrir uma nova necessidade operacional.',
          to: '/schedule-needs',
        }
      : null,
    canAccessReservations.value
      ? {
          title: 'Nova reserva',
          description: 'Registrar uma nova reserva de ambiente.',
          to: '/reservations',
        }
      : null,
  ].filter(Boolean),
)

async function fetchDashboardData() {
  isLoading.value = true
  feedback.value = ''

  try {
    const [membersData, ministriesData] = await Promise.all([
      canAccessMembers.value ? getMembers() : Promise.resolve([]),
      canAccessMinistries.value ? getMinistries() : Promise.resolve([]),
    ])

    members.value = extractCollection(membersData)
    ministries.value = extractCollection(ministriesData)

    const ministryMemberGroups = canAccessMinistries.value
      ? await Promise.all(
          ministries.value
            .map((ministry) => normalizeNumericId(ministry?.id))
            .filter(Boolean)
            .map(async (ministryId) => {
              try {
                const data = await getMinistryMembers(ministryId)
                return extractCollection(data)
              } catch {
                return []
              }
            }),
        )
      : []

    const uniqueMemberIds = new Set()

    ministryMemberGroups.flat().forEach((member) => {
      const memberId = normalizeNumericId(member?.id ?? member?.memberId)

      if (memberId) {
        uniqueMemberIds.add(memberId)
      }
    })

    membersInMinistriesCount.value = activeMembers.value.filter((member) =>
      uniqueMemberIds.has(normalizeNumericId(member?.id)),
    ).length
  } catch (error) {
    members.value = []
    ministries.value = []
    membersInMinistriesCount.value = 0
    feedback.value = getErrorMessage(
      error,
      'Nao foi possivel carregar os indicadores da dashboard.',
    )
  } finally {
    isLoading.value = false
  }
}

onMounted(() => {
  fetchDashboardData()
})
</script>

<template>
  <section class="dashboard-view">
    <header class="page-header">
      <div>
        <p class="eyebrow">Painel</p>
        <h1>Dashboard</h1>
        <p class="description">Indicadores principais da administracao.</p>
      </div>

      <button type="button" class="refresh-button" :disabled="isLoading" @click="fetchDashboardData">
        {{ isLoading ? 'Atualizando...' : 'Atualizar dados' }}
      </button>
    </header>

    <p v-if="feedback" class="feedback-message">{{ feedback }}</p>

    <section class="metrics-grid" aria-label="Indicadores">
      <RouterLink
        v-for="card in metricCards"
        :key="card.label"
        :to="card.to"
        class="metric-card"
      >
        <span class="metric-label">{{ card.label }}</span>
        <strong>{{ card.value }}</strong>
        <p>{{ card.description }}</p>
      </RouterLink>
    </section>

    <section class="dashboard-content">
      <article class="content-card">
        <div class="section-header">
          <div>
            <p class="section-kicker">Distribuicao</p>
            <h2>Membros com e sem ministerio</h2>
          </div>
        </div>

        <div v-if="isLoading" class="state-card">Carregando indicadores da igreja...</div>
        <div v-else class="chart-area">
          <DashboardDonutSummaryChart :segments="donutSegments" total-label="membros ativos" />
        </div>
      </article>

      <article class="content-card">
        <div class="section-header">
          <div>
            <p class="section-kicker">Acoes rapidas</p>
            <h2>Atalhos operacionais</h2>
          </div>
        </div>

        <div class="quick-actions-grid">
          <RouterLink
            v-for="action in quickActions"
            :key="action.title"
            :to="action.to"
            class="quick-action-card"
          >
            <strong>{{ action.title }}</strong>
            <p>{{ action.description }}</p>
          </RouterLink>
        </div>
      </article>
    </section>
  </section>
</template>

<style scoped>
.dashboard-view {
  display: grid;
  gap: 1.25rem;
}

.page-header,
.section-header {
  display: flex;
  align-items: end;
  justify-content: space-between;
  gap: 1rem;
}

.eyebrow,
.section-kicker,
.metric-label {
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
  font-size: 1.2rem;
}

.description {
  margin: 0.6rem 0 0;
  color: var(--color-muted);
  line-height: 1.6;
}

.refresh-button {
  padding: 0.82rem 1rem;
  border: 1px solid var(--color-border);
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.92);
  color: var(--color-ink);
  font: inherit;
  font-weight: 600;
  cursor: pointer;
}

.refresh-button:disabled {
  opacity: 0.7;
  cursor: wait;
}

.feedback-message,
.state-card {
  margin: 0;
  padding: 1rem;
  border-radius: 1rem;
  background: rgba(181, 54, 44, 0.08);
  color: #9f2f29;
}

.metrics-grid,
.quick-actions-grid {
  display: grid;
  gap: 1rem;
}

.metrics-grid {
  grid-template-columns: repeat(2, minmax(0, 1fr));
}

.metric-card,
.content-card,
.quick-action-card {
  border: 1px solid var(--color-border);
  border-radius: 1.35rem;
  background: rgba(255, 255, 255, 0.94);
  box-shadow: 0 18px 38px rgba(24, 33, 52, 0.06);
}

.metric-card,
.quick-action-card {
  display: grid;
  gap: 0.65rem;
  padding: 1.15rem;
  color: inherit;
  text-decoration: none;
}

.metric-card strong {
  color: var(--color-ink);
  font-size: clamp(1.6rem, 5vw, 2.4rem);
  line-height: 1;
}

.metric-card p,
.quick-action-card p {
  margin: 0;
  color: var(--color-muted);
  line-height: 1.55;
}

.dashboard-content {
  display: grid;
  gap: 1rem;
}

.content-card {
  display: grid;
  gap: 1rem;
  padding: 1.25rem;
}

.chart-area {
  display: grid;
}

.quick-actions-grid {
  grid-template-columns: repeat(2, minmax(0, 1fr));
}

.quick-action-card strong {
  color: var(--color-ink);
  font-size: 1rem;
}

@media (max-width: 640px) {
  .page-header,
  .section-header {
    flex-direction: column;
    align-items: stretch;
  }

  .quick-actions-grid {
    grid-template-columns: 1fr;
  }
}

@media (min-width: 1080px) {
  .metrics-grid {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }

  .dashboard-content {
    grid-template-columns: minmax(0, 1.05fr) minmax(320px, 0.95fr);
  }
}
</style>
