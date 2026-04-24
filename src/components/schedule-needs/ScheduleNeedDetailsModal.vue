<script setup>
import { computed } from 'vue'

const props = defineProps({
  isOpen: {
    type: Boolean,
    default: false,
  },
  loading: {
    type: Boolean,
    default: false,
  },
  scheduleNeed: {
    type: Object,
    default: null,
  },
  assignments: {
    type: Array,
    default: () => [],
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

const assignedMembers = computed(() => {
  if (!Array.isArray(props.assignments)) {
    return []
  }

  return props.assignments
    .map((assignment) => {
      const member =
        assignment?.member || assignment?.assignedMember || assignment?.memberResponse || assignment || null

      if (!member) {
        return null
      }

      return {
        id: member?.id || member?.memberId || assignment?.memberId || null,
        fullName: member?.fullName || member?.memberName || '',
        cpf: member?.cpf || '',
      }
    })
    .filter((member) => member?.fullName)
})
</script>

<template>
  <div v-if="isOpen" class="modal-backdrop" @click.self="emit('close')">
    <section class="modal-card">
      <header class="modal-header">
        <div class="modal-title">
          <h2>Detalhes da necessidade</h2>
          <p>{{ scheduleNeed?.reservationLabel || 'Necessidade selecionada' }}</p>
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
        <div v-if="loading" class="empty-state">Carregando detalhes da necessidade...</div>

        <template v-else-if="scheduleNeed">
          <section class="summary-card">
            <article class="summary-item">
              <span>Reserva</span>
              <strong>{{ formatValue(scheduleNeed.reservationLabel) }}</strong>
            </article>

            <article class="summary-item">
              <span>Ministério</span>
              <strong>{{ formatValue(scheduleNeed.ministryLabel) }}</strong>
            </article>

            <article class="summary-item">
              <span>Status</span>
              <strong>{{ getStatusLabel(scheduleNeed.status) }}</strong>
            </article>
          </section>

          <section class="details-grid">
            <article class="detail-card">
              <span class="detail-label">Ambiente</span>
              <p>{{ formatValue(scheduleNeed.roomName) }}</p>
            </article>

            <article class="detail-card">
              <span class="detail-label">Data e horário</span>
              <p>{{ formatValue(scheduleNeed.dateTimeLabel) }}</p>
            </article>

            <article class="detail-card full-width">
              <span class="detail-label">Membros escalados neste ministério</span>
              <div v-if="assignedMembers.length" class="member-list">
                <div v-for="member in assignedMembers" :key="member.id || member.fullName" class="member-item">
                  <strong>{{ member.fullName }}</strong>
                  <span>{{ member.cpf || 'CPF não informado' }}</span>
                </div>
              </div>
              <p v-else>Nenhum membro escalado até o momento.</p>
            </article>
          </section>
        </template>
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

.member-list {
  display: grid;
  gap: 0.75rem;
}

.member-item {
  display: grid;
  gap: 0.15rem;
  padding: 0.85rem 0.95rem;
  border: 1px solid rgba(30, 63, 107, 0.1);
  border-radius: 0.95rem;
  background: rgba(247, 249, 252, 0.78);
}

.member-item strong {
  color: var(--color-ink);
}

.member-item span {
  color: var(--color-muted);
  font-size: 0.9rem;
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

.empty-state {
  padding: 2rem 1rem;
  border: 1px dashed var(--color-border);
  border-radius: 1rem;
  color: var(--color-muted);
  text-align: center;
}

@media (max-width: 760px) {
  .summary-card,
  .details-grid {
    grid-template-columns: 1fr;
  }
}
</style>
