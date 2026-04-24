<script setup>
import { computed } from 'vue'
import { RouterLink } from 'vue-router'

import { useAuthStore } from '@/stores/auth'

const authStore = useAuthStore()

const safePath = computed(() => authStore.defaultAuthorizedPath || '/login')
</script>

<template>
  <section class="access-denied-page">
    <article class="access-card">
      <span class="eyebrow">Acesso</span>
      <h1>Acesso não autorizado</h1>
      <p>
        Seu usuário não possui permissão para abrir esta área. Use um dos menus liberados para a
        sua conta.
      </p>

      <RouterLink :to="safePath" class="primary-link">
        Ir para uma área permitida
      </RouterLink>
    </article>
  </section>
</template>

<style scoped>
.access-denied-page {
  min-height: calc(100vh - 8rem);
  display: grid;
  place-items: center;
}

.access-card {
  width: min(100%, 520px);
  display: grid;
  gap: 1rem;
  padding: 1.5rem;
  border: 1px solid var(--color-border);
  border-radius: 1.5rem;
  background: rgba(255, 255, 255, 0.94);
  box-shadow: 0 18px 38px rgba(24, 33, 52, 0.06);
}

.eyebrow {
  color: var(--color-accent);
  font-size: 0.78rem;
  font-weight: 700;
  letter-spacing: 0.14em;
  text-transform: uppercase;
}

h1,
p {
  margin: 0;
}

h1 {
  color: var(--color-ink);
  font-size: clamp(1.8rem, 4vw, 2.3rem);
}

p {
  color: var(--color-muted);
  line-height: 1.7;
}

.primary-link {
  width: fit-content;
  padding: 0.82rem 1.15rem;
  border-radius: 999px;
  background: #195fa7;
  color: #f8fbff;
  font-weight: 700;
  text-decoration: none;
}

@media (max-width: 640px) {
  .access-card {
    padding: 1.25rem;
  }

  .primary-link {
    width: 100%;
    text-align: center;
  }
}
</style>
