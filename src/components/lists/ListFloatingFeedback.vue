<script setup>
import { computed } from 'vue'

const props = defineProps({
  feedback: {
    type: Object,
    default: null,
  },
  layer: {
    type: String,
    default: 'page',
  },
})

const emit = defineEmits(['close'])

const toneLabel = computed(() => {
  const type = props.feedback?.type || 'info'

  if (type === 'error') {
    return 'Erro'
  }

  if (type === 'success') {
    return 'Sucesso'
  }

  if (type === 'warning') {
    return 'Alerta'
  }

  return 'Informacao'
})

const feedbackRole = computed(() => (props.feedback?.type === 'error' ? 'alert' : 'status'))
const ariaLiveMode = computed(() => (props.feedback?.type === 'error' ? 'assertive' : 'polite'))
</script>

<template>
  <Transition name="toast-fade">
    <div v-if="feedback?.text" class="toast-shell" :class="`is-${layer}`">
      <div
        class="floating-feedback"
        :class="`is-${feedback.type || 'info'}`"
        :role="feedbackRole"
        :aria-live="ariaLiveMode"
      >
        <div class="feedback-copy">
          <span class="feedback-label">{{ toneLabel }}</span>
          <p>{{ feedback.text }}</p>
        </div>

        <button
          type="button"
          class="close-button"
          aria-label="Fechar alerta"
          @click="emit('close')"
        >
          Fechar
        </button>
      </div>
    </div>
  </Transition>
</template>

<style scoped>
.toast-shell {
  position: fixed;
  left: 50%;
  width: min(calc(100vw - 1.5rem), 34rem);
  transform: translateX(-50%);
  pointer-events: none;
}

.toast-shell.is-page {
  bottom: calc(1rem + env(safe-area-inset-bottom, 0px));
  z-index: 35;
}

.toast-shell.is-modal {
  bottom: calc(1rem + env(safe-area-inset-bottom, 0px));
  z-index: 72;
}

.floating-feedback {
  pointer-events: auto;
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: start;
  gap: 0.8rem;
  padding: 0.82rem 0.9rem;
  border: 1px solid rgba(30, 63, 107, 0.12);
  border-radius: 1rem;
  background: rgba(255, 255, 255, 0.96);
  box-shadow: 0 18px 38px rgba(24, 33, 52, 0.14);
  backdrop-filter: blur(10px);
}

.floating-feedback.is-error {
  border-color: rgba(181, 54, 44, 0.2);
  background: rgba(255, 249, 248, 0.98);
}

.floating-feedback.is-success {
  border-color: rgba(31, 145, 102, 0.2);
  background: rgba(247, 255, 251, 0.98);
}

.floating-feedback.is-warning {
  border-color: rgba(184, 120, 22, 0.22);
  background: rgba(255, 251, 244, 0.98);
}

.feedback-copy {
  display: grid;
  gap: 0.22rem;
}

.feedback-label {
  color: #195fa7;
  font-size: 0.72rem;
  font-weight: 800;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

.floating-feedback.is-error .feedback-label {
  color: #9f2f29;
}

.floating-feedback.is-success .feedback-label {
  color: #176f4e;
}

.floating-feedback.is-warning .feedback-label {
  color: #9b6613;
}

.feedback-copy p {
  margin: 0;
  color: var(--color-ink);
  font-size: 0.94rem;
  font-weight: 600;
  line-height: 1.45;
}

.close-button {
  min-height: 2.2rem;
  padding: 0.62rem 0.82rem;
  border: 1px solid rgba(30, 63, 107, 0.1);
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.92);
  color: var(--color-ink);
  font: inherit;
  font-size: 0.84rem;
  font-weight: 700;
  cursor: pointer;
}

.toast-fade-enter-active,
.toast-fade-leave-active {
  transition: opacity 0.22s ease;
}

.toast-fade-enter-active .floating-feedback,
.toast-fade-leave-active .floating-feedback {
  transition:
    transform 0.22s ease,
    opacity 0.22s ease;
}

.toast-fade-enter-from,
.toast-fade-leave-to {
  opacity: 0;
}

.toast-fade-enter-from .floating-feedback,
.toast-fade-leave-to .floating-feedback {
  opacity: 0;
  transform: translateY(10px);
}

@media (max-width: 760px) {
  .toast-shell {
    width: min(calc(100vw - 1rem), 100%);
  }

  .toast-shell.is-page,
  .toast-shell.is-modal {
    bottom: calc(0.85rem + env(safe-area-inset-bottom, 0px));
  }

  .floating-feedback {
    grid-template-columns: 1fr;
  }

  .close-button {
    width: 100%;
  }
}
</style>
