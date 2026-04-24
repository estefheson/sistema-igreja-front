<script setup>
import { computed, onBeforeUnmount, watch } from 'vue'

const props = defineProps({
  isOpen: {
    type: Boolean,
    default: false,
  },
  item: {
    type: Object,
    default: null,
  },
  participants: {
    type: Array,
    default: () => [],
  },
  loading: {
    type: Boolean,
    default: false,
  },
  feedback: {
    type: String,
    default: '',
  },
})

const emit = defineEmits(['close'])

let previousBodyOverflow = ''

const itemTitle = computed(() => props.item?.name || 'Participantes do item')

function formatDateTime(value) {
  if (!value) {
    return 'Data nao informada'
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
          <h2>{{ itemTitle }}</h2>
          <p>Veja quem confirmou participacao neste item da lista.</p>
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
          <strong>Carregando participantes...</strong>
          <p>Estamos buscando os dados mais recentes deste item.</p>
        </div>

        <div v-else-if="feedback" class="state-card">
          <strong>Participantes indisponiveis</strong>
          <p>{{ feedback }}</p>
        </div>

        <div v-else-if="!participants.length" class="state-card">
          <strong>Nenhuma participacao confirmada</strong>
          <p>Quando alguem reservar este item, a informacao aparecera aqui.</p>
        </div>

        <div v-else class="participants-list">
          <article
            v-for="participant in participants"
            :key="participant.key"
            class="participant-card"
          >
            <div class="participant-main">
              <strong>{{ participant.fullName }}</strong>
              <p>{{ participant.phone }}</p>
            </div>

            <div class="participant-meta">
              <span class="quantity-badge">{{ participant.quantity }} unidade(s)</span>
              <small>{{ formatDateTime(participant.confirmedAt) }}</small>
            </div>
          </article>
        </div>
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
  z-index: 55;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0.85rem;
  overflow: hidden;
  background: rgba(19, 24, 35, 0.45);
  backdrop-filter: blur(6px);
}

.modal-card {
  width: min(100%, 580px);
  max-height: min(calc(100dvh - 1rem), 760px);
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
.participant-meta {
  display: flex;
  align-items: start;
  justify-content: space-between;
  gap: 0.7rem;
}

.modal-title,
.participants-list,
.participant-card,
.participant-main,
.state-card {
  display: grid;
  gap: 0.45rem;
}

.modal-title h2,
.modal-title p,
.state-card p,
.participant-main p,
.participant-meta small {
  margin: 0;
}

.modal-title h2,
.participant-main strong,
.state-card strong {
  color: var(--color-ink);
}

.modal-title p,
.state-card p,
.participant-main p,
.participant-meta small {
  color: var(--color-muted);
  line-height: 1.45;
}

.modal-title h2 {
  font-size: 1rem;
  line-height: 1.2;
}

.modal-title p {
  font-size: 0.82rem;
}

.modal-body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding-right: 0.1rem;
  overscroll-behavior: contain;
}

.state-card,
.participant-card {
  padding: 0.74rem;
  border: 1px solid rgba(30, 63, 107, 0.1);
  border-radius: 0.92rem;
  background: rgba(247, 249, 252, 0.68);
}

.participant-card {
  background: rgba(255, 255, 255, 0.94);
}

.participant-main strong {
  font-size: 0.92rem;
  line-height: 1.2;
}

.participant-main p {
  font-size: 0.82rem;
}

.participant-meta {
  align-items: center;
  flex-wrap: wrap;
}

.participant-meta small {
  font-size: 0.74rem;
}

.quantity-badge {
  display: inline-flex;
  align-items: center;
  width: fit-content;
  padding: 0.24rem 0.5rem;
  border-radius: 999px;
  background: rgba(25, 95, 167, 0.08);
  color: #195fa7;
  font-size: 0.7rem;
  font-weight: 700;
  line-height: 1;
}

.modal-actions {
  justify-content: end;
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
    padding: 0.72rem;
    border-bottom-right-radius: 0;
    border-bottom-left-radius: 0;
  }

  .modal-actions {
    justify-content: stretch;
  }

  .modal-actions button,
  .compact-button {
    width: 100%;
  }
}
</style>
