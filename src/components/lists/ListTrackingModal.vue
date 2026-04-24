<script setup>
import { computed, onBeforeUnmount, watch } from 'vue'

const props = defineProps({
  isOpen: {
    type: Boolean,
    default: false,
  },
  list: {
    type: Object,
    default: null,
  },
  loading: {
    type: Boolean,
    default: false,
  },
  loadingParticipantsItemId: {
    type: Number,
    default: null,
  },
})

const emit = defineEmits(['close', 'edit', 'participants'])

let previousBodyOverflow = ''

const summaryCards = computed(() => {
  if (!props.list) {
    return []
  }

  return [
    {
      label: 'Status',
      value: props.list.active ? 'Ativa' : 'Inativa',
      tone: props.list.active ? 'is-active' : 'is-inactive',
    },
    {
      label: 'Preenchimento',
      value: `${props.list.progressPercent}%`,
      tone: 'is-info',
    },
    {
      label: 'Total',
      value: `${props.list.totalQuantity}`,
      tone: 'is-neutral',
    },
    {
      label: 'Reservado',
      value: `${props.list.reservedQuantity}`,
      tone: 'is-info',
    },
    {
      label: 'Disponivel',
      value: `${props.list.availableQuantity}`,
      tone: 'is-available',
    },
    {
      label: 'Participantes',
      value: `${props.list.totalParticipants}`,
      tone: 'is-neutral',
    },
  ]
})

function formatDateTime(value) {
  if (!value) {
    return '-'
  }

  const date = new Date(value)

  if (Number.isNaN(date.getTime())) {
    return String(value)
  }

  return new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date)
}

function formatPeriod(list) {
  if (!list) {
    return '-'
  }

  return `${formatDateTime(list.startsAt)} ate ${formatDateTime(list.endsAt)}`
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

watch(
  () => props.isOpen,
  (isOpen) => {
    if (isOpen) {
      lockBodyScroll()
      return
    }

    unlockBodyScroll()
  },
  { immediate: true },
)

onBeforeUnmount(() => {
  unlockBodyScroll()
})
</script>

<template>
  <div v-if="isOpen" class="modal-backdrop" @click.self="emit('close')">
    <section class="modal-card">
      <header class="modal-header">
        <div class="modal-title">
          <h2>{{ list?.name || 'Acompanhamento da lista' }}</h2>
          <p>Acompanhe o preenchimento geral da lista e os participantes por item.</p>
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

      <div class="modal-body">
        <div v-if="loading" class="state-card">
          <strong>Carregando acompanhamento...</strong>
          <p>Estamos organizando os dados administrativos desta lista.</p>
        </div>

        <template v-else-if="list">
          <section class="summary-panel">
            <div class="summary-header">
              <div class="summary-copy">
                <span class="eyebrow">Resumo da lista</span>
                <strong>{{ list.name }}</strong>
                <p>{{ list.description || 'Sem descricao complementar para esta lista.' }}</p>
              </div>

              <button
                type="button"
                class="secondary-button compact-button"
                @click="emit('edit', list)"
              >
                Editar lista
              </button>
            </div>

            <div class="summary-topline">
              <span class="status-badge" :class="list.active ? 'is-active' : 'is-inactive'">
                {{ list.active ? 'Lista ativa' : 'Lista inativa' }}
              </span>
              <span class="summary-pill">{{ formatPeriod(list) }}</span>
            </div>

            <div class="summary-grid">
              <article
                v-for="card in summaryCards"
                :key="card.label"
                class="summary-card"
                :class="card.tone"
              >
                <span class="detail-label">{{ card.label }}</span>
                <strong :class="card.tone">{{ card.value }}</strong>
              </article>
            </div>

            <div class="progress-block">
              <div class="progress-meta">
                <span>Progresso geral</span>
                <strong
                  >{{ list.reservedQuantity }} de {{ list.totalQuantity }} reservado(s)</strong
                >
              </div>

              <div class="progress-track" aria-hidden="true">
                <span class="progress-bar" :style="{ width: `${list.progressPercent}%` }"></span>
              </div>
            </div>

            <p v-if="list.participantsNotice" class="support-note">
              {{ list.participantsNotice }}
            </p>
          </section>

          <section class="items-panel">
            <div class="section-header">
              <div>
                <span class="eyebrow">Itens da lista</span>
                <strong>{{ list.items.length }} item(ns)</strong>
              </div>
            </div>

            <div v-if="!list.items.length" class="state-card">
              <strong>Nenhum item cadastrado</strong>
              <p>Esta lista ainda nao possui itens para acompanhamento.</p>
            </div>

            <div v-else class="items-grid">
              <article v-for="item in list.items" :key="item.id || item.localKey" class="item-card">
                <div class="item-head">
                  <div class="item-image-frame">
                    <img
                      v-if="item.imageUrl"
                      :src="item.imageUrl"
                      :alt="`Imagem do item ${item.name}`"
                    />
                    <div v-else class="item-image-placeholder">
                      <span>{{ item.name.slice(0, 1) }}</span>
                    </div>
                  </div>

                  <div class="item-copy">
                    <strong>{{ item.name }}</strong>
                    <p>{{ item.description || 'Sem descricao adicional.' }}</p>
                  </div>
                </div>

                <div class="item-stats-grid">
                  <div class="stat-line">
                    <span>Total</span>
                    <strong>{{ item.totalQuantity }}</strong>
                  </div>

                  <div class="stat-line is-reserved">
                    <span>Reservada</span>
                    <strong>{{ item.reservedQuantity }}</strong>
                  </div>

                  <div class="stat-line is-available">
                    <span>Disponivel</span>
                    <strong>{{ item.availableQuantity }}</strong>
                  </div>

                  <div class="stat-line is-progress">
                    <span>Preenchido</span>
                    <strong>{{ item.progressPercent }}%</strong>
                  </div>
                </div>

                <div class="progress-track compact-track" aria-hidden="true">
                  <span class="progress-bar" :style="{ width: `${item.progressPercent}%` }"></span>
                </div>

                <div class="item-actions">
                  <button
                    type="button"
                    class="secondary-button compact-button"
                    :disabled="loadingParticipantsItemId === item.id"
                    @click="emit('participants', item)"
                  >
                    {{
                      loadingParticipantsItemId === item.id ? 'Carregando...' : 'Ver participantes'
                    }}
                  </button>
                </div>
              </article>
            </div>
          </section>
        </template>
      </div>

      <footer class="modal-actions">
        <button type="button" class="ghost-button compact-button" @click="emit('close')">
          Fechar
        </button>
      </footer>
    </section>
  </div>
</template>

<style scoped>
.modal-backdrop {
  position: fixed;
  inset: 0;
  z-index: 50;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0.85rem;
  overflow: hidden;
  background: rgba(19, 24, 35, 0.45);
  backdrop-filter: blur(6px);
}

.modal-card {
  width: min(100%, 920px);
  max-height: min(calc(100dvh - 1rem), 860px);
  display: flex;
  flex-direction: column;
  gap: 0.55rem;
  padding: 0.82rem;
  overflow: hidden;
  border: 1px solid var(--color-border);
  border-radius: 1.35rem;
  background: rgba(255, 255, 255, 0.98);
  box-shadow: 0 24px 60px rgba(30, 37, 52, 0.18);
}

.modal-header,
.modal-actions,
.summary-header,
.summary-topline,
.progress-meta,
.item-head,
.stat-line {
  display: flex;
  align-items: start;
  justify-content: space-between;
  gap: 0.7rem;
}

.modal-title,
.summary-panel,
.summary-copy,
.summary-grid,
.items-panel,
.items-grid,
.item-card,
.item-copy,
.item-stats-grid,
.state-card {
  display: grid;
  gap: 0.55rem;
}

.modal-title h2,
.modal-title p,
.summary-copy p,
.state-card p,
.item-copy p,
.support-note {
  margin: 0;
}

.modal-title h2,
.summary-copy strong,
.summary-card strong,
.state-card strong,
.item-copy strong,
.section-header strong,
.stat-line strong {
  color: var(--color-ink);
}

.modal-title p,
.summary-copy p,
.state-card p,
.item-copy p,
.support-note,
.stat-line span {
  color: var(--color-muted);
  line-height: 1.45;
}

.modal-title h2 {
  font-size: 1.04rem;
  line-height: 1.2;
}

.modal-title p {
  font-size: 0.82rem;
}

.eyebrow,
.detail-label {
  color: #195fa7;
  font-size: 0.68rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

.modal-body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding-right: 0.1rem;
  overscroll-behavior: contain;
}

.summary-panel,
.items-panel,
.state-card,
.summary-card,
.item-card {
  padding: 0.78rem;
  border: 1px solid rgba(30, 63, 107, 0.1);
  border-radius: 0.95rem;
  background: rgba(247, 249, 252, 0.68);
}

.summary-copy strong {
  font-size: 1rem;
  line-height: 1.2;
}

.summary-copy p,
.support-note {
  font-size: 0.82rem;
}

.summary-topline {
  align-items: center;
  flex-wrap: wrap;
}

.summary-grid {
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 0.4rem;
}

.summary-card {
  gap: 0.16rem;
  padding: 0.58rem 0.62rem;
  background: rgba(255, 255, 255, 0.94);
}

.summary-card strong {
  font-size: 0.9rem;
  line-height: 1.15;
}

.summary-card strong.is-active,
.status-badge.is-active {
  color: #176f4e;
}

.summary-card strong.is-inactive,
.status-badge.is-inactive {
  color: #9f2f29;
}

.summary-card strong.is-info {
  color: #195fa7;
}

.summary-card strong.is-available {
  color: #176f4e;
}

.summary-pill,
.status-badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: fit-content;
  padding: 0.26rem 0.52rem;
  border-radius: 999px;
  font-size: 0.68rem;
  font-weight: 700;
  line-height: 1;
}

.summary-pill {
  background: rgba(25, 95, 167, 0.08);
  color: #195fa7;
}

.status-badge.is-active {
  background: rgba(31, 145, 102, 0.12);
}

.status-badge.is-inactive {
  background: rgba(181, 54, 44, 0.12);
}

.progress-block {
  display: grid;
  gap: 0.35rem;
}

.progress-meta {
  align-items: center;
}

.progress-meta span {
  color: var(--color-muted);
  font-size: 0.8rem;
  font-weight: 600;
}

.progress-meta strong {
  color: var(--color-ink);
  font-size: 0.82rem;
}

.progress-track {
  width: 100%;
  overflow: hidden;
  border-radius: 999px;
  background: rgba(25, 95, 167, 0.08);
}

.compact-track {
  height: 0.34rem;
}

.progress-block .progress-track {
  height: 0.38rem;
}

.progress-bar {
  display: block;
  height: 100%;
  border-radius: inherit;
  background: linear-gradient(90deg, #195fa7 0%, #3f8bd5 100%);
}

.items-grid {
  grid-template-columns: repeat(auto-fit, minmax(248px, 1fr));
  gap: 0.55rem;
}

.item-card {
  gap: 0.48rem;
  background: rgba(255, 255, 255, 0.94);
}

.item-head {
  align-items: center;
}

.item-image-frame {
  width: 60px;
  min-width: 60px;
  overflow: hidden;
  border-radius: 0.85rem;
  border: 1px solid rgba(30, 63, 107, 0.08);
  background: rgba(240, 247, 255, 0.94);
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
  color: #195fa7;
  font-size: 1.08rem;
  font-weight: 800;
  text-transform: uppercase;
}

.item-copy strong {
  font-size: 0.92rem;
  line-height: 1.2;
}

.item-copy p {
  display: -webkit-box;
  overflow: hidden;
  font-size: 0.8rem;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
}

.item-stats-grid {
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.35rem;
}

.stat-line {
  align-items: center;
  padding: 0.48rem 0.58rem;
  border-radius: 0.78rem;
  background: rgba(247, 249, 252, 0.78);
}

.stat-line span {
  font-size: 0.72rem;
  font-weight: 600;
}

.stat-line strong {
  font-size: 0.82rem;
  line-height: 1;
}

.stat-line.is-reserved {
  background: rgba(25, 95, 167, 0.08);
}

.stat-line.is-available {
  background: rgba(31, 145, 102, 0.08);
}

.stat-line.is-progress {
  background: rgba(240, 247, 255, 0.94);
}

.item-actions {
  display: flex;
  justify-content: flex-start;
}

.modal-actions {
  justify-content: end;
  padding-top: 0.2rem;
}

button {
  padding: 0.68rem 0.92rem;
  border: none;
  border-radius: 999px;
  background: #195fa7;
  color: #f8fbff;
  font: inherit;
  font-weight: 700;
  cursor: pointer;
}

.secondary-button,
.ghost-button,
.icon-close-button {
  border: 1px solid rgba(30, 63, 107, 0.12);
  background: rgba(255, 255, 255, 0.92);
  color: var(--color-ink);
}

.compact-button {
  padding: 0.54rem 0.82rem;
  font-size: 0.82rem;
}

.icon-close-button {
  width: 1.72rem;
  min-width: 1.72rem;
  height: 1.72rem;
  padding: 0;
  border-radius: 0.62rem;
  font-size: 0.72rem;
}

@media (max-width: 760px) {
  .modal-backdrop {
    align-items: flex-end;
    padding: 0.4rem;
  }

  .modal-card {
    width: 100%;
    max-height: calc(100dvh - 0.35rem);
    gap: 0.5rem;
    padding: 0.72rem;
    border-bottom-right-radius: 0;
    border-bottom-left-radius: 0;
  }

  .summary-header,
  .item-head,
  .modal-actions,
  .progress-meta {
    flex-direction: column;
    align-items: stretch;
  }

  .summary-grid,
  .items-grid,
  .item-stats-grid {
    grid-template-columns: 1fr 1fr;
  }

  .summary-panel,
  .items-panel,
  .state-card,
  .summary-card,
  .item-card {
    padding: 0.68rem;
  }

  .item-copy {
    min-width: 0;
  }

  .item-head {
    flex-direction: row;
  }

  .modal-actions button,
  .compact-button {
    width: 100%;
  }
}

@media (max-width: 520px) {
  .summary-grid,
  .item-stats-grid {
    grid-template-columns: 1fr 1fr;
  }

  .summary-card {
    padding: 0.5rem 0.55rem;
  }
}
</style>
