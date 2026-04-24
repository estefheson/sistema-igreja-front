<script setup>
import { computed } from 'vue'

const props = defineProps({
  isOpen: {
    type: Boolean,
    default: false,
  },
  reservation: {
    type: Object,
    default: null,
  },
  getStatusLabel: {
    type: Function,
    default: (value) => value || '-',
  },
})

const emit = defineEmits(['close'])

function formatValue(value, fallback = 'Não informado') {
  const normalizedValue = String(value || '').trim()
  return normalizedValue || fallback
}

const demandMinistryNames = computed(() => {
  if (!Array.isArray(props.reservation?.demandMinistryNames)) {
    return []
  }

  return props.reservation.demandMinistryNames.filter(Boolean)
})
</script>

<template>
  <div v-if="isOpen && reservation" class="modal-backdrop" @click.self="emit('close')">
    <section class="modal-card">
      <header class="modal-header">
        <div class="modal-title">
          <h2>Detalhes da reserva</h2>
          <p>{{ reservation.roomName || 'Ambiente não informado' }}</p>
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
        <section class="summary-card">
          <article class="summary-item">
            <span>Ambiente</span>
            <strong>{{ formatValue(reservation.roomName) }}</strong>
          </article>

          <article class="summary-item">
            <span>Data</span>
            <strong>{{ formatValue(reservation.dateTimeLabel) }}</strong>
          </article>

          <article class="summary-item">
            <span>Status</span>
            <strong>{{ getStatusLabel(reservation.status) }}</strong>
          </article>
        </section>

        <section class="details-grid">
          <article class="detail-card">
            <span class="detail-label">Solicitante</span>
            <p>{{ formatValue(reservation.requesterName) }}</p>
          </article>

          <article class="detail-card">
            <span class="detail-label">Ministério que vai utilizar</span>
            <p>{{ formatValue(reservation.usingMinistryName) }}</p>
          </article>

          <article class="detail-card full-width">
            <span class="detail-label">Motivo da reserva</span>
            <p>{{ formatValue(reservation.description, 'Sem descrição informada') }}</p>
          </article>

          <article class="detail-card full-width">
            <span class="detail-label">Ministérios que geram demanda</span>
            <p v-if="demandMinistryNames.length">{{ demandMinistryNames.join(', ') }}</p>
            <p v-else>Sem ministérios vinculados.</p>
          </article>

          <article
            v-if="reservation.status === 'CANCELLED' || reservation.cancellationReason"
            class="detail-card full-width alert-card"
          >
            <span class="detail-label">Motivo do cancelamento</span>
            <p>{{ formatValue(reservation.cancellationReason, 'Motivo não informado') }}</p>
          </article>
        </section>
      </div>
    </section>
  </div>
</template>

<style scoped>
.modal-backdrop {
  position: fixed;
  inset: 0;
  z-index: 40;
  display: grid;
  place-items: center;
  padding: 1rem;
  background: rgba(19, 24, 35, 0.45);
  backdrop-filter: blur(6px);
}

.modal-card {
  width: min(100%, 760px);
  max-height: calc(100vh - 2rem);
  display: grid;
  grid-template-rows: auto minmax(0, 1fr);
  gap: 1rem;
  padding: 1.25rem;
  border: 1px solid var(--color-border);
  border-radius: 1.5rem;
  background: rgba(255, 255, 255, 0.98);
  box-shadow: 0 24px 60px rgba(30, 37, 52, 0.18);
  overflow: hidden;
}

.modal-header {
  display: flex;
  align-items: start;
  justify-content: space-between;
  gap: 1rem;
}

.modal-title {
  display: grid;
  gap: 0.3rem;
}

.modal-title h2,
.modal-title p {
  margin: 0;
}

.modal-title h2 {
  color: var(--color-ink);
  font-size: 1.35rem;
}

.modal-title p {
  color: var(--color-muted);
  font-size: 0.94rem;
}

.modal-body {
  min-height: 0;
  display: grid;
  gap: 1rem;
  overflow-y: auto;
  padding-right: 0.15rem;
}

.summary-card {
  display: grid;
  gap: 0.85rem;
  grid-template-columns: repeat(3, minmax(0, 1fr));
}

.summary-item,
.detail-card {
  border: 1px solid rgba(77, 58, 44, 0.1);
  border-radius: 1rem;
  background: rgba(255, 255, 255, 0.9);
}

.summary-item {
  display: grid;
  gap: 0.3rem;
  padding: 0.95rem 1rem;
}

.summary-item span,
.detail-label {
  color: var(--color-muted);
  font-size: 0.82rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

.summary-item strong,
.detail-card p {
  color: var(--color-ink);
}

.details-grid {
  display: grid;
  gap: 1rem;
  grid-template-columns: repeat(2, minmax(0, 1fr));
}

.detail-card {
  display: grid;
  gap: 0.5rem;
  padding: 1rem;
}

.detail-card p {
  margin: 0;
  line-height: 1.6;
}

.full-width {
  grid-column: 1 / -1;
}

.alert-card {
  background: rgba(255, 240, 238, 0.72);
  border-color: rgba(181, 54, 44, 0.18);
}

.icon-close-button {
  width: 2.4rem;
  min-width: 2.4rem;
  height: 2.4rem;
  padding: 0;
  border: 1px solid var(--color-border);
  border-radius: 0.85rem;
  background: rgba(255, 255, 255, 0.92);
  color: var(--color-ink);
  font: inherit;
  font-size: 0.92rem;
  font-weight: 700;
  cursor: pointer;
}

@media (max-width: 760px) {
  .summary-card,
  .details-grid {
    grid-template-columns: 1fr;
  }
}
</style>
